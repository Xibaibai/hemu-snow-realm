"""Build the Hemu stream mill. Run after make_cabins.py to share the pine textures."""
from pathlib import Path
from math import cos, sin, pi, tau, atan, hypot
from random import Random
import bpy
from mathutils import Vector

assets = Path(__file__).resolve().parent / 'assets'
rng = Random(7106)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
with bpy.data.libraries.load(str(assets / 'cabin.blend')) as (source, dest):
    dest.materials = ['01 · Weathered pine', '03 · Cut end grain', '04 · Powder snow',
                      '06 · Iron fittings', '07 · Amber windows']
materials = list(dest.materials)
paint = bpy.data.materials.new('Mill · mineral pigments')
paint.use_nodes = True
paint.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1)
materials.append(paint)
PINE, END, SNOW, IRON, LAMP = range(5)
# Pigments are linear RGB. Neutral timber and iron use the shared cabin PBR maps.
red = (.43, .055, .023)
blue = (.027, .19, .215)
gold = (.84, .40, .09)
ivory = (.81, .69, .42)
rope = (.38, .19, .08)
slate = (.10, .125, .155)
frost = (.43, .72, .89)

def xyz(p):
    return (p[0], -p[2], p[1])

class Part:
    """Authored in game metres, one GLB node per pivot and one draw per finish."""
    def __init__(self):
        self.points, self.faces, self.uv, self.indices, self.rgb = [], [], [], [], []

    def geo(self, verts, faces, mat, shade=1, uvs=None):
        off = len(self.points)
        ink = mat if isinstance(mat, tuple) else (1, 1, 1)
        self.points.extend(map(xyz, verts))
        self.rgb.extend([tuple(v * shade for v in ink) + (1,)] * len(verts))
        for idx, face in enumerate(faces):
            self.faces.append([off + n for n in face])
            self.indices.append(5 if isinstance(mat, tuple) else mat)
            self.uv.extend(uvs[idx] if uvs else [(0, 0), (1, 0), (1, 1), (0, 1)][:len(face)])

    def plank(self, center, size, mat=PINE, angle=0, yaw=0, shade=1):
        x, y, z = center
        w, h, d = (a / 2 for a in size)
        c, s, C, S = cos(angle), sin(angle), cos(yaw), sin(yaw)
        pts = []
        for u, v, t in [(-w,-h,-d),(w,-h,-d),(w,h,-d),(-w,h,-d),
                        (-w,-h,d),(w,-h,d),(w,h,d),(-w,h,d)]:
            a = c*u - s*v
            pts.append((x + C*a + S*t, y + s*u + c*v, z - S*a + C*t))
        self.geo(pts, [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], mat, shade)

    def shaft(self, start, end, r, mat=PINE, n=9, shade=1, cap=True, taper=None):
        a, b = Vector(start), Vector(end)
        axis = (b-a).normalized()
        s = axis.cross(Vector((0, 1, 0)))
        if s.length < .01:
            s = axis.cross(Vector((1, 0, 0)))
        s.normalize()
        t = axis.cross(s)
        rim = [s*cos(i*tau/n) + t*sin(i*tau/n) for i in range(n)]
        verts = [a+r*q for q in rim] + [b+(taper if taper is not None else r)*q for q in rim]
        u = rng.random()
        v = u+(a-b).length/3
        self.geo(verts, [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)], mat, shade,
                 [[(u,i/n),(u,(i+1)/n),(v,(i+1)/n),(v,i/n)] for i in range(n)])
        if not cap:
            return
        uv = [(.5+.49*cos(i*tau/n),.5+.49*sin(i*tau/n)) for i in range(n)]
        for points, offset in [(list(reversed(verts[:n])), a), (verts[n:], b)]:
            self.geo(points+[offset], [(i,(i+1)%n,n) for i in range(n)], END if mat == PINE else mat,
                     shade, [[uv[i],uv[(i+1)%n],(.5,.5)] for i in range(n)])

    def snow(self, x, y, z, w, h, d):
        pts, faces = [], []
        for j in range(5):
            lat = pi*(j/4-.5)
            for i in range(10):
                a = i*tau/10
                pts.append((x+w*cos(lat)*cos(a), y+h*sin(lat), z+d*cos(lat)*sin(a)))
                if j:
                    k = (j-1)*10+i
                    b = (j-1)*10+(i+1)%10
                    faces.append((k,k+10,b+10,b))
        self.geo(pts, faces, SNOW)

    def finish(self, name, pivot=(0, 0, 0)):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.update()
        for mat in materials:
            mesh.materials.append(mat)
        for polygon, idx in zip(mesh.polygons, self.indices):
            polygon.material_index = idx
            polygon.use_smooth = idx == SNOW
        uv = mesh.uv_layers.new(name='UVMap')
        for entry, xy in zip(uv.data, self.uv):
            entry.uv = xy
        colors = mesh.color_attributes.new(name='Tint', type='FLOAT_COLOR', domain='POINT')
        for entry, color in zip(colors.data, self.rgb):
            entry.color = color
        ob = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(ob)
        ob.location = xyz(pivot)
        return ob

