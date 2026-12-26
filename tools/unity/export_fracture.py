"""blender -b --factory-startup --python-exit-code 1 -P tools/unity/export_fracture.py
Optional '-- --preview' renders the exact Unity triangles with Blender Cycles.
Source object batches and units follow make_cabins.py. No source files are changed.
"""
import bpy
import math
from math import cos, sin, tau
from mathutils import Vector as V
import numpy as np
from pathlib import Path
import random
import shutil
import struct
import sys

root = Path(__file__).resolve().parents[2]
out = root / 'Unity/Hemu/Assets/Resources/Physical'
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(root / 'assets/cabin.blend'))
batches = {int(o.name[:2]): o.data for o in bpy.context.scene.objects}
assert [len(batches[i].polygons) for i in range(1, 8)] == [1108, 300, 1280, 1124, 198, 78, 60], \
    'Source timber batches changed. Check make_cabins.py before re-slicing.'
rng = random.Random(372)

# Two consecutive wraps of the packed pine map fit every cut. Leave gutters for mips.
atlas = np.ones((1024, 2048, 4), np.float32)
for name, start, width in [('growth rings', 32, 1024), ('end grain', 1120, 512)]:
    src = bpy.data.images['Timber | ' + name]
    pixels = np.empty(512 * 512 * 4, np.float32)
    src.pixels.foreach_get(pixels)
    panel = pixels.reshape(512, 512, 4)
    # Existing Blender images hold linear RGB. Slightly darken weathered pine.
    panel[:, :, :3] *= .59 if start == 32 else .96
    atlas[224:800, start-32:start+width+32] = panel[(np.arange(-32, 544) % 512)[:, None],
                                                       np.arange(-32, width + 32) % 512]
image = bpy.data.images.new('Larch', width=2048, height=1024, alpha=False)
image.pixels.foreach_set(atlas.ravel())
image.filepath_raw = str(out / 'Larch.png')
image.file_format = 'PNG'
image.save()
shutil.copyfile(root / 'assets/snow-normal.png', out / 'SnowDrift.png')

# Positions in the Blender frame. Local -Y points to the village road (-X in Unity).
def world(p):
    return V((p[1]*1.18, p[2]*1.08, p[0]*1.16))


def average(points):
    return sum(points, V()) / len(points)


def source(mat, i):
    mesh = batches[mat]
    return [mesh.vertices[j].co.copy() for j in mesh.polygons[i].vertices]


pieces = {}
tints = {1: (1., .96, .92), 2: (.26, .48, .49), 3: (1., .93, .89),
         4: (.85, .94, 1.), 5: (.21, .205, .22), 6: (.048, .058, .068),
         7: (1., .66, .19), 8: (.52, .27, .095)}


