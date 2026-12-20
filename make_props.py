"""Build reusable bridge and lantern models with packed timber textures."""
import bpy, random
from mathutils import Vector
from math import sin,cos,pi
from pathlib import Path
out=Path(__file__).resolve().parent/'assets'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
with bpy.data.libraries.load(str(out/'cabin.blend')) as (src,dst):
    names=['01 · Weathered pine','04 · Powder snow','06 · Iron fittings']
    dst.materials=names
wood,snow,iron=dst.materials
def material(name,c,metal,rough,em=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    p.inputs['Emission Color'].default_value=(*c,1)
    p.inputs['Emission Strength'].default_value=em
    return m
gold=material('Lantern brass',(.63,.32,.06),.68,.28)
red=material('Glowing red silk',(.85,.022,.012),.12,.38,1.8)
mats=[wood,snow,iron,gold,red]
# The game uses Y up. Author geometry in Blender coordinates (Z up).
def cv(p):return (p[0],-p[2],p[1])
class Batch:
    def __init__(self):self.v=[];self.f=[];self.mi=[];self.uv=[];self.colors=[];self.shade=1
    def mesh(self,verts,faces,mat):
        off=len(self.v)
        self.v.extend(cv(p) for p in verts)
        for x,y,z in verts:
            light=self.shade if mat==0 else 1
            if mat==4 and y>2.14:
                core=max(0,1-((y-2.59)/.43)**2)
                self.colors.append((.36+.64*core,.12+.88*core**2,.22+.77*core,1))
            else:self.colors.append((light,light,light,1))
        for face in faces:
            self.f.append(tuple(off+i for i in face));self.mi.append(mat)
            self.uv.append([(0,0),(1,0),(1,1),(0,1)] if len(face)==4 else [(0,0),(1,0),(.5,1)])
    def box(self,c,sz,mat):
        x,y,z=c; a,b,d=[q/2 for q in sz]
        verts=[(x+u*a,y+v*b,z+w*d) for u,v,w in
               [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),
                (-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
        self.mesh(verts,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)
    def rod(self,a,b,r,mat,n=10):
        a,b=Vector(a),Vector(b)
        d=(b-a).normalized();u=d.cross(Vector((0,1,0)))
        if u.length<.01:u=d.cross(Vector((1,0,0)))
        u.normalize();v=d.cross(u).normalized()
        verts=[p+r*(u*cos(j*2*pi/n)+v*sin(j*2*pi/n)) for p in [a,b] for j in range(n)]
        self.mesh(verts,[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)],mat)
    def drift(self,x,y,z,w,h,d):
        v=[];f=[]
        for i in range(6):
            a=pi*(i/5-.5)
            for j in range(12):
                t=2*pi*j/12
                v.append((x+cos(t)*w*cos(a),y+h*sin(a),z+d*sin(t)*cos(a)))
        for i in range(5):
            for j in range(12):
                a=i*12+j;b=i*12+(j+1)%12
                f.append((a,a+12,b+12,b))
        self.mesh(v,f,1)
    def finish(self,name):
        m=bpy.data.meshes.new(name);m.from_pydata(self.v,[],self.f);m.update()
        for mat in mats:m.materials.append(mat)
        colors=m.color_attributes.new(name='TimberTint',type='FLOAT_COLOR',domain='POINT')
        for item,c in zip(colors.data,self.colors):item.color=c
        for poly,mat in zip(m.polygons,self.mi):poly.use_smooth=mat in (1,4)
        uv=m.uv_layers.new(name='UVMap')
        for poly,idx,coords in zip(m.polygons,self.mi,self.uv):
            poly.material_index=idx
            for li,xy in zip(poly.loop_indices,coords):uv.data[li].uv=xy
        obj=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(obj)
random.seed(48)
bridge=Batch()
for j in range(57):
    z=(j+.5)*21/57-10.5
    bridge.shade=random.uniform(.59,1)
    bridge.box((0,-.11+random.uniform(-.006,.006),z),(5.4,.22,21/57-.021),0)
    # Subsections of the same grain sheet give every board a different cut.
    offset=random.random()
    bridge.uv[-2]=[(.04,offset),(.04,offset+.132),(.95,offset+.132),(.95,offset)]
    bridge.shade=1
    for s in [-1,1]:
        bridge.rod((s*2.49,.001,z),(s*2.49,.018,z),.028,2,8)
for s in [-1,1]:
    x=s*2.54
    bridge.box((x,-.39,0),(.35,.36,21),0)
    bridge.box((x,.025,0),(.35,.068,21),1)
    for i in range(22):
        z=-10+i*.95
        bridge.drift(x-s*.096,.01,z,.29+.22*random.random(),.074+.072*random.random(),.53+.43*random.random())
    for i in range(4):
        z=-10.22+i*6.81
        bridge.drift(x-s*.21,.025,z,.58,.124,.49)
    for h,r,mat in [(.53,.072,0),(1.02,.098,0),(1.12,.049,1)]:
        bridge.rod((x,h,-10.5),(x,h,10.5),r,mat)
    for j in range(10):
        z=(j/9-.5)*21
        bridge.box((x,.12,z),(.23,2.4,.23),0)
        bridge.box((x,1.274,z),(.29,.066,.29),2)
        bridge.drift(x,1.321,z,.21,.116,.204)
        for h in [.43,1.09,1.153]:
            bridge.rod((x,h,z),(x,h+.038,z),.168,3,12)
        bridge.box((x,.98,z),(.26,.11,.26),2)
        if j<9:
            bridge.rod((x,-.8,z),(x,-.35,z+21/9),.095,0)
            for d in [-1,1]:
                bridge.rod((x,.55,z+(1-d)*21/18),(x,.998,z+21/18),.061,0,8)
bridge.finish('Bridge')
lantern=Batch()
lantern.rod((0,-.2,0),(0,3.67,0),.102,0)
lantern.rod((-1.43,3.37,0),(.29,3.37,0),.084,0)
lantern.rod((-1.43,3.46,0),(.29,3.46,0),.049,1)
lantern.rod((0,2.59,0),(-.64,3.35,0),.063,0)
lantern.rod((0,3.67,0),(0,3.75,0),.17,1)
c=-1.05
lantern.rod((c,3.32,0),(c,2.96,0),.022,2)
# Ribbed silk body and brass rings.
for i in range(12):
    a=-pi/2+i*pi/12;b=-pi/2+(i+1)*pi/12
    for j in range(20):
        t=j*2*pi/20;tt=(j+1)*2*pi/20
        point=lambda lat,lon:(c+.37*cos(lat)*cos(lon),2.59+.41*sin(lat),.37*cos(lat)*sin(lon))
        lantern.mesh([point(a,t),point(a,tt),point(b,tt),point(b,t)],[(3,2,1,0)],4)
for h in [2.19,2.99]:
    lantern.rod((c,h-.035,0),(c,h+.035,0),.19,3,16)
for j in range(10):
    t=2*pi*j/10
    points=[(c+.374*cos(a)*cos(t),2.59+.413*sin(a),.374*cos(a)*sin(t))
            for a in [-1.35+k*2.7/10 for k in range(11)]]
    for a,b in zip(points,points[1:]):lantern.rod(a,b,.011,3,5)
for y in [2.245,2.935]:
    radius=.37*max(0,1-((y-2.59)/.41)**2)**.5+.006
    for j in range(24):
        pp=lambda i:(c+radius*cos(i*pi/12),y,radius*sin(i*pi/12))
        lantern.rod(pp(j),pp(j+1),.012,3,5)
lantern.rod((c,2.18,0),(c,2.07,0),.053,3)
for j in range(8):
    a=j*pi/4
    lantern.rod((c+.025*cos(a),2.1,.025*sin(a)),(c+.07*cos(a),1.78,.07*sin(a)),.012,4,5)
lantern.finish('Lantern')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'village-props.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'village-props.glb'),export_format='GLB',export_yup=True,export_vertex_color='ACTIVE')
print('PROPS_OK')

