"""Blender source for the two rigged stall keepers and their three actions."""
from math import sin, cos, tau, pi
from pathlib import Path
from functools import lru_cache
from mathutils import Vector as V, Quaternion as Q
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(__file__).resolve().parent / 'assets'
scene = bpy.context.scene
scene.render.fps = 24


def cv(p):
    return (p[0],-p[2],p[1])


bone = {'Root':(None,(0,.92,0)),'Chest':('Root',(0,1.08,0)),
        'Crown':('Chest',(0,1.572,0)),'Lids':('Crown',(0,1.722,.142))}
for name,s in [('Left',-1),('Right',1)]:
    bone[name+'Shoulder'] = ('Chest',(s*.248,1.46,0))
    bone[name+'Elbow'] = (name+'Shoulder',(s*.248,1.165,0))
    bone[name+'Wrist'] = (name+'Elbow',(s*.248,.903,0))

bpy.ops.object.armature_add(enter_editmode=True)
rig = bpy.context.object
rig.name = 'MarketRig'
edit = rig.data.edit_bones
edit.remove(edit[0])
for name,(parent,p) in bone.items():
    b=edit.new(name)
    b.head=cv(p)
    b.tail=b.head+V((0,.095,0))
    if parent:b.parent=edit[parent]
bpy.ops.object.mode_set(mode='OBJECT')

