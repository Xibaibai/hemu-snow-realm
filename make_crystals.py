"""Create faceted glacial crystals with mineral seams and polished edges."""
import bpy
from pathlib import Path
from math import sin,cos,pi
from mathutils import Vector
out=Path(__file__).resolve().parent/'assets'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def material(name,col,metal,rough,em=0):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*col,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    p.inputs['Coat Weight'].default_value=.32
    p.inputs['Coat Roughness'].default_value=.16
    p.inputs['Emission Color'].default_value=(*col,1)
    p.inputs['Emission Strength'].default_value=em
    return m
mats=[material('Deep glacial blue',(.025,.09,.32),.42,.23,.06),
      material('Blue crystal',(.035,.28,.66),.35,.19,.11),
      material('Clear ice facets',(.22,.66,.91),.28,.17,.17),
      material('Frosted tips',(.66,.9,1),.23,.26,.18),
      material('Mineral seams',(.26,.85,1),.18,.22,.7)]
v=[];f=[];mi=[]
def cv(p):return (p[0],-p[2],p[1])
def face(pts,m):
    i=len(v);v.extend(cv(p) for p in pts)
    f.append(tuple(range(i,i+len(pts))));mi.append(m)
def edge(a,b,r,m):
    a,b=Vector(a),Vector(b);d=(b-a).normalized()
    u=d.cross(Vector((0,1,0)))
    if u.length<.001:u=d.cross(Vector((1,0,0)))
    u.normalize();w=d.cross(u).normalized()
    ring=lambda p:[p+r*(u*cos(j*2*pi/4)+w*sin(j*2*pi/4)) for j in range(4)]
    aa,bb=ring(a),ring(b)
    for j in range(4):face([aa[j],aa[(j+1)%4],bb[(j+1)%4],bb[j]],m)
n=6
base=[];mid=[];shoulder=[]
for i in range(n):
    a=i*2*pi/n
    base.append(Vector((cos(a)*.85,0,sin(a)*.85)))
    mid.append(Vector((cos(a)*(.93+.06*sin(i*3)),.43+.06*sin(i*2),sin(a)*.93)))
    shoulder.append(Vector((cos(a)*.63+.09,.76+.055*cos(i*2),sin(a)*.63)))
tip=Vector((.24,1,.06))
for i in range(n):
    j=(i+1)%n
    face([mid[i],mid[j],base[j],base[i]],i%2)
    face([shoulder[i],shoulder[j],mid[j],mid[i]],[1,2,1,0,1,2][i])
    face([tip,shoulder[j],shoulder[i]],[2,3,2,1,2,3][i])
    if i%2==0:
        edge(base[i],mid[i],.008,2)
        edge(mid[i],shoulder[i],.009,4)
        edge(shoulder[i],tip,.007,3)
    # Thin fractures follow the surface of each face.
    a=mid[i].lerp(mid[j],.26)
    b=shoulder[i].lerp(shoulder[j],.72)
    c=mid[i].lerp(mid[j],.67)
    face([a*1.006,b*1.006,c.lerp(b,.38)*1.006],2 if i%2 else 4)
mesh=bpy.data.meshes.new('Glacial shard')
mesh.from_pydata(v,[],f);mesh.update()
for m in mats:mesh.materials.append(m)
for p,i in zip(mesh.polygons,mi):p.material_index=i
obj=bpy.data.objects.new('GlacialShard',mesh);bpy.context.collection.objects.link(obj)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'crystals.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'crystals.glb'),export_format='GLB',export_yup=True)
print('CRYSTALS_OK')

