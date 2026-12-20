"""Generate a reusable snow cabin and packed PBR textures in Blender."""
import bpy, math, random, os
import numpy as np
from mathutils import Vector
from math import sin, cos, pi
from pathlib import Path

random.seed(42)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
out=Path(__file__).resolve().parent / 'assets'
out.mkdir(exist_ok=True)
N=512
u,v=np.meshgrid(np.arange(N)/N,np.arange(N)/N)
# Periodic grain follows the length of each timber.
warp=v+.019*np.sin(2*pi*u*2)+.009*np.sin(2*pi*(u*5+v*2))
rings=np.sin(2*pi*(warp*42+.22*np.sin(2*pi*u*3)))
fine=np.sin(2*pi*(warp*113+.2*np.sin(2*pi*u*9)))
broad=np.sin(2*pi*(warp*7+.16*np.cos(2*pi*u)))
grain=np.clip(.48+.20*broad+.11*rings+.065*fine,0,1)
knots=np.zeros_like(u)
for x,y in [(0.19,.26),(.68,.73),(.89,.45)]:
    dx=(u-x+.5)%1-.5
    dy=(v-y+.5)%1-.5
    d=np.sqrt((dx*2.4)**2+(dy*8)**2)
    knots+=np.exp(-d*5)*(.45+.24*np.cos(d*94))
grain=np.clip(grain-knots,0,1)
def image(name,rgb,noncolor=False):
    im=bpy.data.images.new(name,width=N,height=N,alpha=True)
    if noncolor: im.colorspace_settings.name='Non-Color'
    rgba=np.ones((N,N,4),dtype=np.float32)
    rgba[:,:,:3]=rgb if rgb.ndim==3 else rgb[:,:,None]
    im.pixels.foreach_set(rgba.ravel())
    im.pack()
    return im
woodrgb=np.stack([.24+.40*grain,.115+.26*grain,.055+.15*grain],axis=2)
woodimg=image('Timber | growth rings',woodrgb)
dy,dx=np.gradient(grain)
normal=np.stack([-dx*3,-dy*3,np.ones_like(dx)],axis=2)
normal/=np.linalg.norm(normal,axis=2)[:,:,None]
normimg=image('Timber | grain normal',normal*.5+.5,True)
rough=image('Timber | roughness',np.clip(.68+.22*grain,0,1),True)
def material(name,col,roughness=.75,metal=0,emission=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*col,1)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*col,1)
    p.inputs['Roughness'].default_value=roughness
    p.inputs['Metallic'].default_value=metal
    if emission:
        p.inputs['Emission Color'].default_value=(*col,1)
        p.inputs['Emission Strength'].default_value=emission
    return m
wood=material('01 · Weathered pine',(.33,.15,.06))
nt=wood.node_tree
p=nt.nodes.get('Principled BSDF')
def tex(im):
    n=nt.nodes.new('ShaderNodeTexImage')
    n.image=im
    return n
nt.links.new(tex(woodimg).outputs['Color'],p.inputs['Base Color'])
n=nt.nodes.new('ShaderNodeNormalMap')
n.inputs['Strength'].default_value=.65
nt.links.new(tex(normimg).outputs['Color'],n.inputs['Color'])
nt.links.new(n.outputs['Normal'],p.inputs['Normal'])
nt.links.new(tex(rough).outputs['Color'],p.inputs['Roughness'])
trim=material('02 · Painted cedar',(.52,.48,.39))
cut=material('03 · Cut end grain',(.46,.245,.103))
radius=np.sqrt((u-.48)**2+(v-.52)**2)
endgrain=np.clip(.58+.17*np.sin(radius*130+2*np.sin(u*19))-.2*np.exp(-radius*20),0,1)
endimg=image('Timber | end grain',np.stack([.35+.35*endgrain,.16+.28*endgrain,.07+.16*endgrain],axis=2))
et=cut.node_tree
en=et.nodes.new('ShaderNodeTexImage');en.image=endimg
et.links.new(en.outputs['Color'],et.nodes.get('Principled BSDF').inputs['Base Color'])
snow=material('04 · Powder snow',(.82,.9,1),.94)
stone=material('05 · Chimney stone',(.23,.25,.28))
metal=material('06 · Iron fittings',(.085,.1,.12),.46,.65)
glass=material('07 · Amber windows',(1,.46,.13),.28,0,1.8)