mat=bpy.data.materials.new('Winter dyes')
mat.use_nodes=True
tree=mat.node_tree
node=tree.nodes.new('ShaderNodeVertexColor')
node.layer_name='Embroidery'
bsdf=tree.nodes.get('Principled BSDF')
tree.links.new(node.outputs['Color'],bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value=.75

ink,leather,fur,sun,gold=0x271b23,0x5d3529,0xf8d9ac,0xffdf91,0xe59531
brick,cobalt,teal,cream=0xb52628,0x224a80,0x177375,0xfff3cf


@lru_cache(None)
def rgb(c):
    return tuple((((c>>k)&255)/255)**2.2 for k in (16,8,0))


def vertex(b,v,c,f=1):
    i=len(verts)
    verts.append(cv(v))
    colors.append((*[min(1,k*f) for k in rgb(c)],1))
    dye.append(f if c==coat_tint else 0)
    weights[b].append(i)
    return i


def join(a,b):
    for j in range(len(a)):
        k=(j+1)%len(a)
        faces.append((a[j],a[k],b[k],b[j]))


def lathe(b,c,rows,n=14):
    last=None
    for row in rows:
        x,y,z,w,d,*rest=row
        tint=rest[0] if rest else 1
        ring=[vertex(b,(x+w*sin(a),y,z+d*cos(a)),c,tint*(.91+.09*cos(2*a)))
              for a in [tau*i/n for i in range(n)]]
        if last:join(last,ring)
        else:faces.append(tuple(reversed(ring)))
        last=ring
    faces.append(tuple(last))


def oval(b,c,x,y,z,w,h,d,n=9):
    lathe(b,c,[(x,y-h,z,w*.29,d*.29,.62),(x,y-h*.61,z,w*.83,d*.83,.78),
               (x,y,z,w,d),(x,y+h*.69,z,w*.79,d*.79),(x,y+h,z,w*.29,d*.29)],n)


def tie(b,c,pts,r,n=5):
    path=list(map(V,pts))
    u=None
    for i,p in enumerate(path):
        axis=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        if u is None:
            u=axis.cross(V((0,1,0)) if abs(axis.y)<.92 else V((1,0,0)))
        u=(u-axis*u.dot(axis)).normalized()
        v=axis.cross(u)
        w=r[i] if isinstance(r,list) else r
        ring=[vertex(b,p+w*(u*cos(tau*j/n)+v*sin(tau*j/n)),c) for j in range(n)]
        if i:join(last,ring)
        else:faces.append(tuple(reversed(ring)))
        last=ring
    faces.append(tuple(last))


def band(b,c,x,y,z,w,h,d,n=15):
    lathe(b,c,[(x,y-h*.5,z,w*.96,d*.96,.72),(x,y-h*.27,z,w,d),
               (x,y+h*.33,z,w,d),(x,y+h*.5,z,w*.96,d*.96)],n)


def jewel(b,c,x,y,z,w,h):
    lathe(b,c,[(x,y-h,z,.001,.001),(x,y,z,w,w*.43),(x,y+h,z,.001,.001)],5)


def body(female):
    coat,scarf=(teal,brick) if female else (0x95402c,cobalt)
    skin=0xffc398 if female else 0xd68d61
    hair=0x382129 if female else 0x432e2a
    wool=0xffebc7 if female else 0xe7b675
    h='Crown'
    sw=.213 if female else .242
    # Long quilted coat, turned-up lining and leather boots.
    for s in (-1,1):
        x=s*.105
        band('Root',ink,x,.372,0,.093,.58,.092)
        oval('Root',leather,x,.085,.058,.099,.082,.172)
        band('Root',leather,x,.23,0,.101,.32,.1)
        band('Root',fur,x,.385,0,.107,.066,.105)
    lathe('Root',coat,[(0,.493,0,.289,.232,.6),(0,.586,0,.286,.224),(0,.804,0,.254,.199),
                       (0,.993,0,.221,.17),(0,1.154,0,.207,.168)],20)
    band('Root',wool,0,.548,0,.299,.087,.235)
    lathe('Chest',coat,[(0,1.014,0,.227,.179,.72),(0,1.133,0,sw,.176),
                        (0,1.29,0,sw+.011,.19),(0,1.429,0,.254,.174),
                        (0,1.499,0,.228,.132),(0,1.559,0,.117,.091)],24)
    band('Chest',leather,0,1.096,0,.24,.089,.19)
    band('Chest',gold,0,1.126,0,.24,.01,.192)
    jewel('Chest',gold,0,1.092,.196,.05,.052)
    for s in (-1,1):
        tie('Chest',wool,[(s*.164,1.511,.098),(s*.101,1.428,.159),(s*.046,1.342,.194),(0,1.142,.189)],.019)
        tie('Chest',gold,[(s*.197,1.489,.082),(s*.135,1.402,.147),(s*.082,1.323,.191),(s*.04,1.142,.186)],.006)
        for j in range(3):
            jewel('Chest',sun,s*(.071+j*.019),1.176+j*.061,.185,.012,.021)
    for j in range(4):
        oval('Chest',gold,0,1.171+j*.065,.198,.014,.015,.011,6)
    # Long knitted muffler with a short tasseled embroidered end.
    band('Chest',skin,0,1.557,0,.095,.18,.087)
    band('Chest',scarf,0,1.525,0,.194,.081,.174)
    band('Chest',scarf,0,1.568,.013,.182,.067,.158)
    band('Chest',sun,0,1.548,.011,.187,.009,.165)
    lathe('Chest',scarf,[(-.168,1.241,.172,.048,.014),(-.156,1.39,.163,.059,.026),
                          (-.103,1.517,.146,.064,.033)],10)
    for j in range(4):
        x=-.206+j*.024
        tie('Chest',gold,[(x,1.259,.181),(x-.01,1.2,.186)],.005)
    for j in range(3):
        jewel('Chest',cream if j!=1 else gold,-.165,1.28+j*.044,.19,.017,.019)
    # Cylindrical sleeves are rounded into the shoulder and elbow overlaps.
    for name,s in [('Left',-1),('Right',1)]:
        arm,elbow,wrist = [name+k for k in ('Shoulder','Elbow','Wrist')]
        x=s*.248
        lathe(arm,coat,[(x,1.124,0,.074,.078),(x,1.227,0,.094,.095),(x,1.38,0,.099,.108),
                        (x,1.444,0,.102,.114),(x,1.508,0,.088,.095),(x,1.54,0,.032,.053)])
        band(arm,scarf,x,1.335,0,.103,.073,.113)
        for y in (1.301,1.373):band(arm,gold,x,y,0,.105,.012,.115,12)
        oval(elbow,coat,x,1.165,0,.086,.091,.092)
        lathe(elbow,coat,[(x,.913,0,.073,.073),(x,.979,0,.09,.095),(x,1.089,0,.093,.098),
                          (x,1.168,0,.085,.087)],12)
        band(elbow,wool,x,.941,0,.097,.081,.098)
        band(elbow,gold,x,.994,0,.095,.017,.098)
        oval(wrist,leather,x,.843,0,.056,.102,.064,10)
        oval(wrist,leather,x-.043*s,.844,.032,.033,.055,.036)
        band(wrist,scarf,x,.894,0,.066,.037,.067,10)
    # Layered cheek, chin and brow silhouette with warm eyelids and irises.
    lathe(h,skin,[(0,1.581,.079,.042,.045,.72),(0,1.608,.046,.088,.091,.87),
                  (0,1.664,.024,.136,.125),(0,1.722,.019,.155,.135),
                  (0,1.807,.011,.149,.144,.93),(0,1.887,.004,.11,.111)],24)
    oval(h,hair,0,1.765,-.047,.168,.178,.144,16)
    oval(h,0xf3a27e if female else 0xc57e57,0,1.684,.153,.019,.021,.018)
    tie(h,0x873a3b,[(-.034,1.65,.151),(-.016,1.644,.153),(.015,1.644,.153),(.034,1.65,.151)],
        [.002,.005,.005,.002])
    for s in (-1,1):
        oval(h,skin,s*.148,1.69,.012,.023,.042,.031)
        oval(h,0xf8aa8a if female else 0xcf7e59,s*.09,1.688,.123,.027,.01,.005,9)
        oval('Lids',0xffeded,s*.062,1.722,.144,.033,.018,.008,10)
        oval('Lids',hair,s*.06,1.721,.152,.014,.018,.005,9)
        oval('Lids',0xfffbf4,s*.055,1.729,.158,.004,.005,.003,6)
        tie('Lids',ink,[(s*.028,1.722,.154),(s*.044,1.737,.154),(s*.073,1.739,.147),(s*.096,1.729,.129)],
            [.002,.004,.005,.002])
        tie(h,hair,[(s*.026,1.767,.153),(s*.06,1.771,.144),(s*.094,1.759,.125)],
            [.004,.008 if female else .01,.003])
        for j in range(3):
            x=s*(.047+j*.043)
            tie(h,hair,[(x*.71,1.846,.092),(x,1.816,.132-j*.014),(x+s*.012,1.773-j*.018,.133-j*.017)],
                [.04,.029,.003],7)
        if female:
            for i in range(7):
                x=s*(.154+.023*sin(i*.53)+.009*(-1)**i)
                oval(h,hair,x,1.717-.048*i,.083+.009*i,.036,.048,.034)
            band(h,gold,s*.157,1.445,.142,.039,.028,.043,8)
            jewel(h,brick,s*.157,1.399,.142,.028,.045)
            jewel(h,gold,s*.169,1.635,.07,.016,.038)
        else:
            tie(h,hair,[(s*.141,1.704,.077),(s*.119,1.629,.107),(s*.069,1.589,.126),(0,1.582,.129)],
                [.016,.031,.035,.041],8)
            tie(h,hair,[(0,1.667,.163),(s*.032,1.666,.163),(s*.062,1.653,.154),(s*.071,1.647,.14)],
                [.012,.016,.011,.003],7)
            oval(h,leather,s*.15,1.729,.003,.058,.119,.079)
            oval(h,wool,s*.16,1.713,.042,.045,.102,.052)
    # Fur-lined brim with inset crown, embroidered hat band and brass pin.
    lathe(h,coat,[(0,1.79,0,.181,.175),(0,1.91,0,.179,.168),(0,1.985,-.019,.118,.126),
                  (0,2.012,-.032,.04,.044)],20)
    band(h,wool,0,1.836,0,.198,.092,.19,22)
    for i in range(18):
        a=tau*i/18
        oval(h,wool,.179*sin(a),1.832+.005*cos(5*a),.17*cos(a),.036,.043,.035,6)
    band(h,scarf,0,1.903,0,.185,.059,.179,20)
    for i in range(15):
        a=tau*i/15
        jewel(h,gold,.187*sin(a),1.902,.181*cos(a),.016,.023)
    if female:
        oval(h,fur,0,2.026,-.04,.062,.053,.064)
        jewel(h,gold,0,1.837,.208,.037,.052)
        jewel(h,brick,0,1.837,.224,.02,.031)


for idx,name in enumerate(('Baker','TeaKeeper')):
    verts,colors,faces,dye=[],[],[],[]
    coat_tint=[0x95402c,teal][idx]
    weights={k:[] for k in bone}
    body(idx==1)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(mat)
    mesh.update()
    for poly in mesh.polygons:poly.use_smooth=True
    col=mesh.color_attributes.new(name='Embroidery',type='FLOAT_COLOR',domain='POINT')
    for vert,c in zip(col.data,colors):vert.color=c
    mask=mesh.attributes.new(name='_DYE',type='FLOAT',domain='POINT')
    for vert,k in zip(mask.data,dye):vert.value=k
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    for b,ids in weights.items():
        obj.vertex_groups.new(name=b).add(ids,1,'REPLACE')
    modifier=obj.modifiers.new('Fur coat','ARMATURE')
    modifier.object=rig
    obj.parent=rig
    print(name,len(mesh.loop_triangles),'triangles')


def ease(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)


pose=rig.pose.bones
down=V((0,0,-1))
def set_pose(clip,t):
    phase=t*tau
    greet = ease(t/.22)*(1-ease((t-.73)/.27)) if clip=='Greet' else 0
    nod = sin(pi*t)**2 if clip=='Nod' else 0
    idle = 1 if clip=='WarmHands' else 0
    breath = sin(phase)*idle
    pose['Chest'].rotation_quaternion=Q((1,0,0),.03+.022*breath+.143*nod) @ Q((0,0,1),.142*greet+.04*breath)
    pose['Crown'].rotation_quaternion=Q((1,0,0),-.016+.019*breath+.17*nod) @ Q((0,0,1),-.085*greet+.135*sin(phase)*idle)
    blink=ease(1-abs(t-.46)/(.028 if idle else .064))
    pose['Lids'].scale=(1,1,1-.92*blink)
    for name,s in [('Left',-1),('Right',1)]:
        wave = greet if s>0 else 0
        rub = idle*sin(phase*6)*sin(phase*.5)**2
        shoulder=V((s*.01,-.284,.074)).lerp(V((s*.20,-.10,.18)),wave)
        elbow=V((-s*.192,.097+s*.036*rub,.148)).lerp(V((s*(.046+.105*cos(phase*3)),.231,.091)),wave)
        wrist=V((-s*.024,.114,.092)).lerp(V((s*(.018+.063*cos(phase*3)),.118,.043)),wave)
        qa,qb,qc=[down.rotation_difference(V(cv(v)).normalized()) for v in (shoulder,elbow,wrist)]
        pose[name+'Shoulder'].rotation_quaternion=qa
        pose[name+'Elbow'].rotation_quaternion=qa.inverted() @ qb
        pose[name+'Wrist'].rotation_quaternion=qb.inverted() @ qc


anim=rig.animation_data_create()
for clip,length in [('WarmHands',96),('Greet',50),('Nod',32)]:
    action=bpy.data.actions.new(clip)
    anim.action=action
    for frame in range(length+1):
        set_pose(clip,frame/length)
        for b in pose:
            b.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=b.name)
        pose['Lids'].keyframe_insert(data_path='scale',frame=frame,group='Lids')
    track=anim.nla_tracks.new()
    track.name=clip
    track.strips.new(clip,0,action)
    track.mute=True
    anim.action=None
for b in pose:b.rotation_quaternion=Q((1,0,0,0))
pose['Lids'].scale=(1,1,1)
scene.frame_start=0
scene.frame_end=96
scene.frame_set(0)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.export_scene.gltf(filepath=str(out/'merchants.glb'),export_format='GLB',
    export_yup=True,export_attributes=True,export_animation_mode='NLA_TRACKS',export_force_sampling=True,
    export_anim_single_armature=True,export_optimize_animation_size=True)
# Show the two designs side by side in the editable scene. The GLB above
# shares one bind pose so that either costume can use all of the actions.
bpy.data.objects['Baker'].location.x=-.56
bpy.data.objects['TeaKeeper'].location.x=.56
anim.action=bpy.data.actions['WarmHands']
scene.frame_set(8)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'merchants.blend'))