house = Part()
plank, shaft, snow = house.plank, house.shaft, house.snow
ridge, pitch = 6.0, .64
# Saddle-notched logs. Cap the ends with the cross-grain material.
plank((0,1.33,0),(7.95,4.4,5.9),shade=.66)
for j in range(13):
    y = -.87+j*.36
    for side in [-1, 1]:
        length = 4.04 if j == 12 else 4.29
        shaft((-length,y,side*2.96),(length,y,side*2.96),.221,shade=rng.uniform(.65,1))
        if j < 12:
            shaft((side*3.96,y+.15,-3.31),(side*3.96,y+.15,3.31),.214,shade=rng.uniform(.67,1))
for side in [-1, 1]:
    for j in range(7):
        y = 3.79+j*.34
        w = (ridge-y)/pitch
        shaft((-w,y,side*2.96),(w,y,side*2.96),.194,shade=rng.uniform(.68,.96),cap=False)
    for j in range(10):
        z = j*.79-3.55
        shaft((0,ridge-.12,z),(side*4.83,ridge-pitch*4.83-.12,z),.108,n=7,cap=False)
    a = -side*atan(pitch)
    plank((side*2.43,ridge-2.43*pitch,0),(5.82,.22,7.72),angle=a)
    shaft((side*4.8,2.84,-3.91),(side*4.8,2.84,3.91),.168)
    # Continuous curved drifts with rounded eaves, sharing vertices for soft normals.
    pts, faces = [], []
    for k in range(24):
        z = (k/23-.5)*7.88
        for j in range(18):
            u = min(1,j/15)
            x = side*(4.86*u + [0,.09,.02][max(0,j-15)])
            h = ridge+.43 - abs(x)*pitch + .036*sin(z*3+x*2)+.058*cos(z*1.8-x)
            pts.append((x,h-[0,.12,.4][max(0,j-15)],z))
            if j and k:
                i = k*18+j
                face = (i-19,i-1,i,i-18)
                faces.append(face if side == 1 else tuple(reversed(face)))
    house.geo(pts, faces, SNOW)
    for edge in [-1,1]:
        plank((side*2.43,ridge-.02-2.43*pitch,edge*3.89),(5.94,.28,.18),blue,a)
        plank((side*2.43,ridge+.265-2.43*pitch,edge*3.87),(5.86,.35,.20),SNOW,a)
        for k in range(15):
            x = side*(.18+.324*k)
            y = ridge-.026-abs(x)*pitch
            plank((x,y,edge*3.99),(.105,.105,.036),ivory,pi/4)
    for j in range(15):
        z = rng.uniform(-3.76,3.76)
        x = side*4.9
        shaft((x,2.99,z),(x,2.96-rng.uniform(.10,.69),z),rng.uniform(.026,.064),frost,5,cap=False,taper=.004)
    for j in range(8):
        snow(side*4.85,3.18,j-3.5,.16,.18+rng.random()*.09,.58)
shaft((0,ridge+.37,-4),(0,ridge+.37,4),.18,SNOW,10)
# Hearth and flashed chimney.
for j in range(10):
    plank((-2.44,4.28+j*.236,-1.2),(.81,.225,.79),slate,shade=rng.uniform(.55,1))
plank((-2.44,6.61,-1.2),(1,.16,.98),IRON)
snow(-2.45,6.71,-1.2,.64,.19,.62)