# Each material is assembled into one mesh. UVs run along the timbers.
class Batch:
    def __init__(self,mat):
        self.mat=mat
        self.verts=[]; self.faces=[]; self.uv=[]
    def face(self,points,uv=None):
        i=len(self.verts)
        self.verts.extend(points)
        self.faces.append(tuple(range(i,i+len(points))))
        self.uv.extend(uv or [(0,0),(1,0),(1,1),(0,1)][:len(points)])
    def finish(self,smooth=False):
        if not self.faces:return
        mesh=bpy.data.meshes.new(self.mat.name)
        mesh.from_pydata(self.verts,[],self.faces)
        mesh.update()
        uv=mesh.uv_layers.new(name='UVMap')
        for loop,co in zip(uv.data,self.uv):loop.uv=co
        ob=bpy.data.objects.new(self.mat.name,mesh)
        bpy.context.collection.objects.link(ob)
        ob.data.materials.append(self.mat)
        if smooth:
            for f in mesh.polygons:f.use_smooth=True
        return ob
B={m.name[:2]:Batch(m) for m in [wood,trim,cut,snow,stone,metal,glass]}
def box(mat,center,size,rot=0):
    x,y,z=center; a,b,c=[s/2 for s in size]
    cr,sr=cos(rot),sin(rot)
    pts=[(x+cr*X-sr*Z,y+Y,z+sr*X+cr*Z) for X,Y,Z in
         [(-a,-b,-c),(a,-b,-c),(a,b,-c),(-a,b,-c),
          (-a,-b,c),(a,-b,c),(a,b,c),(-a,b,c)]]
    for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        B[mat].face([pts[i] for i in f])
def log(a,b,r,mat='01',ends=True,n=10):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    side=axis.cross(Vector((0,0,1)))
    if side.length<.01:side=axis.cross(Vector((0,1,0)))
    side.normalize()
    up=axis.cross(side).normalized()
    def pt(p,i):
        return tuple(p+r*(side*cos(2*pi*i/n)+up*sin(2*pi*i/n)))
    offset=random.random()
    for i in range(n):
        B[mat].face([pt(a,i),pt(b,i),pt(b,i+1),pt(a,i+1)],
                     [(offset,i/n),(offset+(b-a).length/3,i/n),(offset+(b-a).length/3,(i+1)/n),(offset,(i+1)/n)])
    if ends:
        for p in [a,b]:
            for i in range(n):
                B['03'].face([tuple(p),pt(p,i),pt(p,i+1)],
                         [(.5,.5),(.5+.48*cos(2*pi*i/n),.5+.48*sin(2*pi*i/n)),
                          (.5+.48*cos(2*pi*(i+1)/n),.5+.48*sin(2*pi*(i+1)/n))])

# Solid core and interlocked logs.
box('01',(0,0,1.35),(7.8,5.8,4.1))
for j in range(11):
    z=-.53+j*.37
    for s in [-1,1]:
        log((-4.28,s*3,z),(4.28,s*3,z),.222)
        log((s*4,-3.38,z+.17),(s*4,3.38,z+.17),.216)
slope=.64
ridge=5.85
for s in [-1,1]:
    for j in range(7):
        z=3.48+j*.34
        w=max(.15,(ridge-z)/slope)
        log((-w,s*3,z),(w,s*3,z),.194,ends=False)
# Roof rafters and eaves, with snow laid in a gently uneven layer.
for s in [-1,1]:
    for y in np.linspace(-3.65,3.65,12):
        log((0,y,ridge-.13),(s*4.86,y,ridge-4.86*slope-.13),.11,ends=False,n=8)
    log((s*4.82,-3.9,ridge-4.82*slope-.14),(s*4.82,3.9,ridge-4.82*slope-.14),.17)
    for j in range(16):
        x0=s*(j/16)*4.85; x1=s*((j+1)/16)*4.85
        for k in range(24):
            y0=-3.89+7.78*k/24; y1=-3.89+7.78*(k+1)/24
            def top(x,y):
                z=ridge-abs(x)*slope+.43+.061*sin(y*2.3+x*1.7)+.045*cos(x*3-y*2)
                return (x,y,z)
            B['04'].face([top(x0,y0),top(x1,y0),top(x1,y1),top(x0,y1)])
    for k in range(32):
        y0=-3.89+7.78*k/32; y1=-3.89+7.78*(k+1)/32
        a,b=top(s*4.85,y0),top(s*4.85,y1)
        B['04'].face([a,b,(b[0],b[1],b[2]-.34),(a[0],a[1],a[2]-.34)])
    for i in range(22):
        y=random.uniform(-3.8,3.8)
        x=s*4.85; z=ridge-4.85*slope+.19
        # tapered icicles
        h=random.uniform(.12,.53)
        for j in range(5):
            a=2*pi*j/5;b=2*pi*(j+1)/5
            B['04'].face([(x+.048*cos(a),y+.048*sin(a),z),
                          (x+.048*cos(b),y+.048*sin(b),z),(x,y,z-h)])
