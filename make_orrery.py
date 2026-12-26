"""Offline modelling for the northern shrine. Local Y up, converted to Blender Z up."""
import bpy, math, random
from mathutils import Vector
from pathlib import Path
from math import sin, cos, pi
root = Path(__file__).resolve().parent / 'assets'
random.seed(89)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
tau = 2*pi

def paint(name, color, rough=.7, metal=0, emission=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    p.inputs['Emission Color'].default_value=(*color,1)
    p.inputs['Emission Strength'].default_value=emission
    return m

materials=[
    paint('Slate',(.048,.084,.142)),paint('Blue granite',(.113,.177,.255)),
    paint('Rime',(.79,.88,.99)),paint('Bronze',(.58,.279,.075),.31,.64),
    paint('Gilt',(.96,.55,.165),.22,.59,.09),paint('Quartz',(.043,.635,.9),.22,.35,.83),
    paint('Obsidian',(.009,.022,.055),.26,.37)]
def point(p): return (p[0],-p[2],p[1])
def face(points,mat):
    i=len(v)
    v.extend(point(p) for p in points)
    faces.append(list(range(i,len(v))))
    mids.append(mat)

def finish(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(v,[],faces)
    for m in materials: mesh.materials.append(m)
    for p,i in zip(mesh.polygons,mids):p.material_index=i
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    v.clear()
    faces.clear()
    mids.clear()

v,faces,mids=[],[],[]
def lathe(profile,mat,n=8,phase=pi/8,scale=.79,off=(0,0,0),rough=0):
    ring=[]
    for j,(y,r) in enumerate(profile):
        top=[]
        for i in range(n):
            a=tau*i/n+phase
            f=r*(1+random.uniform(-rough,rough))
            top.append((off[0]+f*sin(a),off[1]+y+rough*random.uniform(-.7,.7),off[2]+f*scale*cos(a)))
        if ring:
            for i in range(n):
                b=(i+1)%n
                face([ring[i],ring[b],top[b],top[i]],mat)
        else:face(top,mat)
        ring=top
    face(ring[::-1],mat)

def wire(a,b,r,mat,sides=6):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()*r
    w=axis.cross(u)
    def pt(p,i):return p+u*cos(tau*i/sides)+w*sin(tau*i/sides)
    for i in range(sides):
        face([pt(a,i),pt(a,i+1),pt(b,i+1),pt(b,i)],mat)
    face([pt(b,i) for i in range(sides)],mat)
    face([pt(a,i) for i in reversed(range(sides))],mat)

lathe([(-.5,1.16),(.29,1.13),(.45,.92)],0,rough=.045)
lathe([(.37,.94),(.46,.99),(.58,.97),(.67,.81)],1)
lathe([(.58,.96),(.65,.94),(.66,.91)],3)
lathe([(.65,.82),(1.38,.77),(2.85,.675),(4.48,.625),(4.7,.58)],0,rough=.026)
for i in range(8):
    a=tau*i/8
    p=lambda y,r:(r*sin(a),y,r*.79*cos(a))
    wire(p(.66,.79),p(4.42,.626),.037,3)
    wire(p(1.19,.79),p(1.57,.77),.057,4)
    wire(p(3.66,.68),p(4.16,.646),.057,4)
for y,r in [(.8,.85),(.99,.844),(4.05,.71),(4.27,.73)]:
    lathe([(y,r-.04),(y+.035,r),(y+.103,r),(y+.12,r-.04)],3)
lathe([(4.39,.7),(4.55,.94),(4.9,.91),(5.05,.66)],1,rough=.021)
lathe([(4.89,.93),(5.08,.95),(5.24,.59),(5.3,.25)],2,rough=.061)
for sign in [-1,1]:
    for i in range(5):
        x=(i-2)*.31
        top=4.94+random.random()*.12
        h=random.uniform(.17,.69)
        lathe([(top-h,.006),(top-.14,.052),(top,.079)],2,5,0,1,(x,0,sign*(.62-.21*abs(x))))
    node=lambda x,y:(x,y,sign*(.616-.027*y))
    for fac in [1,.75]:
        corners=[node(0,2.65+fac*1.28),node(.44*fac,2.65),node(0,2.65-fac*1.28),node(-.44*fac,2.65)]
        for i in range(4):wire(corners[i-1],corners[i],.046 if fac==1 else .021,4 if fac==1 else 5)
    wire(node(0,2.32),node(0,2.98),.077,5)
    wire(node(-.21,2.65),node(.21,2.65),.035,5)
finish('Watchstone')

def band(r,w,thick,mat):
    n=96
    for i in range(n):
        p=lambda j,q,t:((r+q)*sin(tau*j/n),(r+q)*cos(tau*j/n),t)
        for j,(a,b) in enumerate([(w,thick),(w,-thick),(-w,-thick),(-w,thick)]):
            c,d=[(w,-thick),(-w,-thick),(-w,thick),(w,thick)][j]
            face([p(i,a,b),p(i,c,d),p(i+1,c,d),p(i+1,a,b)],mat)
band(.982,.032,.029,3)
band(1.019,.008,.037,4)
band(.945,.012,.03,5)
for i in range(48):
    a=i*tau/48
    p=lambda r:(sin(a)*r,cos(a)*r,0)
    wire(p(.945),p(.874 if i%4 else .81),.012 if i%4 else .024,4)
    if not i%6:wire(p(1.013),p(1.125),.034,5)
finish('Meridian')

lathe([(-.86,.003),(-.25,.41),(.29,.39),(.95,.003)],5,6,0,1)
for i in range(6):
    a=tau*i/6
    edge=lambda r,y:(sin(a)*r,y,cos(a)*r)
    wire(edge(.42,-.25),edge(.4,.29),.019,4)
    wire(edge(.42,-.25),edge(.004,-.86),.014,3)
    wire(edge(.4,.29),edge(.004,.95),.014,3)
finish('Keystone')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'orrery.blend'))
bpy.ops.export_scene.gltf(filepath=str(root/'orrery.glb'),export_format='GLB',export_yup=True)
