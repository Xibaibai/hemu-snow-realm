"""Winter red deer. Run with Blender 5.3 --background --factory-startup --python make_stag.py."""
from math import pi, sin, cos, sqrt, atan2, acos
from random import Random
from pathlib import Path
import bpy
from mathutils import Vector, Quaternion

out = Path(__file__).resolve().parent / 'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 30
rng = Random(835)
tau = 2*pi
X, Y, Z = (Vector(v) for v in ((1,0,0),(0,1,0),(0,0,1)))
# Model coordinates are metres: X across the shoulders, Y forward, Z up.
# The exported glTF faces -Z. All bone axes share the same rest orientation.
rigging = {
    'barrel': (None, (0,0,1.08)),
    'neck': ('barrel', (0,.48,1.15)),
    'head': ('neck', (0,.92,1.71)),
    'tail': ('barrel', (0,-.78,1.22)),
}
legs = {}
for side, sign in [('L',-1), ('R',1)]:
    rigging['ear'+side] = ('head', (.099*sign,.895,1.736))
    for fore in [True,False]:
        leg = ('front' if fore else 'hind') + side
        joints = ([(.5,1.2),(.33,.85),(.57,.51),(.53,.16)] if fore
                  else [(-.56,1.21),(-.32,.78),(-.64,.49),(-.57,.16)])
        legs[leg] = [Vector((sign*(.168 if fore else .174),y,z)) for y,z in joints]
        for i, joint in enumerate(legs[leg]):
            rigging[leg+str(i)] = ('barrel' if i==0 else leg+str(i-1), joint)
bpy.ops.object.armature_add(enter_editmode=True)
rig = bpy.context.object
rig.name = 'AltaiStag'
edit = rig.data.edit_bones
edit.remove(edit[0])
for name,(parent,point) in rigging.items():
    b = edit.new(name)
    b.head = point
    b.tail = Vector(point) + Y*.09
    if parent:
        b.parent = edit[parent]
bpy.ops.object.mode_set(mode='OBJECT')

verts, colors, faces = [], [], []
weights = {name:[] for name in rigging}
def vertex(p, color, bone, shade):
    i = len(verts)
    verts.append(tuple(p))
    colors.append(tuple(min(1,((color>>k & 255)/255)**2.2*shade) for k in (16,8,0))+(1,))
    if isinstance(bone,str):
        weights[bone].append((i,1))
    else:
        a,b,w = bone
        weights[a].append((i,1-w))
        weights[b].append((i,w))
    return i

def loft(rows, bone, color, n=12, basis=X, along=None):
    # Each ring may have its own skin mixture and pigment. Parallel transport
    # keeps the cross-section of the antlers stable through each bend.
    path = [Vector(row[:3]) for row in rows]
    u, prev = basis, None
    for i,p in enumerate(path):
        axis = along if along is not None else (path[min(i+1,len(rows)-1)]-path[max(i-1,0)]).normalized()
        u = (u-axis*axis.dot(u)).normalized()
        v = axis.cross(u)
        w,d = rows[i][3:5]
        skin = rows[i][5] if len(rows[i])>5 else bone
        ring = []
        for k in range(n):
            a = tau*k/n
            pt = p + u*(cos(a)*w) + v*(sin(a)*d)
            hue = color(pt,i,a) if callable(color) else color
            ring.append(vertex(pt,hue,skin,.92+.08*cos(2*a)+.065*rng.random()))
        if prev:
            for j in range(n):
                k = (j+1)%n
                faces.append((prev[j],prev[k],ring[k],ring[j]))
        else:
            faces.append(tuple(reversed(ring)))
        prev = ring
    faces.append(tuple(prev))

def bulb(bone, center, size, color, n=10, rings=6):
    x,y,z = center
    rx,ry,rz = size
    rows=[]
    for i in range(rings+1):
        angle = pi*(i/rings-.5)
        k = max(.002,cos(angle))
        rows.append((x,y,z+rz*sin(angle),rx*k,ry*k))
    loft(rows,bone,color,n,along=Z)

def branch(bone, points, color, n=7, basis=X):
    loft([(*p[:3], p[3], p[3]) for p in points],bone,color,n,basis)

# The winter coat lightens at the flanks, belly and rump. Strand tips catch
# warm sunlight while the dense throat mane and lower legs stay dark.
umber, mane, russet, fawn, cream = 0x714733,0x50332b,0xa66b43,0xbb8957,0xead5a5
def pelage(p,i,a):
    if p.y<-.636 and p.z<1.26 and abs(p.x)<.18: return cream
    if p.z<.793 and p.y<.25: return 0xcea778
    if p.y>.35: return umber if p.z>1 else 0x603d2c
    if p.z>1.293: return 0x824d34
    if p.z<.9: return fawn
    return russet
