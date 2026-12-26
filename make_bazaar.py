"""Winter market models. Run in Blender with --background --python make_bazaar.py."""
from math import sin, cos, pi, tau
from pathlib import Path
from random import Random
import bpy
import numpy as np
from mathutils import Vector as V

out = Path(__file__).resolve().parent / 'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = Random(8293)
snow, white, cream = 0xf3f8ff, 0xffffff, 0xffdfa0
char, iron, amber = 0x452629, 0x493737, 0xe89a40
red, teal = 0xb63228, 0x168689
wood = [0x9c532e, 0xc07743, 0xac5732, 0xa36140, 0x773923]

# A single packed grain tile. The upper strip is unpainted for non-wood vertices.
v,u = np.mgrid[:128,:512]
u,v = u/512,v/128
knots = np.sqrt(((u-.64)*2.7)**2 + ((v-.44)*4.7)**2)
grain = v+.012*np.sin(41*u+v*5)+.018*np.sin(11*u+23*v)+.093*np.exp(-2*knots)
striations = .77+.10*np.sin(90*grain)+.082*np.sin(251*grain)+.048*np.cos(79*u+133*grain)
striations -= .64*np.exp(-4*knots)*(.8+.22*np.sin(knots*71))
pixels = np.ones((128,512,4),dtype=np.float32)
pixels[:112,:,:3] = np.clip(striations[:112,:],.1,1)[:,:,None]
texture = bpy.data.images.new('Altai larch',width=512,height=128)
texture.pixels.foreach_set(pixels.ravel())
texture.pack()


