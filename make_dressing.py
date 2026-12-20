"""Author the winter village dressing library. Run with Blender -b -P make_dressing.py."""
from math import cos, sin, pi, copysign, tau
from pathlib import Path
from random import Random
import bpy
import numpy as np
from mathutils import Vector as V

out = Path(__file__).resolve().parent / 'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = Random(2210)
rand = rng.uniform
up = V((0,1,0))
snow, frost = 0xf7fbff, 0xc5d9ef
gold, iron = 0xe6a642, 0x504541
rope, dark = 0xc99757, 0x392428
woods = [0x985837, 0xae7044, 0xa16341, 0x7b4331, 0xb67b53]
def wood():
    return rng.choice(woods)

# A single packed atlas lets a complete item, including metalwork, snow and
# wood, use one draw. V 0-.5 is pine, .5-.94 end grain, .97 is untextured.
v,u = np.mgrid[:512,:512]/512
knot = np.hypot((u-.37)*3.5,(v-.24)*11)
warp = v+.02*np.sin(u*7+v*18)+.011*np.sin(u*24+v*40)+.028*np.exp(-knot*3)
grain = .79+.087*np.cos(warp*550)+.073*np.sin(warp*1694)+.12*np.cos(warp*93)
grain -= .48*np.exp(-4*knot)*(1+.3*np.cos(knot*90))
radius = np.hypot(u-.48,(v-.72)*2.28)
rings = .89+.095*np.sin(116*radius+2*np.sin(17*u))-.33*np.exp(-radius*12)
pixels = np.ones((512,512,4),dtype=np.float32)
pixels[:,:,:3] = np.where(v<.5,grain,np.where(v<.94,rings,1))[:,:,None].clip(.14,1)
tex = bpy.data.images.new('Larch | grain and sawn ends',width=512,height=512)
tex.pixels.foreach_set(pixels.ravel())
tex.pack()