def window(x, y, z, yaw, w=1.26, h=1.26):
    def detail(u,v,d,W,H,D,mat,angle=0):
        plank((x+u*cos(yaw)+d*sin(yaw), y+v, z-u*sin(yaw)+d*cos(yaw)),
              (W,H,D), mat,angle,yaw)
    detail(0,0,0,w+.39,h+.38,.17,IRON)
    detail(0,0,.106,w,h,.055,LAMP)
    for s in [-1,1]:
        detail(s*(w+.14)/2,0,.14,.163,h+.37,.23,blue)
        detail(0,s*(h+.14)/2,.146,w+.53,.148,.235,blue)
        detail(0,s*(h+.29)/2,.20,w+.57,.06,.24,red)
        detail(0,s*(h+.39)/2,.20,w+.61,.109,.39,SNOW)
        detail(s*(w+.14)/2,0,.268,.096,.096,.022,ivory,pi/4)
        for j in range(3):
            detail((j-1)*.32,s*(h+.14)/2,.271,.076,.076,.016,gold,pi/4)
    detail(0,0,.18,.068,h,.09,PINE)
    detail(0,.14,.18,w,.076,.09,PINE)

for s in [-1,1]:
    for i in [-1,1]:
        window(i*2.47,1.64,s*3.2,0 if s>0 else pi)
        window(s*4.19,1.44,i*1.78,s*pi/2,1.07,1.13)
    if s<0:
        window(0,4.26,s*3.2,pi,.92,.81)
    # Heavy planked door on both bankside approaches.
    for j in range(6):
        plank((s*4.21,1.09,(j-2.5)*.205),(2.32,.205,.22),PINE,pi/2,pi/2,shade=.59+.055*j)
    for h in [.32,1.88]:
        plank((s*4.35,h,0),(.07,.127,1.24),IRON)
    for i in [-1,1]:
        plank((s*4.26,1.18,i*.73),(.28,2.48,.165),blue)
    plank((s*4.28,2.38,0),(.38,.19,1.85),red)
    plank((s*4.39,1.48,0),(.33,.33,.062),LAMP,pi/4,pi/2)
    plank((s*4.48,.014,0),(.71,.24,1.68),PINE)
    snow(s*4.66,.107,.63,.34,.085,.39)

# Decorative round attic window and its eight wooden tracery bars.
for d, r, mat in [(3.22,.85,blue),(3.30,.73,red),(3.35,.64,ivory),(3.4,.56,LAMP)]:
    shaft((0,4.73,d-.09),(0,4.73,d),r,mat,24)
for j in range(8):
    a = j*pi/4
    shaft((0,4.73,3.42),(.59*cos(a),4.73+.59*sin(a),3.42),.027,PINE,6,cap=False)
shaft((0,4.73,3.4),(0,4.73,3.49),.146,gold)

# Pier planks aligned with the snow edge and a pair of timber abutments.
for j in range(14):
    plank((3.675,-.052,3.04+(j+.5)*.315),(2.4,.2,.304),shade=rng.uniform(.62,.9))
for x in [2.63,4.72]:
    plank((x,-.26,5.216),(.216,.32,4.63))
    for z in [3.54,5.31,7.21]:
        shaft((x,-2.52,z),(x,.85,z),.145)
        for h in [.32,.39,.73]:
            shaft((x,h,z),(x,h+.046,z),.168,rope,9,cap=False)
        snow(x,.89,z,.21,.116,.215)
    for start,end in [(3.54,5.31),(5.31,7.21)]:
        def knot(t):
            return (x,.65-.75*t*(1-t),start+(end-start)*t)
        for j in range(7):
            shaft(knot(j/7),knot((j+1)/7),.03,rope,5,cap=False)
    for j in range(4):
        snow(x,.085,3.77+j,.245,.11,.6)
for x,z,r,h in [(3.2,4.23,.39,.96),(3.32,5.09,.29,.69)]:
    shaft((x,.038,z),(x,h,z),r,END,14)
    for j in range(14):
        a = tau*j/14
        plank((x+r*sin(a),h*.51,z+r*cos(a)),(r*.437,h,.038),PINE,
              yaw=a,shade=rng.uniform(.6,1))
    for k in [.16,.77,.955]:
        shaft((x,h*k,z),(x,h*k+.053,z),r+.038,IRON,14,cap=False)
    snow(x,h+.025,z,r*1.11,.093,r*1.08)