def material(name,roughness=.84,metallic=0,glow=None,grain=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    p = tree.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value = roughness
    p.inputs['Metallic'].default_value = metallic
    if glow:
        p.inputs['Emission Color'].default_value = (*glow,1)
        p.inputs['Emission Strength'].default_value = 2
    if grain:
        node = tree.nodes.new('ShaderNodeTexImage')
        node.image = texture
    else:
        node = tree.nodes.new('ShaderNodeVertexColor')
        node.layer_name = 'Pigment'
    tree.links.new(node.outputs['Color'],p.inputs['Base Color'])
    return mat


timber = material('Larch and painted metal',grain=True)
wool = material('Woven felt',.91)
goods = material('Winter provisions',.71)
brass = material('Hammered copper',.29,.48)
flame = material('Fire glass',.4,0,(.64,.125,.006))
up = V((0,1,0))


def colour(c,ao):
    def linear(n):
        a = n/255
        return min(1,ao*(a/12.92 if a<=.04045 else ((a+.055)/1.055)**2.4))
    return tuple(linear((c>>s)&255) for s in (16,8,0))+(1,)


class Piece:
    """Centre an asset at its foot; author in metres with +Z toward the customer."""
    def __init__(self,*materials):
        self.materials = materials
        self.v, self.faces, self.col, self.uv = [], [], [], []
        self.slot = 0

    def point(self,p,c,ao=1,uv=(.5,.956)):
        self.v.append((p[0],-p[2],p[1]))
        self.col.append(colour(c,ao))
        self.uv.append(uv)
        return len(self.v)-1

    def face(self,indices,smooth=False):
        self.faces.append((indices,self.slot,smooth))

    def patch(self,points,c,uv=None):
        coords = uv or [(.5,.956)]*len(points)
        self.face([self.point(p,c,1,tex) for p,tex in zip(points,coords)])

    def join(self,a,b,smooth=True):
        for i in range(len(a)):
            j = (i+1)%len(a)
            self.face((a[i],a[j],b[j],b[i]),smooth)

    def rod(self,a,b,r,c,n=7,top=None):
        a,b = V(a),V(b)
        axis = (b-a).normalized()
        u = axis.cross(up if abs(axis.y)<.99 else V((1,0,0))).normalized()
        v = axis.cross(u)
        offsets = [u*cos(tau*i/n)+v*sin(tau*i/n) for i in range(n)]
        x = [self.point(a+d*r,c,.8) for d in offsets]
        y = [self.point(b+d*(r if top is None else top),c) for d in offsets]
        self.join(x,y)
        self.face(x[::-1])
        self.face(y)

    def plank(self,a,b,width,height,c,bevel=.012):
        a,b = V(a), V(b)
        axis = (b-a).normalized()
        u = axis.cross(up if abs(axis.y)<.99 else V((1,0,0))).normalized()
        v = axis.cross(u)
        w,h = width/2,height/2
        f = min(w*.44,h*.44,bevel)
        corners = [(-w,-h),(w,-h),(w,h),(-w,h)]
        if f:
            corners = [(-w+f,-h),(w-f,-h),(w,-h+f),(w,h-f),(w-f,h),(-w+f,h),(-w,h-f),(-w,-h+f)]
        offsets = [u*x+v*y for x,y in corners]
        for i,d in enumerate(offsets):
            e = offsets[(i+1)%len(offsets)]
            y = rng.uniform(.03,.46)
            z = y+min(.36,(e-d).length*.95)
            uv = [(0,y),(0,z),(1,z),(1,y)] if c!=snow else None
            self.patch([a+d,a+e,b+e,b+d],c,uv)
        self.patch([a+d for d in offsets[::-1]],c)
        self.patch([b+d for d in offsets],c)

    def turn(self,x,y,z,profile,c,n=12,rx=1,rz=1,facets=False):
        prev = None
        for k,(h,r) in enumerate(profile):
            shade = .65 + .35*min(1,k/2)
            ring = [self.point((x+rx*r*sin(a),y+h,z+rz*r*cos(a)),c,shade)
                    for a in [tau*i/n for i in range(n)]]
            if prev is None:
                self.face(ring[::-1])
            else:
                self.join(prev,ring,not facets)
            prev = ring
        self.face(ring)

    def ball(self,x,y,z,w,h,d,c,n=8):
        self.turn(x,y,z,[(-h,.33),(-.6*h,.83),(.02*h,1),(.7*h,.76),(h,.24)],c,n,w,d)

    def release(self,name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.v,[],[f[0] for f in self.faces])
        for mat in self.materials:
            mesh.materials.append(mat)
        for p,(_,slot,smooth) in zip(mesh.polygons,self.faces):
            p.material_index = slot
            p.use_smooth = smooth
        colors = mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
        for d,c in zip(colors.data,self.col):
            d.color = c
        if timber in self.materials:
            tex = mesh.uv_layers.new(name='UVMap')
            for loop in mesh.loops:
                tex.data[loop.index].uv = self.uv[loop.vertex_index]
        mesh.update()
        obj = bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        print(name,len(mesh.loop_triangles),'triangles')


def medallion(m,x,y,z,r,c=cream):
    # Rhombuses and forked horns picked out in contrasting wool.
    def patch(coords,hue,d=0):
        m.patch([(x+u*r,y+v*r,z+d) for u,v in coords],hue)
    patch([(-1,0),(0,-1),(1,0),(0,1)],c)
    patch([(-.58,0),(0,-.58),(.58,0),(0,.58)],teal,.003)
    patch([(-.25,0),(0,-.25),(.25,0),(0,.25)],cream,.006)
    for s in (-1,1):
        points = [(s*.32,.84),(s*.52,.59),(s*1.14,.58),(s*1.14,.85)]
        patch(points[::s],c)
        patch([(u,-v) for u,v in points][::-s],c)


def lamp(m,x,y,z,k=1):
    m.rod((x,y+.26*k,z),(x,y+.37*k,z),.013*k,char)
    m.slot = 1
    m.turn(x,y,z,[(-.20*k,.107*k),(-.12*k,.169*k),(.10*k,.169*k),(.20*k,.099*k)],0xf59c33,8,facets=True)
    m.slot = 0
    for s in (-1,1):
        m.rod((x,y+s*.192*k,z),(x,y+s*.251*k,z),.131*k,amber,8,.092*k)
    for i in range(8):
        a = tau*i/8
        xz = lambda r,h: (x+r*k*sin(a),y+h*k,z+r*k*cos(a))
        for a1,b1 in zip([(.108,-.2),(.172,-.12),(.172,.1)],[(.172,-.12),(.172,.1),(.104,.2)]):
            m.rod(xz(*a1),xz(*b1),.009*k,char,4)
    m.rod((x,y-.26*k,z),(x,y-.43*k,z),.023*k,red,7,.056*k)


# One standard larch chassis with a slatted counter, shelf, a painted apron
# and individually rolled edges on the snowy canopy.
m = Piece(timber,flame)
for s in (-1,1):
    for t in (-1,1):
        x,z = 1.68*s,.97*t
        m.plank((x,-.44,z),(x,2.59,z),.145,.145,wood[0])
        for h in (.15,1.97,2.07):
            m.rod((x,h,z),(x,h+.047,z),.111,amber if h>1 else iron,8)
        m.plank((x,1.87,z),(.98*s,2.52,z),.091,.12,wood[3])
    m.plank((1.68*s,2.48,-1.35),(1.68*s,2.48,1.35),.14,.16,wood[2])
    m.plank((1.68*s,2.48,-1.24),(1.68*s,3.17,0),.13,.13,wood[0])
    m.plank((1.68*s,3.17,0),(1.68*s,2.48,1.24),.13,.13,wood[0])
    m.plank((-1.94,2.48,s*1.1),(1.94,2.48,s*1.1),.13,.15,wood[2])
    for j in range(4):
        z0 = j*.33*s
        m.plank((-1.95,3.13-.54*abs(z0),z0),(1.95,3.13-.54*abs(z0),z0),.124,.105,wood[0])
    for i in range(7):
        m.ball(-1.74+i*.58,2.608+rng.uniform(-.04,.03),s*1.26,.36,.10,.134,snow)
    m.ball(1.69*s,-.04,1.09,.47,.22,.31,snow)
    m.ball(1.61*s,.02,-1.04,.34,.19,.56,snow)
    lamp(m,1.36*s,2.04,1.18,.92)
for j in range(7):
    h = .01+j*.168
    m.plank((-1.69,h,.999),(1.69,h,.999),.078,.163,wood[(j+1)%4])
for j in range(6):
    h = .10+j*.193
    m.plank((-1.69,h,-.97),(1.69,h,-.97),.064,.19,wood[(j+2)%4],0)
for z in (.48,.78,1.08):
    m.plank((-1.85,1.025,z),(1.85,1.025,z),.297,.095,wood[1])
m.plank((-1.77,1.465,-.859),(1.77,1.465,-.859),.36,.092,wood[2])
for i in range(11):
    x = (i-5)*.298
    medallion(m,x,.783,1.047,.119)
for h in (.608,.943):
    m.plank((-1.69,h,1.042),(1.69,h,1.042),.04,.05,wood[1],0)
for s in (-1,1):
    for i in range(2):
        m.plank((1.55*s,.185+i*.23,1.05),(1.03*s,.41+i*.23,1.05),.038,.083,wood[4],0)
for j in range(5):
    t = j/4
    m.ball(-1.44+t*2.89,-.04,1.068,.53,.093+.076*cos(t*8),.201,snow)
m.release('Counter')

# Geometric pleats, a scalloped valance and a rolled snow cornice. Felt
# and embroidered details are separate so each stall can carry its own dye.
m = Piece(wool)
trim = Piece(goods)
for s in (-1,1):
    def fold(i):
        return .029*cos(i*.5*pi)+.021*cos(i*.25*pi)
    def roof(i,v):
        return [-1.98+i*3.96/44,3.27-.74*v+fold(i)*(.2+.8*v),1.41*s*v]
    for i in range(44):
        a,b = roof(i,1),roof(i+1,1)
        bottom = lambda j,p: (p[0],p[1]-.231-.082*sin(j*pi/4)**2,p[2]+s*fold(j))
        c,d = bottom(i+1,b),bottom(i,a)
        m.patch([roof(i,0),roof(i+1,0),b,a][::-s],white)
        m.patch([a,b,c,d][::-s],white)
        trim.rod(d,c,.015,cream,4)
        if s==1 and i%4==2:
            trim.rod(d,(d[0],d[1]-.117,d[2]),.013,amber,5,.035)
            medallion(trim,a[0],a[1]-.133,a[2]+.05,.093)
    # Cushion the ridgeline with a crown of wind-packed snow, pulled
    # back enough to expose a broad strip of dyed canvas along the edge.
    for i in range(22):
        def cap(j,k):
            t = (.76+.075*sin(j*1.615+s)+.041*cos(j*.49+s))*k
            p = roof(j*2,t)
            return [p[0],3.382-.74*t+.017*sin(j*1.7)-.048*k,p[2]]
        trim.patch([cap(i,0),cap(i+1,0),cap(i+1,1),cap(i,1)][::-s],snow)
        u,v = cap(i,1),cap(i+1,1)
        trim.patch([u,v,(v[0],v[1]-.096,v[2]),(u[0],u[1]-.096,u[2])][::-s],snow)
    for j in (0,22):
        a,b = cap(j,0),cap(j,1)
        trim.patch([a,b,(b[0],b[1]-.11,b[2]),(a[0],a[1]-.14,a[2])][::s if j else -s],snow)
    for i in range(3):
        # A pleated panel behind the wares, with a fringe on the inside edge.
        x = s*(1.6-i*.229)
        end = x-s*.229
        z1,z2 = -1.043+.052*cos(i*pi),-1.043-.052*cos(i*pi)
        m.patch([(x,2.45,z1),(x,.86,z1),(end,.86,z2),(end,2.45,z2)][::s],white)
        for h in (1.908,2.18):
            trim.rod((x,h,z1+.006),(end,h,z2+.006),.015,cream,4)
        medallion(trim,(x+end)*.5,2.04,-.98,.093)
m.release('Felt')
trim.release('Embroidery')


def sack(m,x,z,h,c):
    m.turn(x,1.077,z,[(0,.122),(.09,.157),(h*.68,.143),(h*.81,.062),
                       (h*.9,.051),(h,.116)],c,8,.9,1,True)
    m.rod((x,1.077+h*.81,z),(x,1.077+h*.88,z),.073,char,9)


def jars(m):
    for i in range(7):
        x = (i-3)*.39
        col = rng.choice([teal,red,cream,0xd88934])
        m.turn(x,1.521,-.83,[(0,.065),(.041,.094),(.177,.117),(.278,.08),(.299,.112)],col,9)
        m.rod((x,1.692,-.83),(x,1.714,-.83),.121,cream,9)
        m.rod((x,1.817,-.83),(x,1.857,-.83),.116,wood[3],9,.045)


# Handled samovar on its brazier, ceramic bowls and tied tea sacks.
m = Piece(goods,brass)
jars(m)
for i,x in enumerate((-1.376,-1.01,-.644)):
    sack(m,x,.68,.42+.081*(i%2),[cream,red,0xe3ab6c][i])
for i in range(5):
    x,z = .405+.255*(i%3),.96-.343*(i//3)
    m.turn(x,1.073,z,[(0,.056),(.046,.071),(.124,.116),(.128,.1),(.088,.079)],teal,10)
    m.rod((x,1.182,z),(x,1.191,z),.112,cream,10)
    m.rod((x,1.188,z),(x,1.195,z),.09,0x894822,10)
m.slot = 1
x,z = -.093,.76
m.turn(x,1.077,z,[(0,.273),(.052,.29),(.12,.217),(.17,.215),(.21,.299),
    (.305,.311),(.468,.255),(.55,.18),(.58,.156),(.609,.215),(.66,.199),
    (.684,.115),(.727,.063),(.85,.061)],0xda7732,17)
for h,r in ((.04,.297),(.21,.312),(.248,.317),(.57,.176),(.62,.224),(.819,.081)):
    m.rod((x,h+1.07,z),(x,h+1.098,z),r,0xffc56c,17)
for s in (-1,1):
    shape = [(x+u*s,1.077+y,z) for u,y in [(.224,.456),(.37,.498),(.44,.445),(.427,.34),(.283,.305)]]
    for a,b in zip(shape,shape[1:]):
        m.rod(a,b,.029,amber)
m.rod((x,1.37,z+.23),(x,1.37,z+.47),.04,0xf5b249)
m.rod((x,1.414,z+.455),(x,1.308,z+.455),.048,amber)
m.rod((x-.074,1.424,z+.455),(x+.074,1.424,z+.455),.021,iron)
m.release('Samovar')


def cradle(m,x):
    for z in (.406,1.147):
        for h in (1.136,1.251):
            m.plank((x-.465,h,z),(x+.465,h,z),.042,.089,wood[1],0)
    for s in (-1,1):
        m.plank((x+s*.441,1.171,.42),(x+s*.441,1.171,1.143),.036,.187,wood[3],0)
        for z in (.467,1.081):
            m.plank((x+s*.388,1.07,z),(x+s*.388,1.326,z),.073,.074,wood[0],0)


m = Piece(goods)
jars(m)
for i,x in enumerate((-1.019,0,1.019)):
    cradle(m,x)
    for k in range(2):
        for a in range(4-k):
            for b in range(3-k):
                px = x+.192*(a-1.5+.5*k)+rng.uniform(-.023,.023)
                pz = .777+.198*(b-1+.5*k)+rng.uniform(-.011,.011)
                h = 1.201+.153*k+rng.uniform(-.018,.018)
                col = rng.choice([[0xc62225,0xff4c1b],[0xf3941a,0xffb51e],[0x93b834,0xbdc839]][i])
                m.ball(px,h,pz,.102,.103,.099,col,6)
                if k:
                    m.rod((px,h+.08,pz),(px+.019,h+.134,pz),.009,char,4)
m.release('Fruit')

m = Piece(goods)
for i in range(7):
    x = (i-3)*.41
    m.turn(x,1.521,-.814,[(0,.123),(.183,.128),(.321,.074),(.348,.081)],0xa34a28,8)
    m.rod((x,1.697,-.814),(x,1.732,-.814),.13,cream,8)
for i,x in enumerate((-1.019,0,1.019)):
    cradle(m,x)
    for k in range(3):
        for s in (-1,1):
            z=.766+.174*s
            h=1.134+k*.107
            m.turn(x,h,z,[(-.061,.29),(0,.378),(.041,.376),(.069,.319),(.023,.261),(.014,.086)],
                   [0xecab54,0xcb722e,0xf0a344][(k+i)%3],14,1,.435)
            if k==2:
                for j in range(9):
                    m.ball(x+.231*sin(j*tau/9),h+.031,z+.093*cos(j*tau/9),.021,.012,.013,cream,4)
m.release('Flatbread')

# Snow-covered welcome gate with twin carved posts and a six-point rosette.
m = Piece(timber,flame)
for s in (-1,1):
    x = 2.7*s
    m.rod((x,-.45,0),(x,4.3,0),.19,wood[4],12)
    for h,r,col in ((.05,.29,iron),(.23,.24,wood[0]),(.43,.234,amber),
                    (2.93,.23,amber),(3.12,.252,red),(3.25,.274,amber),(3.69,.26,iron)):
        m.rod((x,h,0),(x,h+.103,0),r,col,10,r-.011)
    m.ball(x,-.025,0,.52,.21,.39,snow)
    m.plank((x,2.74,0),(1.5*s,3.74,0),.23,.18,wood[0])
    m.plank((x,3.48,0),(3.29*s,3.97,0),.16,.15,wood[1])
    m.plank((3.48*s,3.948,0),(0,5.26,0),.27,.228,wood[2])
    for z in (-.27,0,.27):
        m.plank((3.56*s,4.073,z),(0,5.411,z),.279,.147,wood[4])
    m.plank((3.56*s,4.211,0),(0,5.55,0),.87,.198,snow,.059)
    for i in range(6):
        xx = s*(.12+i*.55)
        m.ball(xx,5.589-abs(xx)*.38,.236,.332,.111,.201,snow)
    for x1 in (1.61,2.2):
        m.plank((x1*s,3.808,0),(x1*s,5.26-.377*x1,0),.16,.135,wood[1])
    lamp(m,2.206*s,3.218,.283,1.48)
    m.rod((s*2.206,3.729,.283),(s*2.206,3.729,0),.023,char)
    for j in range(4):
        h = 1.85+j*.21
        medallion(m,x,h,.198,.095)
for h in (3.65,3.91):
    m.plank((-3.28,h,0),(3.28,h,0),.315,.221,wood[1 if h>3.7 else 0])
for i in range(13):
    medallion(m,(i-6)*.438,3.778,.166,.139)
for h in (4.12,4.35,4.58,4.81,5.04):
    w=(5.29-h)/.377
    m.plank((-w,h,0),(w,h,0),.131,.22,wood[3])
for side in (-1,1):
    m.rod((0,4.418,.057*side),(0,4.418,.184*side),.689,amber,24)
    m.rod((0,4.418,.17*side),(0,4.418,.212*side),.607,teal,24)
    for i in range(6):
        a = i*tau/6
        def spoke(r,u=0):
            return (r*sin(a)+u*cos(a),4.418+r*cos(a)-u*sin(a),.231*side)
        m.rod(spoke(.03),spoke(.555),.032,cream)
        for s in (-1,1):
            m.rod(spoke(.28),spoke(.429,.135*s),.027,cream,5)
m.release('SnowGate')

# One hanging cable spans two roof anchors. Its high ends clear the stall
# ridge and its centre leaves headroom for the player and chase camera.
m = Piece(goods,flame)
def chord(t):
    return (0,3.67-.63*4*t*(1-t),10*t-5)
for i in range(26):
    m.rod(chord(i/26),chord((i+1)/26),.019,char,5)
    if i%2 and 3<=i<=23:
        x,y,z=chord(i/26)
        m.rod((x,y,z),(x,y-.1,z),.024,iron,6)
        m.slot = 1
        m.ball(x,y-.146,z,.07,.09,.07,0xffc889,6)
        m.slot = 0
for s in (-1,1):
    m.rod((0,2.78,5*s),(0,3.81,5*s),.061,wood[0])
    m.ball(0,3.819,5*s,.094,.067,.095,snow)
m.release('Garland')

bpy.context.preferences.filepaths.save_version=0
bpy.ops.export_scene.gltf(filepath=str(out/'bazaar.glb'),export_format='GLB',
                          export_yup=True,export_vertex_color='ACTIVE')
# Assemble a readable sample street in the editable Blender document.
nodes = timber.node_tree.nodes
links = timber.node_tree.links
vc = nodes.new('ShaderNodeVertexColor')
vc.layer_name = 'Pigment'
mix = nodes.new('ShaderNodeMixRGB')
mix.blend_type = 'MULTIPLY'
mix.inputs[0].default_value = 1
links.new(vc.outputs['Color'],mix.inputs[1])
links.new(next(n for n in nodes if n.type=='TEX_IMAGE').outputs['Color'],mix.inputs[2])
links.new(mix.outputs['Color'],nodes.get('Principled BSDF').inputs['Base Color'])
for i,name in enumerate(('Fruit','Samovar','Flatbread')):
    x = (i-1)*4.35
    bpy.data.objects[name].location.x = x
    for model in ('Counter','Felt','Embroidery'):
        obj = bpy.data.objects[model]
        if i!=1:
            obj = obj.copy()
            bpy.context.collection.objects.link(obj)
        obj.location.x=x
        if model=='Felt':
            mat = wool.copy()
            obj.material_slots[0].link='OBJECT'
            obj.material_slots[0].material=mat
            tree=mat.node_tree
            p=tree.nodes.get('Principled BSDF')
            tree.links.remove(p.inputs['Base Color'].links[0])
            p.inputs['Base Color'].default_value=colour([red,0x165293,teal][i],1)
bpy.data.objects['SnowGate'].location=(0,-6,0)
bpy.data.objects['Garland'].location=(4.35,-5,0)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'bazaar.blend'))