def material(name,rough=.8,metal=0,atlas=False,emission=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    p = tree.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emission:
        p.inputs['Emission Color'].default_value = (*emission,1)
        p.inputs['Emission Strength'].default_value = .72
    if atlas:
        im = tree.nodes.new('ShaderNodeTexImage')
        im.image = tex
        tree.links.new(im.outputs['Color'],p.inputs['Base Color'])
    else:
        vc = tree.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Col'
        tree.links.new(vc.outputs['Color'],p.inputs['Base Color'])
    return m

larch = material('Larch | ironwork and frost',atlas=True)
field = material('Field | seed heads and berries')
powder = material('Windblown powder',.96)
jewel = material('Ice | glacial facets',.15,.09,emission=(.008,.49,.46))
brass = material('Ice | gilt filigree',.28,.55,emission=(.83,.42,.065))

def color(c,shade):
    def lin(x):
        v = x/255
        return (v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4)*shade
    return tuple(min(1,lin((c>>s)&255)) for s in (16,8,0))+(1,)

# Author in the game's Y-up metre coordinates. Rotate to Blender Z-up once.
class Model:
    def __init__(self,*mats):
        self.v=[]; self.c=[]; self.uv=[]; self.faces=[]; self.mats=mats
        self.slot=0

    def point(self,p,c,shade=1,uv=(.5,.97)):
        self.v.append((p[0],-p[2],p[1]))
        self.c.append(color(c,shade))
        self.uv.append(uv)
        return len(self.v)-1

    def face(self,ids,smooth=False):
        self.faces.append((ids,self.slot,smooth))

    def patch(self,pts,c,uv=None):
        coords = uv or [(.5,.97)]*len(pts)
        self.face([self.point(v,c,1,co) for v,co in zip(pts,coords)])

    def link(self,a,b,smooth=False,closed=True):
        for i in range(len(a) if closed else len(a)-1):
            j = (i+1)%len(a)
            self.face((a[i],a[j],b[j],b[i]),smooth)

    def rod(self,start,end,r,c,n=8,taper=None,grain=False,caps=False):
        a,b=V(start),V(end)
        axis=(b-a).normalized()
        u = axis.cross(up if abs(axis.y)<.98 else V((1,0,0))).normalized()
        v = axis.cross(u)
        dirs = [u*cos(tau*j/n)+v*sin(tau*j/n) for j in range(n)]
        tip = taper if taper is not None else r
        if grain:
            offset = rand(.01,.28)
            for i,d in enumerate(dirs):
                f=dirs[(i+1)%n]
                low = offset+.18*i/n
                high = low+.18/n
                self.patch([a+d*r,a+f*r,b+f*tip,b+d*tip],c,
                           [(0,low),(0,high),(1,high),(1,low)])
        else:
            base=[self.point(a+d*r,c,.78) for d in dirs]
            top=[self.point(b+d*tip,c) for d in dirs]
            self.link(base,top,True)
        if caps:
            for p,rad,side in [(a,r,-1),(b,tip,1)]:
                ring = [p+d*rad for d in dirs[::side]]
                self.patch(ring,c)
                if grain:
                    uv=[(.5+.47*cos(i*tau/n),.72+.203*sin(i*tau/n)) for i in range(n)]
                    self.patch([p+d*rad*.86+axis*.002*side for d in dirs[::side]],0xe0a369,uv)

    def plank(self,p,q,width,depth,c,bevel=.008):
        a,b=V(p),V(q)
        axis=(b-a).normalized()
        u=axis.cross(up if abs(axis.y)<.98 else V((1,0,0))).normalized()
        v=axis.cross(u)
        w,h=width/2,depth/2
        f=min(bevel,w*.48,h*.48)
        profile=[(-w+f,-h),(w-f,-h),(w,-h+f),(w,h-f),(w-f,h),(-w+f,h),(-w,h-f),(-w,-h+f)]
        offsets=[u*x+v*y for x,y in profile]
        for i,d in enumerate(offsets):
            e=offsets[(i+1)%len(offsets)]
            y=rand(.02,.31)
            z=y+(e-d).length*.55
            self.patch([a+d,a+e,b+e,b+d],c,[(0,y),(0,z),(1,z),(1,y)])
        self.patch([a+d for d in reversed(offsets)],c)
        self.patch([b+d for d in offsets],c)

    def mound(self,p,r,c=snow,n=10,levels=5,power=.82,wobble=.07):
        x,y,z=p; w,h,d=r
        phi=rand(0,tau)
        curve=lambda q:copysign(abs(q)**power,q)
        last=None
        for k in range(levels+1):
            lat=pi*(k/levels-.5)
            ring=[]
            for j in range(n if 0<k<levels else 1):
                a=tau*j/n
                wave=wobble*(cos(3*a+phi)+.41*cos(5*a+phi*3))
                scale=curve(cos(lat))*(1+wave)
                point=(x+w*scale*curve(cos(a)),y+h*(curve(sin(lat))+wave*scale),z-d*scale*curve(sin(a)))
                ring.append(self.point(point,c,.69+.31*k/levels))
            if k==1:
                for j in range(n): self.face((last[0],ring[(j+1)%n],ring[j]),True)
            elif k==levels:
                for j in range(n): self.face((last[j],last[(j+1)%n],ring[0]),True)
            elif k>1:
                self.link(last,ring,True)
            last=ring

    def finish(self,name):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.v,[],[f for f,_,_ in self.faces])
        for mat in self.mats: mesh.materials.append(mat)
        for poly,(_,slot,smooth) in zip(mesh.polygons,self.faces):
            poly.material_index=slot
            poly.use_smooth=smooth
        col=mesh.color_attributes.new(name='Col',type='FLOAT_COLOR',domain='POINT')
        for item,c in zip(col.data,self.c): item.color=c
        if larch in self.mats:
            uv=mesh.uv_layers.new(name='UVMap')
            for loop in mesh.loops: uv.data[loop.index].uv=self.uv[loop.vertex_index]
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        print(name,len(mesh.loop_triangles),'tris')