loft([(0,-.854,1.08,.042,.07),(0,-.79,1.078,.164,.195),(0,-.64,1.09,.254,.256),
      (0,-.49,1.08,.284,.271),(0,-.32,1.047,.256,.252),(0,-.12,1.034,.268,.288),
      (0,.12,1.038,.301,.339),(0,.29,1.054,.315,.36),(0,.43,1.076,.288,.343),
      (0,.57,1.083,.241,.318),(0,.669,1.061,.156,.213),(0,.695,1.096,.065,.08)],
     'barrel',pelage,22,along=Y)
loft([(0,-.745,1.217,.061,.068),(0,-.835,1.19,.081,.071),(0,-.889,1.105,.078,.049),
      (0,-.892,1.035,.019,.013)],'tail',lambda p,i,a: cream if i>=2 else fawn)
loft([(0,.335,1.058,.239,.266,('barrel','neck',.1)),
      (0,.471,1.184,.258,.292,('barrel','neck',.45)),
      (0,.616,1.31,.233,.264,('barrel','neck',.76)),
      (0,.72,1.427,.192,.219),(0,.805,1.56,.147,.173),
      (0,.902,1.68,.123,.125,('neck','head',.24)),
      (0,.94,1.726,.08,.086,('neck','head',.63))],
     'neck',lambda p,i,a: mane if sin(a)>.15 else 0x69412e if i<4 else 0x875638,18)
for i in range(58):
    t = rng.uniform(.04,.88)
    a = rng.uniform(-1.14,1.14)
    r = .27-.122*t
    x = r*sin(a)
    y = .48+.424*t+.81*r*cos(a)
    z = 1.18+.546*t-.59*r*cos(a)
    size = rng.uniform(.024,.045)
    length = rng.uniform(.09,.19)*(1-.44*t)
    skin = ('barrel','neck',min(1,.47+t*1.3))
    loft([(x*.88,y-.048,z+.058,size,size),
          (x,y,z,size*.74,size*.85),
          (x*.98,y-.032,z-length,.0006,.001)],
         skin,rng.choice([0x513126,0x603a2c,0x774834]),5)

# Slender skull, dark nasal pad, cream jaw line, alert ears and tear ducts.
loft([(0,.813,1.692,.092,.104),(0,.925,1.699,.156,.143),(0,1.025,1.666,.153,.157),
      (0,1.121,1.603,.129,.132),(0,1.207,1.534,.092,.101),(0,1.303,1.451,.088,.084),
      (0,1.342,1.43,.066,.062)],
     'head',lambda p,i,a: cream if sin(a)>.65 else 0x975b37 if i<4 else 0xac784d,16)
loft([(0,1.055,1.565,.103,.066),(0,1.142,1.498,.084,.051),(0,1.243,1.412,.064,.052),
      (0,1.313,1.378,.05,.031)],'head',cream)