shaft((4.72,.1,7.21),(4.72,3.12,7.21),.098)
shaft((3.65,2.95,7.21),(4.97,2.95,7.21),.079)
shaft((3.65,3.028,7.21),(4.97,3.028,7.21),.04,SNOW)
shaft((3.83,2.65,7.21),(3.83,2.94,7.21),.026,IRON)
shaft((3.83,2.03,7.21),(3.83,2.63,7.21),.21,LAMP,8)
for h in [2,2.57]:
    shaft((3.83,h,7.21),(3.83,h+.087,7.21),.261,red,8)
for i in range(8):
    a = i*pi/4
    x,z = 3.83+.21*cos(a),7.21+.21*sin(a)
    shaft((x,2.07,z),(x,2.62,z),.019,red,5,cap=False)

# Axle, outboard bearing and chute. Water surface in the game is world y=0.
wx, wy, wz = -1.5, .97, 7.43
shaft((wx,wy,3.05),(wx,wy,8.85),.245,PINE,14)
for s in [-1,1]:
    x=wx+s*1.54
    shaft((x,-2.48,8.72),(x,1.19,8.72),.184)
    shaft((x,-.98,8.72),(wx,.91,8.72),.127)
    snow(x,1.21,8.72,.24,.16,.22)
plank((wx,.72,8.72),(3.64,.296,.324))
plank((wx,.82,8.74),(.71,.79,.44),IRON)
shaft((wx,wy,8.88),(wx,wy,9.06),.30,gold,14)
shaft((wx,wy,9.05),(wx,wy,9.18),.21,IRON,14)
for x in [-2.8,-1.74]:
    plank((x,4.26,5.31),(.119,.35,4.31))
    plank((x,4.47,5.31),(.18,.12,4.35),SNOW)
    shaft((x,2.79,3.18),(x,4.07,6.47),.103)
    for j in range(6):
        z = 5.02+.46*j
        shaft((x,4.14,z),(x,3.75+rng.random()*.28,z),.036,frost,5,cap=False,taper=.003)
plank((-2.27,4.1,5.31),(1.11,.18,4.31))
for z in [4.15,5.99,7.33]:
    plank((-2.27,4.0,z),(1.36,.139,.123),IRON)
house.finish('Watermill')

wheel = Part()
for side in [-1,1]:
    d = side*.605
    for i in range(24):
        a = i*tau/24
        # Fitted timber segments of the two rim rings, reinforced by iron straps.
        for radius, width, depth, mat in [(2.36,.29,.194,PINE),(2.507,.046,.21,IRON),(2.20,.058,.21,red)]:
            wheel.plank((radius*cos(a),radius*sin(a),d),(width,2*radius*.1322,depth),
                        mat,a,shade=rng.uniform(.69,1))
        x,y = 2.35*cos(a),2.35*sin(a)
        wheel.shaft((x,y,d),(x,y,d+side*.14),.052,gold,7)
        if not i%2:
            wheel.plank((1.27*cos(a),1.27*sin(a),d),(2.17,.18,.162),PINE,a)
            wheel.plank((2.12*cos(a),2.12*sin(a),d),(.184,.226,.20),IRON,a)
            wheel.plank((1.30*cos(a),1.30*sin(a),d+side*.09),(1.45,.04,.025),red,a)
    for r,depth,mat in [(.49,.168,PINE),(.403,.207,IRON),(.35,.248,red),(.29,.285,gold)]:
        wheel.shaft((0,0,d-side*.11),(0,0,d+side*depth),r,mat,16)
for i in range(24):
    a = i*tau/24 + pi/24
    for k,r in enumerate([2.45,2.70]):
        wheel.plank((r*cos(a),r*sin(a),0),(.254,.114,1.6),PINE,a,shade=.81 if k else .6)
    wheel.plank((2.825*cos(a),2.825*sin(a),0),(.044,.136,1.63),blue,a)
wheel.finish('MillWheel',(wx,wy,wz))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(assets/'mill.blend'))
bpy.ops.export_scene.gltf(filepath=str(assets/'mill.glb'),export_format='GLB',
                          export_yup=True,export_vertex_color='ACTIVE')
print('MILL_OK')