# Posts remain vertical on hillsides. Crossbars and braces slope independently.
m=Model(larch)
m.rod((0,-.36,0),(0,1.24,0),.128,0x8e5034,11,.105,True,True)
for h in [.425,.945]:
    m.rod((0,h-.073,0),(0,h+.066,0),.13,dark,12)
    for i in range(3):
        y=h-.055+i*.037
        m.rod((0,y,0),(0,y+.03,0),.137,rope if i!=1 else 0xaa7043,12)
    for s in [-1,1]:
        m.mound((0,h,s*.134),(.036,.035,.018),iron,6,3)
m.mound((-.014,1.254,0),(.194,.119,.188),n=12,levels=6)
m.finish('FencePost')

m=Model(larch)
for h,r in [(.42,.076),(.94,.091)]:
    m.rod((-1.23,h,0),(1.23,h,0),r,0xa06341,10,r*.88,True)
    last=None
    for i in range(14):
        x=(i/13-.5)*2.35
        a=r*rand(.86,1.26)
        b=rand(.044,.095) if h>.5 else rand(.024,.053)
        ring=[]
        for j in range(8):
            t=j*tau/8
            ring.append(m.point((x,h+.84*r+b*cos(t),a*sin(t)),snow,.88+.12*cos(t)))
        if last: m.link(last,ring,True)
        last=ring
    for x in [-1.169,1.169]:
        m.mound((x,h+r,0),(.049,.05,.086),n=7,levels=4)
m.finish('FenceRail')
m=Model(larch)
m.plank((-1.17,.38,.089),(1.17,.98,.089),.069,.114,0x9a5938)
for s in [-1,1]:
    m.rod((s*1.09,.68+s*.28,.12),(s*1.09,.68+s*.28,.138),.022,iron,7,caps=True)
m.finish('FenceBrace')

# An asymmetric curled bank with low, scalloped tongues on the lee side.
m=Model(powder)
m.mound((.01,-.07,0),(1.15,.42,.73),n=18,levels=8,power=.86,wobble=.112)
m.mound((-.66,-.073,.23),(.74,.30,.52),n=12,levels=6,power=.88)
m.mound((.44,-.05,.48),(.59,.21,.388),n=10,levels=5)
m.finish('Drift')

# Bent rye stems and tapered, folded leaves. Separate ear segments catch the sun.
m=Model(field)
for i in range(21):
    a=i*2.4
    outwards=V((cos(a),0,sin(a)))
    side=outwards.cross(up)
    p=outwards*rand(.016,.21)-up*.085
    h=rand(.19,.48)
    bend=outwards*rand(.046,.22)
    col=rng.choice([0xad632e,0xc7823b,0xe3a657,0xd99642,0x916037])
    q=p+up*h*.72+bend*.23
    end=p+up*h+bend
    if i%3:
        w=side*rand(.009,.023)
        m.patch([p-w,p+w,q+w*.61,q-w*.61],col)
        m.patch([q-w*.61,q+w*.61,end],0xe8b46b)
    else:
        end+=up*.15
        m.rod(p,q,.007,col,3,.005)
        m.rod(q,end,.005,col,3,.0035)
        stem=(end-q).normalized()
        for k in range(5):
            root=end-stem*(.105-k*.021)
            tip=root+stem*.056+side*.022*(-1)**k
            m.rod(root,tip,.013,0xe2a44c if k<3 else 0xffce80,4,.002)
m.finish('Reeds')

