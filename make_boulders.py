"""Generate snow-capped glacial boulders with packed PBR textures."""
import bpy, math, random
from pathlib import Path
from mathutils import Vector, noise
out=Path(__file__).resolve().parent/'assets'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def material(name,color,rough):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=rough
    return m,p
rock,p=material('Boulder | fractured granite',(.22,.26,.34),.85)
snow,sp=material('Boulder | wind packed snow',(.82,.9,1),.93)
def texture(mat,p,filename,normal=False):
    im=bpy.data.images.load(str(out/filename),check_existing=True)
    if normal:im.colorspace_settings.name='Non-Color'
    im.pack()
    nt=mat.node_tree;t=nt.nodes.new('ShaderNodeTexImage');t.image=im
    if normal:
        n=nt.nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.72
        nt.links.new(t.outputs['Color'],n.inputs['Color'])
        nt.links.new(n.outputs['Normal'],p.inputs['Normal'])
    else:nt.links.new(t.outputs['Color'],p.inputs['Base Color'])
texture(rock,p,'rock-color.png')
texture(rock,p,'rock-normal.png',True)
texture(snow,sp,'snow-normal.png',True)
for variant in range(3):
    rng=random.Random(93+variant)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1)
    src=bpy.context.object;mesh=src.data
    points=[]
    offset=Vector((variant*4.3,2.7,1.1))
    for v in mesh.vertices:
        d=v.co.normalized()
        n=noise.fractal(d*2.8+offset,1.0,2.0,3)
        broad=noise.noise(d*1.8+offset)
        r=1+.15*n+.19*broad
        # Slanted layers and a flatter buried base.
        x=(d.x*r*.51+d.z*.065)
        y=(d.y*r*.49)
        z=(d.z*r*.5)
        points.append(Vector((x,y,z)))
    faces=[tuple(p.vertices) for p in mesh.polygons]
    verts=[tuple(v) for v in points];indices=[0]*len(faces)
    # A distinct snow shell follows the upper faces, with a broken edge.
    cap={}
    for i,pv in enumerate(points):
        if pv.z>-.04:
            q=pv.copy()
            q.x*=1.018;q.y*=1.018
            q.z+=.024+.016*(.5+.5*noise.noise(pv*9+offset))
            cap[i]=len(verts);verts.append(tuple(q))
    edges={}
    for f in faces:
        if all(i in cap for i in f) and sum(points[i].z for i in f)/3 > .016+ .047*noise.noise(sum((points[i] for i in f),Vector())*3+offset):
            indices.append(1)
            # Defer appended faces until the original list is complete.
            for a,b in zip(f,f[1:]+f[:1]):
                key=tuple(sorted((a,b)))
                edges[key]=(edges.get(key,(0,a,b))[0]+1,a,b)
    # Reconstruct the same cap selection in order.
    caps=[]
    for f in faces:
        if all(i in cap for i in f) and sum(points[i].z for i in f)/3 > .016+.047*noise.noise(sum((points[i] for i in f),Vector())*3+offset):
            caps.append(tuple(cap[i] for i in f))
    allfaces=faces+caps
    for count,a,b in edges.values():
        if count==1:
            allfaces.append((a,b,cap[b],cap[a]));indices.append(1)
    result=bpy.data.meshes.new('Boulder'+str(variant))
    result.from_pydata(verts,[],allfaces);result.update()
    result.materials.append(rock);result.materials.append(snow)
    uv=result.uv_layers.new(name='UVMap')
    for poly,mat in zip(result.polygons,indices):
        poly.material_index=mat
        poly.use_smooth=mat==1
        coords=[]
        for vi in poly.vertices:
            q=Vector(verts[vi])
            coords.append([math.atan2(q.y,q.x)/(2*math.pi)+.5,math.acos(max(-1,min(1,q.z/max(q.length,.001))))/math.pi])
        if max(a[0] for a in coords)-min(a[0] for a in coords)>.5:
            for a in coords:
                if a[0]<.5:a[0]+=1
        for li,co in zip(poly.loop_indices,coords):uv.data[li].uv=co
    bpy.data.objects.remove(src,do_unlink=True)
    obj=bpy.data.objects.new('Boulder'+str(variant),result)
    bpy.context.collection.objects.link(obj)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'boulders.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'boulders.glb'),export_format='GLB',export_yup=True)
print('BOULDERS_OK')

