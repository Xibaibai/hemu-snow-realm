import bpy,sys,os,math,random,json,bmesh
import numpy as np
from math import sin,cos,pi
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root))
import ground,shore,layout
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
out=Path(os.getenv('HEMU_OUTPUT',root))
out.mkdir(exist_ok=True,parents=True)
def material(name,glow=False):
 m=bpy.data.materials.new(name);m.use_nodes=True
 n=m.node_tree.nodes;p=n.get('Principled BSDF')
 v=n.new('ShaderNodeVertexColor');v.layer_name='Col'
 m.node_tree.links.new(v.outputs[0],p.inputs['Base Color'])
 p.inputs['Roughness'].default_value=.87
 if glow:
  m.node_tree.links.new(v.outputs[0],p.inputs['Emission Color'])
  p.inputs['Emission Strength'].default_value=1.45
 return m
mat=material('Winter');lit=material('Light',True)
class Batch:
 def __init__(self):self.v=[];self.f=[];self.c=[]
 def face(self,pts,c):
  i=len(self.v);self.v.extend(pts);self.f.append(tuple(range(i,i+len(pts))));self.c.append(c)
 def solid(self,a,b,col,end=None):
  self.face(a[::-1],end or col);self.face(b,end or col)
  for i in range(len(a)):self.face([a[i-1],a[i],b[i],b[i-1]],col)
 def box(self,x,y,z,w,d,h,c):
  def layer(Z):return [(x+i*w/2,y+j*d/2,Z) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
  self.solid(layer(z-h/2),layer(z+h/2),c)
 def rod(self,p,q,r,col,n=8,end=None):
  p,q=Vector(p),Vector(q);ax=(q-p).normalized();u=ax.orthogonal().normalized()*r;v=ax.cross(u)
  ring=[u*cos(i*2*pi/n)+v*sin(i*2*pi/n) for i in range(n)]
  self.solid([tuple(p+a) for a in ring],[tuple(q+a) for a in ring],col,end)


library={};stats={};collections={}
for i in range(3):
 c=bpy.data.collections.new('LOD'+str(i));scene.collection.children.link(c);collections[i]=c
def register(name,batches):
 stats[name]=[]
 assert len(batches)==3
 for level,b in enumerate(batches):
  key=name+'_L'+str(level)
  m=bpy.data.meshes.new(key);m.from_pydata(b.v,[],b.f);m.update()
  o=bpy.data.objects.new(key,m);collections[level].objects.link(o);library[key]=o
  c=np.asarray(b.c,dtype=np.int64)
  assert len(c)==len(m.polygons) and np.isfinite(b.v).all()
  rgb=np.stack([(c>>s)&255 for s in (16,8,0)],axis=1)/255.
  rgba=np.column_stack((np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4),np.ones(len(c))))
  counts=np.asarray([len(f) for f in b.f])
  a=m.color_attributes.new(name='Col',type='BYTE_COLOR',domain='CORNER')
  a.data.foreach_set('color',np.repeat(rgba,counts,axis=0).astype('f').ravel())
  m.materials.append(mat)
  if np.any(c==0xffad51):
   m.materials.append(lit);m.polygons.foreach_set('material_index',(c==0xffad51).astype('i'))
  if name.startswith(('drift','rock','valley','ice')):
   bm=bmesh.new();bm.from_mesh(m);bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00001);bm.to_mesh(m);bm.free()
   m.polygons.foreach_set('use_smooth',np.ones(len(m.polygons),dtype=bool))
  stats[name].append(sum(len(p.vertices)-2 for p in m.polygons))
def valley(name,vertices,faces,colors,smooth):
 w=faces[0][3];rows=len(vertices)//w
 batches=[]
 for skip in [1,2,4]:
  b=Batch();batches.append(b)
  xs=list(range(0,w-1,skip))+[w-1];ys=list(range(0,rows-1,skip))+[rows-1]
  b.v=[vertices[y*w+x] for y in ys for x in xs]
  for j,y in enumerate(ys[:-1]):
   for i,x in enumerate(xs[:-1]):
    v=j*len(xs)+i;b.f.append((v,v+1,v+1+len(xs),v+len(xs)));b.c.append(colors[y*(w-1)+x])
 register('valley',batches)
ground.build(valley)
def stream(step):
 b=Batch()
 for y in range(-70,180,step):
  e=min(y+step,180);x=ground.river(y);u=ground.river(e)
  b.face([(x-6.2,y,-.34),(x+6.2,y,-.34),(u+6.2,e,-.34),(u-6.2,e,-.34)],0x387789)
 return b
register('stream',[stream(s) for s in [1,2,5]])
shore.build(Batch,register)
import trees,houses
trees.build(Batch,register);houses.build(Batch,register)
for level,c in collections.items():
 bpy.ops.object.select_all(action='DESELECT')
 if level==0:
  (out/'models').mkdir(exist_ok=True)
  for o in c.objects:
   if o.name in ('valley_L0','stream_L0'):continue
   o.select_set(True)
   bpy.ops.export_scene.gltf(filepath=str(out/'models'/(o.name[:-3]+'.glb')),export_format='GLB',use_selection=True,export_vertex_color='ACTIVE',export_normals=True,export_yup=True)
   o.select_set(False)
 for o in c.objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(out/('LOD%d.glb'%level)),export_format='GLB',use_selection=True,export_vertex_color='ACTIVE',export_normals=True,export_yup=True)
 c.hide_render=c.hide_viewport=True
plan=layout.layout()
for name,x,y,z,angle,s in plan:
 dist=math.hypot(x,y+18)
 lod=0 if dist<30 else 1 if dist<60 else 2
 obj=library[name+'_L'+str(lod)].copy();scene.collection.objects.link(obj)
 obj.location=(x,y,z);obj.rotation_euler.z=angle;obj.scale=(s,s,s)
(out/'layout.json').write_text(json.dumps(plan))
(out/'triangles.json').write_text(json.dumps(stats,indent=1))
bpy.ops.object.light_add(type='SUN',location=(15,-20,40))
sun=bpy.context.object;sun.data.energy=3.4;sun.data.color=(1,.79,.59);sun.data.angle=.09
sun.rotation_euler=Vector((-.78,.38,-.57)).to_track_quat('-Z','Y').to_euler()
scene.world=bpy.data.worlds.new('Sky');scene.world.color=(.36,.54,.85)
bpy.ops.object.camera_add(location=(0,-21,2.25))
cam=bpy.context.object;cam.rotation_euler=Vector((0,1,.134)).to_track_quat('-Z','Y').to_euler();cam.data.lens=26;cam.data.clip_end=1100
scene.camera=cam;scene.render.resolution_x=1440;scene.render.resolution_y=900
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   space=area.spaces.active
   space.overlay.show_overlays=False
   space.shading.color_type='VERTEX'
   space.shading.show_cavity=True
   space.region_3d.view_perspective='CAMERA'
scene.render.engine='CYCLES';scene.cycles.samples=12;scene.cycles.use_denoising=True
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Hemu.blend'))
print('DONE',len(stats),len(plan))