class Piece:
    def __init__(self, name, hp, bounds, supports=(), angle=0):
        assert name not in pieces
        pieces[name] = self
        self.name, self.hp, self.supports = name, hp, supports
        self.center = world(bounds[:3])
        self.size = world(bounds[3:])
        self.angle = angle
        self.verts, self.faces = [], [[], []]

    def face(self, points, mat, uv=None, normal=None, tint=1., smooth=None):
        points = [V(p) for p in points]
        if not uv:
            uv = [(0., 0.), (1., 0.), (1., 1.), (0., 1.)][:len(points)]
        if normal is not None and (points[1]-points[0]).cross(points[2]-points[0]).dot(V(normal)) < 0:
            points.reverse()
            uv = uv[::-1]
            if smooth:
                smooth = smooth[::-1]
        P = [world(p)-self.center for p in points]
        n = (P[1]-P[0]).cross(P[2]-P[0]).normalized()
        start = len(self.verts)
        for i, (p, (u, v)) in enumerate(zip(P, uv)):
            if mat in (1, 3):
                uv_atlas = ((32 if mat == 1 else 1120) / 2048 + u/4, .25 + v/2)
            else:
                uv_atlas = (.92, .5)
            vn = n
            if smooth:
                sn = smooth[i]
                vn = V((sn[1]/1.18, sn[2]/1.08, sn[0]/1.16)).normalized()
            rgb = [min(255, round(c * 255 * tint)) for c in tints[mat]]
            self.verts.append((*p, *vn, *uv_atlas, *rgb, 255))
        for i in range(1, len(points)-1):
            self.faces[int(mat == 7)].extend((start, start+i, start+i+1))

    def box_from(self, mat, index, count=1):
        for i in range(index, index+count*6):
            self.face(source(mat, i), mat, tint=rng.uniform(.76, 1.16) if mat == 5 else 1.)

    def box(self, center, size, mat, angle=0):
        def point(i, j, k):
            x, y, z = i*size[0]/2, j*size[1]/2, k*size[2]/2
            return V(center) + V((x*cos(angle)-z*sin(angle), y, z*cos(angle)+x*sin(angle)))
        vs = [point(i, j, k) for k in (-1, 1) for i, j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
            self.face([vs[i] for i in f], mat)

    def log(self, a, b, radius, mat=1, left=None, right=None, phase=0., n=10):
        axis = (b-a).normalized()
        side = axis.cross(V((0,0,1)))
        if side.length < .01:
            side = axis.cross(V((0,1,0)))
        side.normalize()
        up = axis.cross(side)
        radial = [side*cos(tau*i/n) + up*sin(tau*i/n) for i in range(n)]
        rings = []
        for k, (p, cut) in enumerate(((a,left),(b,right))):
            # A star fan at each break closes the split even along the wood fibres.
            ring = [p + r*radius + axis*(cut[i] if cut else 0) for i,r in enumerate(radial)]
            rings.append(ring)
            for i in range(n):
                j = (i+1) % n
                end_uv = [(.5+.48*cos(tau*t/n),.5+.48*sin(tau*t/n)) for t in (i,j)]
                self.face([p,ring[i],ring[j]], 3, [(.5,.5),*end_uv], axis*(2*k-1),
                          tint=rng.uniform(.83,1.2) if cut else .9)
        tint = rng.uniform(.72, 1.08)
        length = min(1.0, (b-a).length/3)
        for i in range(n):
            j = (i+1) % n
            uv = [(phase,i/n),(phase+length,i/n),(phase+length,(i+1)/n),(phase,(i+1)/n)]
            self.face([rings[0][i],rings[1][i],rings[1][j],rings[0][j]], mat, uv,
                      radial[i]+radial[j], tint, [radial[i],radial[i],radial[j],radial[j]])


def stock(mat, first, n=10):
    faces = [source(mat, first+i) for i in range(n)]
    a = average([f[0] for f in faces])
    b = average([f[1] for f in faces])
    return a, b, (faces[0][0]-a).length


def cut_profile():
    return [rng.uniform(-.087, .087) for _ in range(10)]


wall_edges = [-4.28, -3.015, -1.545, -.815, .815, 1.545, 3.015, 4.28]
side_edges = [-3.38, -2.015, -.625, .625, 2.015, 3.38]
for side, sign in enumerate((-1, 1)):
    for flank in (False, True):
        wall = ('South','North')[side] if flank else ('West','East')[side]
        edges = side_edges if flank else wall_edges
        rows = [.015, .79, 2.27, 3.375] if not flank else [.015, .96, 2.44, 3.545]
        for row, js in enumerate((range(2,4), range(4,8), range(8,11))):
            for i, (lo,hi) in enumerate(zip(edges, edges[1:])):
                name = f'{wall}{i}{row}'
                if wall == 'West' and i == 3 and row != 2:
                    continue
                L, H = rows[row:row+2]
                mid = (lo+hi)/2
                width = hi-lo-.035
                if flank:
                    # Leave clearance for interlocking ends. Never overlap neighbouring boxes at rest.
                    a, b = max(lo, -2.75), min(hi, 2.75)
                    bounds = (sign*4, (a+b)/2, (H+L)/2, .405, b-a-.028, H-L-.036)
                else:
                    bounds = (mid, sign*3, (H+L)/2, width, .425, H-L-.036)
                supports = [f'{wall}{i}{row-1}'] if row else []
                if wall == 'West' and i == 3:
                    supports = ['West21','West41']
                window = row == 1 and i in ((1,3) if flank else (1,5))
                part = Piece(name, .54 if window else .86 if row == 0 else .77, bounds, supports)
                if window:
                    w = side*2 + (i > 1)
                    if flank:
                        part.box_from(6, 54+w*6)
                        part.box_from(7, 36+w*6)
                        part.box_from(2, 204+w*24, 4)
                        part.box_from(1, 944+w*6)
                        part.box_from(4, 1100+w*6)
                        part.box((sign*4.34,mid,1.6),(.08,1.12,.061),1)
                    else:
                        w = side*3 + (i > 1)
                        part.box_from(6, w*6)
                        part.box_from(7, w*6)
                        part.box_from(2, w*24, 4)
                        part.box_from(1, 798+w*12, 2)
                        part.box_from(4, 1052+w*6)
                    # A solid timber reveal runs through the thickness of the log wall.
                    part.box(bounds[:3], bounds[3:], 1)
            for j in js:
                a,b,r = stock(1, 6 + 10*(4*j + 2*side + flank))
                axis = (b-a).normalized()
                cuts = [None]+[cut_profile() for _ in edges[1:-1]]+[None]
                for i, (lo,hi) in enumerate(zip(edges, edges[1:])):
                    part = pieces.get(f'{wall}{i}{row}')
                    if not part or (row == 1 and i in ((1,3) if flank else (1,5))):
                        continue
                    part.log(a+axis*(lo-edges[0]),a+axis*(hi-edges[0]),r,1,cuts[i],cuts[i+1],
                             phase=((lo+j*.13)/3) % 1)
    # Gable courses taper towards the ridge. The upper window stays with its lintel.
    for row in range(2):
        supports = [f'{("West","East")[side]}{i}2' for i in (1,2,3,4,5)] if not row else [f'Gable{side}0']
        p = Piece(f'Gable{side}{row}', .83, (0,sign*3,3.99+1.12*row,4.86-2.57*row,.39,1.09),supports)
        for j in (range(4) if row == 0 else range(4,7)):
            a,b,r = stock(1,446+10*(side*7+j))
            p.log(a,b,r,phase=.43)
        if row == 0:
            w = side*3+2
            p.box_from(6, w*6)
            p.box_from(7, w*6)
            p.box_from(2, w*24, 4)
            p.box_from(1, 798+w*12,2)
            p.box_from(4, 1052+w*6)


# Recover the original door, porch braces, log pile, and chimney courses.
p = Piece('Door', .68, (0,-3.25,1.13,1.55,.38,2.21))
p.box_from(6,36,2)
p.box_from(1,870,6)
p.box((0,-3.49,.56),(1.46,.045,.12),2)
p.box((0,-3.49,1.86),(1.46,.045,.12),2)
p.box((0,-3.49,1.21),(1.83,.045,.092),1,.76)
for x in (-.57,.57):
    for z in (.56,1.86):
        p.box((x,-3.52,z),(.075,.038,.075),6)
p = Piece('Canopy',.57, (0,-3.96,2.6,2.71,1.41,.32), ['Post0','Post1','West32'])
p.box_from(1,938)
p.box_from(4,1088)
p = Piece('Threshold',1.1,(0,-3.99,.078,2.45,1.06,.12))
p.box_from(1,926,2)
for i, s in enumerate((-1,1)):
    p = Piece(f'Post{i}',.45,(s*1.08,-4.35,1.28,.175,.183,2.29))
    p.log(*stock(2,184+10*i),mat=2)
    p.log(*stock(1,906+10*i))
p = Piece('Firewood',.44,(2.58,-3.72,.36,1.1,.57,.69))
for i in range(14):
    p.log(*stock(1,968+10*i),phase=rng.random())
p = Piece('Stack',1.1,(1.82,.84,5.82,.72,.72,1.08),['Roof12'])
p.box_from(5,0,33)
p.box_from(6,48)
p.box_from(4,1094)

# Strip the original draped roof into sloping 2 x 4 sections on each side.
# Every section has rafters, a solid underside, edge snow and a matching ridge.
slope = .64
for side, s in enumerate((-1,1)):
    edge = ('South','North')[side]
    for k in range(4):
        lo, hi = -3.89+k*7.78/4, -3.89+(k+1)*7.78/4
        for upper in (False,True):
            a,b = (0.,2.425) if upper else (2.425,4.85)
            section = f'Roof{side}{k}' + ('R' if upper else '')
            u = (a+b)*.5
            slant = math.atan(slope*1.08/1.16)
            if upper:
                parents = [f'Roof{side}{k}']
                if k in (0,3):
                    parents.append(f'Gable{int(k==3)}1')
            else:
                parents = [edge + str((0,1,3,4)[k])+'2']
            p = Piece(section,.72,(s*u,(lo+hi)/2,6.04-u*slope,
                      (b-a)/cos(slant)-.19,hi-lo-.042,.294),parents, s*math.degrees(slant))
            p.box((s*u,(lo+hi)/2,5.86-u*slope),
                  ((b-a)*math.sqrt(1+slope*slope),hi-lo,.16),1,-s*math.atan(slope))
            # Sample the existing snow lattice, including the across-ridge undulation.
            def top(j,l):
                i = 526*side+24*min(15,j)+min(23,l)
                point = source(4,i)[(2 if j == 16 else 3) if l == 24 else int(j==16)]
                assert abs(point.x - s*j*4.85/16) < .001
                return point
            def normal(pt):
                x,y,_ = pt
                nx = s*slope-.1037*cos(y*2.3+x*1.7)+.135*sin(x*3-y*2)
                ny = -.1403*cos(y*2.3+x*1.7)-.09*sin(x*3-y*2)
                return V((nx,ny,1)).normalized()
            for j in (range(8) if upper else range(8,16)):
                for l in range(6*k,6*(k+1)):
                    pts = [top(j,l),top(j+1,l),top(j+1,l+1),top(j,l+1)]
                    p.face(pts,4,normal=(0,0,1),smooth=[normal(q) for q in pts])
                    for m, (show,axis) in enumerate((
                        (l==6*k,(0,-1,0)),(j in (7,15),(s,0,0)),
                        (l==6*k+5,(0,1,0)),(j in (0,8),(-s,0,0)))):
                        if show:
                            q,r = pts[m],pts[(m+1)%4]
                            footing = lambda v: V((v.x,v.y,5.9-abs(v.x)*slope))
                            p.face([q,r,footing(r),footing(q)],4,normal=axis,tint=.86)
            for i in range(3*k,3*k+3):
                q,r,rad = stock(1,586+106*side+i*8,8)
                mid = (q+r)*.5
                p.log(q if upper else mid, mid if upper else r,rad,n=8)
            if k in (0,3):
                q,r,rad = stock(2,144+20*int(k==3)+10*side)
                mid = (q+r)*.5
                p.log(q if upper else mid,mid if upper else r,rad,mat=2)
            if not upper:
                q,r,rad = stock(1,586+106*side+96)
                p.log(V((q.x,lo,q.z)),V((q.x,hi,q.z)),rad)
                for t in range(22):
                    index = 526*side+416+t*5
                    if lo <= source(4,index)[2].y < hi:
                        for f in range(index,index+5):
                            pts = source(4,f)
                            p.face(pts,4,normal=average(pts)-pts[2])

# The scripted importer converts this small interchange file into native mesh sub-assets.
keys = list(pieces)
with (out/'Lodge.hemucabin').open('wb') as file:
    def emit(fmt,*args):
        file.write(struct.pack('<'+fmt,*args))
    emit('4si',b'LOG2',len(keys))
    for name, p in pieces.items():
        assert p.verts and p.faces[0] and min(p.size)>0
        assert np.isfinite(p.verts).all() and np.linalg.norm(np.array(p.verts)[:,3:6],axis=1).min() > .99
        emit(f'B{len(name)}s',len(name),name.encode('ascii'))
        emit('8fi',*p.center,*p.size,p.angle,p.hp,len(p.supports))
        for parent in p.supports:
            emit('i',keys.index(parent))
        emit('i',len(p.verts))
        for v in p.verts:
            emit('8f4B',*v)
        for indices in p.faces:
            emit('i',len(indices))
            emit(f'{len(indices)}H',*indices)
print('LODGE_EXPORTED',len(keys),'pieces',sum(sum(map(len,p.faces)) for p in pieces.values())//3,'triangles')

if '--preview' in sys.argv:
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    material = bpy.data.materials.new('Atlas test')
    material.use_nodes = True
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = image
    vc = nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Color'
    mix = nodes.new('ShaderNodeMixRGB')
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1
    links.new(tex.outputs[0],mix.inputs[1])
    links.new(vc.outputs[0],mix.inputs[2])
    links.new(mix.outputs[0],nodes.get('Principled BSDF').inputs[0])
    for p in pieces.values():
        mesh = bpy.data.meshes.new(p.name)
        verts = [(v[2]+p.center.z,v[0]+p.center.x,v[1]+p.center.y) for v in p.verts]
        tris = [f[i:i+3] for f in p.faces for i in range(0,len(f),3)]
        mesh.from_pydata(verts,[],tris)
        col = mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
        for i,v in enumerate(p.verts):
            col.data[i].color = [x/255 for x in v[8:12]]
        uv = mesh.uv_layers.new()
        for i,loop in enumerate(mesh.loops):
            uv.data[i].uv = p.verts[loop.vertex_index][6:8]
        mesh.materials.append(material)
        obj = bpy.data.objects.new(p.name,mesh)
        bpy.context.collection.objects.link(obj)
    bpy.ops.object.camera_add(location=(-12,-18,7))
    scene = bpy.context.scene
    scene.camera = bpy.context.object
    scene.camera.rotation_euler = (V((0,0,3.1))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.lens = 43
    bpy.ops.object.light_add(type='SUN',rotation=(.57,-.51,-.4))
    bpy.context.object.data.energy = 3.
    scene.world = bpy.data.worlds.new('Sky')
    scene.world.color = (.47,.59,.8)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 3
    scene.render.resolution_x = 900
    scene.render.resolution_y = 620
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(out/'preview.png')
    bpy.ops.render.render(write_still=True)