bulb('head',(0,1.327,1.443),(.083,.061,.061),0x2e2221,12)
for side,s in [('L',-1),('R',1)]:
    bulb('head',(.047*s,1.372,1.45),(.023,.012,.016),0x100d0d)
    branch('head',[(.064*s,1.318,1.395,.006),(.072*s,1.246,1.446,.007),
                   (.092*s,1.171,1.506,.002)],0x35211a,5)
    bulb('head',(.129*s,1.067,1.68),(.038,.055,.04),0xc69a64)
    bulb('head',(.147*s,1.072,1.682),(.029,.042,.03),0x372119)
    bulb('head',(.162*s,1.085,1.682),(.018,.025,.022),0x140f15)
    bulb('head',(.175*s,1.091,1.691),(.005,.007,.006),0xece0c4,7,4)
    branch('head',[(.149*s,1.055,1.712,.016),(.154*s,1.088,1.705,.011),
                   (.135*s,1.135,1.671,.004)],0x5b3624,6)
    ear = 'ear'+side
    loft([(.089*s,.913,1.723,.044,.031),(.165*s,.861,1.764,.064,.043),
          (.263*s,.804,1.836,.068,.034),(.336*s,.775,1.895,.034,.023),
          (.375*s,.763,1.925,.002,.003)],ear,
         lambda p,i,a: 0xe4c49a if p.y>.922-.46*abs(p.x) and i<4 else 0x75492e,10,basis=Z)
    # Flaring beam with separate brow, bez, trez and crown tines.
    def tine(rows):
        branch('head',[(s*x,y,z,r) for x,y,z,r in rows],
               lambda p,i,a: 0xeed49d if i==len(rows)-1 else 0xb18a5e if i>0 else 0x886444,8)
    tine([(.084,.948,1.775,.046),(.115,.915,1.891,.044),(.176,.808,2.012,.035),
          (.253,.654,2.091,.032),(.352,.524,2.173,.026),(.405,.433,2.291,.02),
          (.43,.417,2.402,.012),(.426,.44,2.481,.001)])
    bulb('head',(.115*s,.915,1.894),(.053,.048,.035),0x8c673f)
    tine([(.115,.914,1.899,.026),(.144,1.037,1.93,.024),(.173,1.136,2.041,.014),(.18,1.175,2.13,.001)])
    tine([(.172,.817,2.007,.024),(.203,.915,2.071,.021),(.212,.974,2.174,.015),(.204,.984,2.24,.001)])
    tine([(.237,.675,2.076,.027),(.258,.744,2.182,.021),(.293,.78,2.321,.014),(.277,.795,2.402,.001)])
    tine([(.348,.53,2.166,.021),(.443,.54,2.225,.017),(.536,.562,2.318,.011),(.577,.563,2.407,.001)])
    tine([(.394,.452,2.27,.017),(.381,.352,2.32,.014),(.352,.302,2.417,.001)])

for leg,joints in legs.items():
    fore = leg.startswith('front')
    x = joints[0].x
    sizes = ([(.123,.15),(.106,.103),(.053,.066),(.041,.042)] if fore else
             [(.14,.206),(.114,.133),(.055,.067),(.042,.042)])
    rows = []
    for i in range(3):
        a,b = joints[i:i+2]
        r,d = sizes[i]
        r2,d2 = sizes[i+1]
        key = leg+str(i)
        prev = 'barrel' if i==0 else leg+str(i-1)
        rows.append((*a,r,d,(prev,key,.35 if i==0 else .5)))
        if i==0:
            rows.append((*a.lerp(b,.32),r*1.06,d*1.04,(prev,key,.7)))
        rows.append((*a.lerp(b,.59),r*.38+r2*.46,d*.43+d2*.41,key))
        rows.append((*a.lerp(b,.88),r2*.88,d2*.85,(key,leg+str(i+1),.14)))
    rows.append((*joints[3],.044,.053,(leg+'2',leg+'3',.55)))
    rows.append((x,joints[3].y+.023,.094,.037,.041,leg+'3'))
    loft(rows,None,lambda p,i,a: (russet if not fore else umber) if p.z>.8 else
         0x734432 if p.z>.55 else 0x4f3027 if p.z>.28 else 0x34231f,12)
    bulb(('barrel',leg+'0',.22),(x*.79,joints[0].y,1.103 if fore else 1.092),
         (.148,.173,.23) if fore else (.156,.257,.263),umber if fore else russet,14,8)
    for s in [-1,1]:
        y = joints[3].y
        loft([(x+s*.024,y+.053,.001,.023,.068),(x+s*.024,y+.052,.028,.026,.071),
              (x+s*.022,y+.029,.087,.021,.052),(x+s*.018,y+.021,.121,.018,.039)],
             leg+'3',0x2b2220,8,along=Z)
        bulb(leg+'3',(x+s*.023,y-.037,.141),(.013,.024,.027),0x2e2422,7,4)

mesh = bpy.data.meshes.new('Winter coat')
mesh.from_pydata(verts,[],faces)
mesh.update()
paint = mesh.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
for v,c in zip(paint.data,colors):
    v.color = c
mat = bpy.data.materials.new('Altai winter pelage')
mat.use_nodes = True
node = mat.node_tree.nodes.get('Principled BSDF')
node.inputs['Roughness'].default_value = .82
dye = mat.node_tree.nodes.new('ShaderNodeVertexColor')
dye.layer_name = 'Coat'
mat.node_tree.links.new(dye.outputs['Color'],node.inputs['Base Color'])
mesh.materials.append(mat)
for p in mesh.polygons:
    p.use_smooth = True
stag = bpy.data.objects.new('Stag',mesh)
bpy.context.collection.objects.link(stag)
for bone,entries in weights.items():
    group = stag.vertex_groups.new(name=bone)
    for i,w in entries:
        if w>.0001:
            group.add([i],w,'REPLACE')