m=Model(field)
for j in range(8):
    a=j*2.4
    direction=V((cos(a),0,sin(a)))
    side=direction.cross(up)
    r=rand(.17,.51)
    h=rand(.53,.99)
    root=direction*rand(.01,.15)-up*.11
    joint=root+direction*(r*.36)+up*(h*.59)
    tip=joint+direction*(r*.64)+up*(h*.41)+side*rand(-.12,.12)
    m.rod(root,joint,.019,0x65382c,5,.012)
    m.rod(joint,tip,.012,0x8f4429,4,.004)
    for k in range(4):
        src=joint.lerp(tip,.22*k)
        end=src+side*((-1)**k)*rand(.058,.18)+up*rand(.06,.2)
        m.rod(src,end,.006,0x9c5235,4,.002)
        if k==2 or (j%2==0 and k==3):
            for i in range(5):
                f=i*tau/5
                berry=end+V((cos(f)*.036,rand(-.03,.015),sin(f)*.036))
                m.mound(berry,(.026,.028,.026),rng.choice([0xe32b19,0xc71a11,0xff5532]),5,3,power=1)
            m.mound(end+up*.034,(.052,.023,.044),n=6,levels=3)
        elif k==0:
            m.rod(src.lerp(end,.5),end+direction*.087,.004,0x945535,3,.001)
m.finish('Rowan')

# Slightly tapered coopered oak, with gaps between staves and forged hoop rivets.
m=Model(larch)
profile=[(-.13,.311),(.09,.335),(.42,.367),(.75,.348),(.996,.301)]
m.rod((0,-.14,0),(0,.959,0),.289,dark,22,caps=True)
for j in range(18):
    a=j*tau/18
    b=(j+.963)*tau/18
    col=wood()
    def edge(t,h,r):
        return (r*cos(t),h,-r*sin(t))
    uv0=rand(.008,.375)
    for (h,r),(k,s) in zip(profile,profile[1:]):
        m.patch([edge(a,h,r),edge(b,h,r),edge(b,k,s),edge(a,k,s)],col,
                [(h+.13,uv0),(h+.13,uv0+.06),(k+.13,uv0+.06),(k+.13,uv0)])
    m.patch([edge(a,.996,.301),edge(b,.996,.301),edge(b,.996,.275),edge(a,.996,.275)],0xc78451)
for h,r in [(.095,.349),(.337,.379),(.715,.364),(.907,.334)]:
    m.rod((0,h-.042,0),(0,h+.042,0),r,iron,24)
    for s in [-1,1]:
        y=h+.038*s
        m.rod((0,y-.006,0),(0,y+.006,0),r+.003,0x907663,24)
    for j in range(8):
        d=V((cos(j*pi/4),0,sin(j*pi/4)))
        m.rod(d*(r-.007)+up*h,d*(r+.012)+up*h,.017,0xba8d58,7,caps=True)
m.mound((-.02,.995,.006),(.345,.10,.328),n=16,levels=6,power=.68)
m.mound((.181,.98,.239),(.111,.08,.116))
m.mound((.03,-.038,-.05),(.455,.14,.456),n=13,levels=5,wobble=.13)
m.mound((-.276,.006,.105),(.225,.132,.293),n=10,levels=5)
m.finish('Cask')

m=Model(larch)
for s in [-1,1]:
    m.plank((-.98,.052,s*.26),(.98,.052,s*.26),.128,.142,0x854430)
    m.plank((s*.921,-.2,.32),(s*1.01,1.02,.32),.092,.117,0x854430)
    m.mound((s*1.01,1.016,.32),(.097,.043,.096),n=8,levels=4)
for j in range(5):
    count=7 if j%2==0 else 6
    for i in range(count):
        x=(i-(count-1)/2)*.253+rand(-.016,.016)
        y=.195+.211*j+rand(-.011,.011)
        r=rand(.105,.134)
        z=rand(.41,.51)
        m.rod((x,y,-rand(.39,.495)),(x,y,z),r,wood(),10,r*.96,True,True)
        if j==4:
            m.mound((x,y+.11,.055),(.169,rand(.097,.154),z+.03),n=10,levels=5,power=.63)
m.mound((-.37,1.262,.045),(.61,.15,.47),n=13,levels=5)
m.mound((.47,1.237,.051),(.42,.115,.49))
m.mound((-.576,-.044,.398),(.454,.217,.3),n=12,levels=5)
m.mound((.53,-.061,.389),(.547,.156,.199),n=12,levels=5)
m.finish('LogStack')