# Front and rear windows and carved frames.
for side in [-1,1]:
    y=side*3.23
    for x,z,w,h in [(-2.28,1.62,1.22,1.12),(2.28,1.62,1.22,1.12),(0,3.97,.85,.77)]:
        box('06',(x,y,z),(w+.24,.14,h+.24))
        box('07',(x,y+side*.09,z),(w,.05,h))
        for s in [-1,1]:
            box('02',(x+s*(w+.05)/2,y+side*.14,z),(.12,.17,h+.24))
            box('02',(x,y+side*.14,z+s*(h+.05)/2),(w+.25,.18,.12))
        box('01',(x,y+side*.16,z),(.056,.09,h))
        box('01',(x,y+side*.16,z+.13),(w,.09,.055))
        box('04',(x,y+side*.24,z-h/2-.015),(w+.37,.34,.11))
    # Gable fascia
    for s in [-1,1]:
        log((0,side*3.78,ridge-.03),(s*4.86,side*3.78,ridge-4.86*slope-.03),.135,'02',False)
# Door and small porch.
box('06',(0,-3.25,1.12),(1.62,.25,2.55))
for i in range(6):
    box('01',(-.62+i*.248,-3.41,1.15),(.235,.12,2.19))
box('06',(.43,-3.52,1.08),(.12,.11,.19))
for s in [-1,1]:
    log((s*1.08,-4.35,-.15),(s*1.08,-4.35,2.49),.105,'02')
    log((s*1.08,-4.35,1.94),(s*.62,-4.35,2.45),.068)
box('01',(0,-3.85,.02),(2.58,1.42,.28))
box('01',(0,-4.58,-.09),(2.03,.4,.2))
box('01',(0,-3.85,2.53),(2.76,1.67,.2))
box('04',(0,-3.85,2.69),(2.85,1.72,.22))
# Brick chimney with offset courses.
cx,cy=1.82,.84
box('05',(cx,cy,5.15),(.7,.7,2.1))
for j in range(8):
    z=4.5+j*.22
    for side in [-1,1]:
        for i in [-1,1]:
            box('05',(cx+i*.178,cy+side*.355,z),(.335,.095,.198))
box('06',(cx,cy,6.25),(.91,.91,.18))
box('04',(cx,cy,6.38),(.95,.95,.12))
# Side windows and stacked firewood.
for s in [-1,1]:
    for y in [-1.32,1.32]:
        box('06',(s*4.19,y,1.55),(.15,1.35,1.32))
        box('07',(s*4.28,y,1.55),(.05,1.12,1.08))
        for a in [-1,1]:
            box('02',(s*4.32,y+a*.62,1.55),(.14,.11,1.32))
            box('02',(s*4.32,y,1.55+a*.59),(.14,1.35,.11))
        box('01',(s*4.34,y,1.55),(.08,.055,1.13))
        box('04',(s*4.34,y,.95),(.32,1.44,.1))
for j in range(4):
    for i in range(5-j):
        x=2.12+(i+j*.5)*.23
        log((x,-3.34,.1+j*.2),(x,-4.02,.1+j*.2),.116)
for key,batch in B.items():
    ob=batch.finish()
    if key=='04' and ob:
        import bmesh
        bm=bmesh.new();bm.from_mesh(ob.data)
        bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0001)
        bm.to_mesh(ob.data);bm.free()
        for f in ob.data.polygons:f.use_smooth=True
        ob.data.update()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'cabin.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'cabin.glb'),export_format='GLB',export_yup=True)
print('CABIN_EXPORT_OK',out)