stag.modifiers.new('Winter rig','ARMATURE').object = rig
stag.parent = rig

pb = rig.pose.bones
def smooth(t):
    t = min(1,max(0,t))
    return t*t*(3-2*t)

def angle(v):
    return atan2(v.z,v.y)

def hoof(leg, offset, lift, bounce, swing):
    # Solve each limb backwards from the fetlock. The carpus and hock bend
    # opposite ways. A planted hoof travels backwards at constant speed.
    a,b,c,d = legs[leg]
    fore = leg.startswith('front')
    target = d + Y*offset + Z*(lift-bounce)
    reach = target-a
    tibia = d-c
    bend = .65*(angle(reach)+pi/2) + swing*(-.73 if fore else .94)
    final = Quaternion(X,bend) @ tibia
    axis = target-final-a
    length = axis.length
    ab,bc = (b-a).length,(c-b).length
    gamma = acos(max(-1,min(1,(ab*ab+length*length-bc*bc)/(2*ab*length))))
    first = angle(axis)+gamma*(-1 if fore else 1)
    upper = Y*(ab*cos(first))+Z*(ab*sin(first))
    absolute = [first-angle(b-a),angle(axis-upper)-angle(c-b),bend,-.59*swing]
    for i,rotation in enumerate(absolute):
        pb[leg+str(i)].rotation_quaternion = Quaternion(X,rotation-(absolute[i-1] if i else 0))

def pose(clip,t):
    walking, running = clip=='walk',clip=='flee'
    q = tau*t
    graze = smooth(t/.22)*smooth((1-t)/.24) if clip=='graze' else 0
    bob = sin(q)*.009 - graze*.064
    nod = sin(q)*.034
    if walking:
        bob = -.019+.022*cos(2*q)
        nod = -.12+.056*sin(2*q)
    if running:
        bob = .035-.079*cos(2*q)
        nod = -.33+.112*sin(2*q)
    pb['barrel'].location = (0,0,bob)
    pb['neck'].rotation_quaternion = Quaternion(Z,.082*sin(q)*(1-graze)) @ Quaternion(X,nod-graze*1.81)
    pb['head'].rotation_quaternion = Quaternion(Z,(.045 if walking or running else .24)*sin(q)) @ Quaternion(X,-nod*.53+graze*(1.39+.04*sin(5*q)))
    pb['tail'].rotation_quaternion = Quaternion(Z,.23*sin(2*q)) @ Quaternion(X,-.53*running-.08*sin(3*q))
    for name,s in [('earL',-1),('earR',1)]:
        pb[name].rotation_quaternion = Quaternion(Z,s*(.11*sin(q+s)+.51*max(0,cos(3*q+s))**10))
    for leg in legs:
        if not (walking or running):
            hoof(leg,0,0,bob,0)
            continue
        phase = ({'frontL':.22,'frontR':.72,'hindL':0,'hindR':.50} if walking else
                 {'frontL':.42,'frontR':.54,'hindL':0,'hindR':.12})[leg]
        step = (t-phase)%1
        contact,stride,rise = (.62,1.08,.123) if walking else (.254,3.22,.334)
        half = stride*contact*.5
        swing = 0
        if step<contact:
            offset = half-step*stride
            lift = 0
        else:
            u = (step-contact)/(1-contact)
            swing = sin(pi*u)
            offset = -half+2*half*smooth(u)-.052*sin(tau*u)
            lift = rise*swing**1.35
        hoof(leg,offset,lift,bob,swing)

data = rig.animation_data_create()
for clip,frames in [('watch',83),('graze',132),('walk',29),('flee',16)]:
    act = bpy.data.actions.new(clip)
    data.action = act
    for i in range(frames+1):
        pose(clip,i/frames)
        for b in pb:
            b.keyframe_insert(data_path='rotation_quaternion',frame=i,group=b.name)
        pb['barrel'].keyframe_insert(data_path='location',frame=i,group='barrel')
    track = data.nla_tracks.new()
    track.name = clip
    track.strips.new(clip,0,act)
    track.mute = True
    data.action = None
for b in pb:
    b.rotation_quaternion = Quaternion()
    b.location = (0,0,0)
scene.frame_start = 0
scene.frame_end = 132
scene.frame_set(0)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'stag.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'stag.glb'),export_format='GLB',export_yup=True,
                          export_animation_mode='NLA_TRACKS',export_force_sampling=True,
                          export_anim_single_armature=True,export_optimize_animation_size=True)
print('STAG',len(verts),'vertices',len(faces),'faces',len(pb),'bones')