# A small freighting sledge with curved runners, painted carved panels,
# rolled woollen blankets, cross lashings and a slack leather tow loop.
m=Model(larch)
for s in [-1,1]:
    z=.381*s
    points=[(-1.024,.082),(-.921,.027),(.84,.027),(1.09,.094),(1.251,.267),(1.287,.46),(1.195,.602),(1.042,.647),(.985,.586)]
    for (x,y),(xx,yy) in zip(points,points[1:]):
        m.plank((x,y,z),(xx,yy,z),.084,.094,0xa24f2c)
        m.rod((x,y-.038,z),(xx,yy-.038,z),.022,iron,6)
        m.rod((x,y,z+s*.042),(xx,yy,z+s*.042),.012,gold,5)
    for x in [-.78,.0,.78]:
        m.plank((x,.008,z),(x-.055,.315,z),.083,.099,0x713d2b)
        m.rod((x-.015,.10,z),(x-.01,.144,z),.065,0xc27e32)
    for x in [-.89,.78]:
        m.plank((x,.262,z),(x-.14,.935,z),.073,.076,0x9f5431)
        m.mound((x-.14,.923,z),(.056,.053,.054),gold,8,4)
    for y in [.486,.768]:
        m.plank((-.984,y,z*1.14),(.862,y,z*1.14),.055,.133,0xc72c1c)
        for b in [-1,1]:
            m.rod((-.976,y+b*.047,z*1.219),(.858,y+b*.047,z*1.219),.009,gold,5)
        for j in range(9):
            x=j*.192-.835
            f=z*1.222
            diamond=[(x-.052,y,f),(x,y-.036,f),(x+.052,y,f),(x,y+.036,f)]
            m.patch(diamond[::s],0xffce6b if j%2==0 else 0x71c2c4)
    m.mound((-.467,.84,z*1.146),(.53,.056,.061),power=.61)
for i in range(7):
    z=(i-3)*.127
    m.plank((-.971,.335,z),(.88,.335,z),.122,.079,wood())
for x in [-.83,0,.79]:
    m.plank((x,.279,-.485),(x,.279,.485),.115,.086,0x764026)
m.rod((-1.11,1.113,-.455),(-1.11,1.113,.455),.046,0x8a442d,10,grain=True,caps=True)
for s in [-1,1]:
    m.rod((-1.02,.893,s*.38),(-1.11,1.113,s*.38),.04,0xad6b33)
    m.rod((-1.11,1.113,s*.283),(-1.11,1.113,s*.378),.052,rope)
m.mound((-1.11,1.156,0),(.069,.046,.307),n=9,power=.57)
for i,(x,y,r,col) in enumerate([(-.585,.553,.204,0xb85633),(-.188,.565,.209,0x257876),(-.426,.886,.191,0xc23d25)]):
    m.rod((x,y,-.345),(x,y,.345),r,col,19,caps=True)
    for s in [-1,1]:
        for j in range(3):
            z=s*(.194+j*.042)
            m.rod((x,y,z-.012),(x,y,z+.012),r+.004,0xedc48a if j!=1 else dark,19)
        for j in range(4):
            a=s*(.346+.001*j)
            m.rod((x,y,a),(x,y,a+.001*s),r*(.88-.213*j),col if j%2 else 0xf1bc84,16,caps=True)
for s in [-1,1]:
    for x in [.208,.487]:
        for y in [.51,.745]:
            z=.302 if x>.33 else .27
            m.rod((x,y,-z),(x,y,z),.129,wood(),9,.118,True,True)
    for x in [-.71,-.68]:
        m.rod((x,.286,s*.451),(x+.14,1.03,s*.174),.018,rope,5)
        m.rod((x+.14,1.03,s*.174),(x+.14,1.049,0),.018,rope,5)
    m.rod((1.193,.59,s*.37),(1.446,.217,s*.227),.021,0x593520,6)
    m.rod((1.446,.217,s*.227),(1.572,.016,0),.021,0x593520,6)
m.mound((.413,.884,0),(.361,.112,.337),power=.73)
m.mound((-.233,1.024,.043),(.142,.071,.284))
for s in [-1,1]:
    m.mound((-.794,.001,s*.383),(.332,.145,.215),n=12,levels=5)
    m.mound((.694,.001,s*.378),(.305,.127,.193),n=12,levels=5)
m.finish('Sledge')

# Double-terminated ice with alternating pavilion facets. The openwork
# meridian and tilted equator are continuous, gilded tubes with inset stars.
m=Model(jewel,brass)
rows=[]
for j,(h,r) in enumerate([(-.547,0),(-.13,.24),(.003,.267),(.139,.223),(.505,0)]):
    rows.append([V((cos(a)*r,h,-sin(a)*r)) for a in [tau*i/8+.17*(j%2) for i in range(8)]])
ice=[0x0baebc,0x1ffee5,0x4cf3ef,0x1ed7cc,0x15b7d7,0x94fff4,0x05bbba,0xc1ffff]
for j,(bottom,top) in enumerate(zip(rows,rows[1:])):
    for i in range(8):
        b=(i+1)%8
        if j>0: m.patch([bottom[i],bottom[b],top[b]],ice[(i+j*3)%8])
        if j<3: m.patch([bottom[i],top[b],top[i]],ice[(i+2*j+1)%8])
m.slot=1
for tilt,radius,thickness in [(.94,.475,.016),(.94,.423,.009),(-.44,.386,.009)]:
    def orbit(t,r):
        return V((r*cos(t),r*sin(t)*cos(tilt),r*sin(t)*sin(tilt)))
    normal=V((0,-sin(tilt),cos(tilt)))
    rings=[]
    for i in range(36):
        a=i*tau/36
        rings.append([m.point(orbit(a,radius+thickness*cos(b))+normal*thickness*sin(b),gold)
                      for b in [tau*j/6 for j in range(6)]])
        if i%6==0 and radius>.47:
            m.rod(orbit(a,.42),orbit(a,.474),.018,0xffe7ad,6)
            m.mound(orbit(a,.478),(.033,.033,.033),0xffec9b,n=6,levels=4)
        if i%6==3 and radius>.47:
            for s in [-1,1]:
                m.rod(orbit(a+s*.142,.435),orbit(a,.54),.011,0xffd078,5)
    for i in range(36):
        m.link(rings[(i+1)%36],rings[i],True)
for s in [-1,1]:
    m.rod((0,s*.42,0),(0,s*.552,0),.089,gold,8,.016,caps=True)
    m.rod((0,s*.407,0),(0,s*.429,0),.094,0xffe88d,8)
m.finish('FrostHeart')

bpy.context.preferences.filepaths.save_version=0
bpy.ops.export_scene.gltf(filepath=str(out/'dressing.glb'),export_format='GLB',
                          export_yup=True,export_vertex_color='ACTIVE')

# Lay out the source library for inspection after exporting origin-centred assets.
# Three.js multiplies COLOR_0 and the grain atlas automatically.
nodes=larch.node_tree.nodes
links=larch.node_tree.links
vc=nodes.new('ShaderNodeVertexColor')
vc.layer_name='Col'
mix=nodes.new('ShaderNodeMixRGB')
mix.blend_type='MULTIPLY'
mix.inputs[0].default_value=1
links.new(vc.outputs['Color'],mix.inputs[1])
links.new(next(n for n in nodes if n.type=='TEX_IMAGE').outputs['Color'],mix.inputs[2])
links.new(mix.outputs['Color'],nodes.get('Principled BSDF').inputs['Base Color'])
for name,x,y in [('Sledge',-2.4,-1.7),('Cask',0,-1.7),('LogStack',2.1,-1.7),
                 ('FencePost',-3.6,1),('FenceRail',-1.95,1),('FenceBrace',.99,1),
                 ('FrostHeart',3.35,1),('Rowan',-2.31,3),('Reeds',-.82,3),('Drift',1.65,3)]:
    bpy.data.objects[name].location=(x,y,.7 if name=='FrostHeart' else 0)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'dressing.blend'))
