"""Build Ling Shuang's weighted costume, equipment and fourteen animation clips.
Run in Blender with --background --factory-startup --python make_hero.py.
Coordinates in the tailoring routines use the game's Y-up convention.
"""
import bpy
from math import sin,cos,pi,sqrt,atan2
from mathutils import Vector as V, Quaternion as Q
from pathlib import Path
from functools import lru_cache
out=Path(__file__).resolve().parent/'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=30
def cv(v):return (v[0],-v[2],v[1])
def mat(name,r,m,light=0):
    a=bpy.data.materials.new(name);a.use_nodes=True
    p=a.node_tree.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value=r
    p.inputs['Metallic'].default_value=m
    n=a.node_tree.nodes.new('ShaderNodeVertexColor');n.layer_name='Dye'
    a.node_tree.links.new(n.outputs['Color'],p.inputs['Base Color'])
    if light:
        a.node_tree.links.new(n.outputs['Color'],p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value=light
    return a
mats=[mat('Velvet and silk',.69,.075),mat('Brushed champagne',.3,.57),mat('Aquamarine',.19,.17,.72),mat('Moonlit silver hair',.46,.08),mat('Rose skin',.65,0)]
navy=0x14243f;ink=0x18162d;blue=0x214580;teal=0x137486;gold=0xe8ae54;sun=0xffdb93
white=0xf1f1f9;gray=0xb2c3df;ice=0x47eafa;red=0xc5203c;wine=0x710c38;skin=0xffd4bb
# The bone axes are all parallel in bind pose. Left/right coat tails have independent weighting.
bones={}
def bone(name,parent,x,y,z=0):
    bones[name]=(parent,V((x,y,z)))
bone('hips',None,0,1.016)
bone('spine','hips',0,1.11)
bone('head','spine',0,1.615)
bone('locks','head',0,1.866,.127)
bone('tips','locks',0,1.59,.262)
for k,s in [('L',-1),('R',1)]:
    bone('thigh'+k,'hips',s*.094,1.006)
    bone('calf'+k,'thigh'+k,s*.09,.535,-.018)
    bone('foot'+k,'calf'+k,s*.09,.123,.006)
    bone('coat'+k,'hips',s*.102,1.092,.02)
    bone('hem'+k,'coat'+k,s*.189,.732,.116)
    bone('arm'+k,'spine',s*.207,1.495)
    bone('elbow'+k,'arm'+k,s*.225,1.18,.005)
    bone('hand'+k,'elbow'+k,s*.223,.895,-.028)
    bone('silk'+k,'spine',s*.058,1.57,.15)
bone('grip','handR',.223,.872,-.045)
bpy.ops.object.armature_add(enter_editmode=True)
rig=bpy.context.object;rig.name='LingShuang';rig.data.name='SnowWarden'
eb=rig.data.edit_bones
eb.remove(eb[0])
for name,(parent,pt) in bones.items():
    b=eb.new(name);b.head=cv(pt);b.tail=V(b.head)+V((0,.084,0))
    if parent:b.parent=eb[parent]
bpy.ops.object.mode_set(mode='OBJECT')
verts=[];colors=[];faces=[];ids=[];weights={k:[] for k in bones}
@lru_cache(None)
def rgb(hex):
    return tuple((((hex>>i)&255)/255)**2.2 for i in (16,8,0))
def vertex(b,v,c,f=1):
    i=len(verts);verts.append(cv(v));colors.append(tuple(min(1,t*f) for t in rgb(c))+(1,))
    if isinstance(b,str):weights[b].append((i,1))
    else:
        for key,w in b:
            if w>.0001:weights[key].append((i,w))
    return i
def face(m,*f):faces.append(f);ids.append(m)
def stitch(a,b,m,closed=True):
    for i in range(len(a) if closed else len(a)-1):
        j=(i+1)%len(a)
        face(m,a[i],a[j],b[j],b[i])
def lathe(b,c,rows,m=0,n=20):
    prev=None
    for row in rows:
        x,y,z,w,d,*rest=row
        cur=[]
        for i in range(n):
            a=2*pi*i/n
            cur.append(vertex(b,(x+w*sin(a),y,z+d*cos(a)),c,(rest[0] if rest else 1)*(.94+.06*cos(a*2))))
        if prev:stitch(prev,cur,m)
        prev=cur
def orb(b,c,x,y,z,w,h,d,m=0,n=14,l=9):
    rows=[]
    for i in range(l+1):
        a=pi*(i/l-.5);r=max(.001,cos(a))
        rows.append((x,y+h*sin(a),z,w*r,d*r,.85+.15*sin(a)))
    lathe(b,c,rows,m,n)
def gem(b,c,x,y,z,w,h,d,m=1):
    lathe(b,c,[(x,y-h,z,.0002,.0002),(x,y+.1*h,z,w,d),(x,y+h,z,.0002,.0002)],m,4)
def cord(b,c,r,pts,m=1,n=5):
    path=[V(p) for p in pts];old=None;u=None
    for i,p in enumerate(path):
        axis=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        if u is None:u=axis.cross(V((0,1,0)) if abs(axis.y)<.92 else V((1,0,0)))
        u=(u-axis*u.dot(axis)).normalized();v=axis.cross(u)
        w=r[i] if isinstance(r,list) else r
        cur=[vertex(b,p+w*(u*cos(j*2*pi/n)+v*sin(j*2*pi/n)),c) for j in range(n)]
        if old:stitch(old,cur,m)
        old=cur
def hoop(b,c,x,y,z,w,d,h,m=1):
    lathe(b,c,[(x,y-h*.5,z,w*.955,d*.955),(x,y-h*.33,z,w,d),(x,y+h*.33,z,w,d),(x,y+h*.5,z,w*.96,d*.96)],m)
def mixbones(a,b,t):
    t=max(0,min(1,t));return [(a,1-t),(b,t)]
# Structured midnight-blue bodice, ivory bolero, crossed belts and chain.
lathe('spine',navy,[(0,1,0,.183,.128),(0,1.145,0,.149,.113),(0,1.235,0,.139,.106),(0,1.375,-.008,.177,.139),(0,1.465,-.01,.198,.139),(0,1.537,0,.208,.115),(0,1.594,0,.088,.086)],0,32)
lathe('spine',white,[(0,1.379,0,.187,.155),(0,1.475,0,.211,.157),(0,1.523,0,.226,.135),(0,1.59,0,.081,.073)],0,32)
lathe('spine',skin,[(0,1.545,-.017,.078,.078),(0,1.7,-.017,.063,.062)],4)
for y,w,d,h,c,m in [(1.143,.175,.129,.084,ink,0),(1.105,.179,.133,.014,gold,1),(1.183,.17,.128,.012,gold,1),(1.38,.19,.155,.011,gold,1),(1.565,.166,.146,.07,wine,0),(1.591,.151,.133,.044,red,0)]:
    hoop('spine',c,0,y,0,w,d,h,m)
for s in [-1,1]:
    for t in [-1,1]:
        cord('spine',sun,.006,[(s*.17,1.48,t*.102),(s*.105,1.38,t*.134),(0,1.235,t*.117)])
        cord('spine',gold,.005,[(s*.128,1.304,t*.077),(s*.081,1.265,t*.116),(0,1.193,t*.126)])
    gem('spine',gold,0,1.147,s*.139,.059,.074,.014)
    gem('spine',ice,0,1.15,s*.153,.034,.049,.009,2)
    gem('spine',gold,0,1.445,s*.16,.059,.093,.015)
    gem('spine',teal,0,1.447,s*.173,.043,.065,.012,1)
    gem('spine',ice,0,1.454,s*.187,.024,.043,.009,2)
# Hinged embroidered coat, scalloped double hem, graduated lining and hand-set cabochons.
for k,s in [('R',1),('L',-1)]:
    coat='coat'+k;hem='hem'+k
    def boneat(t):return mixbones(coat,hem,(t-.32)/.29)
    def panel(t,a,offset=0):
        b=.054+a*(2.51-.27*t)
        r=.192+.168*t+.036*t*t+.015*sin(5*b+.35)*t+offset
        d=.143+.191*t+.077*t*t+offset
        y=1.114-t*(.686+.056*cos(a*2*pi)-.131*a**3)-.032*sin(a*3*pi)*t*t
        return V((s*sin(b)*r,y,.019+.098*t*t+cos(b)*d))
    for start,end,c in [(0,.054,blue),(.054,.35,navy),(.35,.423,teal),(.423,.49,navy),(.49,.68,white),(.68,1,blue)]:
        prev=None
        for j in range(22):
            t=j/21
            arr=[vertex(boneat(t),panel(t,start+(end-start)*i/7),c,(.58+(.46+.23*sin(t*3))*t)*(.95+.09*cos(17*(start+(end-start)*i/7)))) for i in range(8)]
            if prev:stitch(prev,arr,0,False)
            prev=arr
    def thread(points,c=gold,w=.004):
        for j in range(1,len(points)):
            ta,a=points[j-1];tb,b=points[j]
            cord(boneat((ta+tb)*.5),c,w,[panel(ta,a,.005),panel(tb,b,.005)],1,4)
    for a in [0,.047,.35,.425,.49,.68,.99]:thread([(j/16,a) for j in range(17)],sun if a==0 else gold,.005)
    for t in [.906,.968,.994]:thread([(t,j/46) for j in range(47)],gold,.006 if t>.95 else .003)
    for a in [.145,.254,.816]:
        thread([(t/24,a+.027*sin(t*.77)) for t in range(1,23)],gold,.0032)
        for t in [.46,.69,.834]:
            thread([(t-.086,a),(t,a+.036),(t+.06,a),(t,a-.036),(t-.086,a)],sun,.0033)
            v=panel(t,a,.011);gem(boneat(t),ice,*v,.011,.026,.009,2)
    for j in range(12):
        a=.06+j*.076
        thread([(.914,a-.03),(.949,a),(.914,a+.03)],gold,.003)
    # Cashmere, gauntlets, gloves, and inlaid leather boots.
    leg='thigh'+k;calf='calf'+k;foot='foot'+k;x=s*.09
    lathe(leg,ink,[(x,.49,-.016,.061,.067),(x,.573,-.018,.07,.078),(x,.743,0,.089,.091),(x,.945,0,.097,.112),(x,1.091,0,.083,.094)])
    orb(calf,navy,x,.535,-.018,.077,.082,.08)
    lathe(calf,navy,[(x,.083,.008,.064,.061),(x,.185,.012,.059,.064),(x,.319,.026,.076,.078),(x,.413,.006,.079,.081),(x,.514,-.016,.073,.073)])
    for y,z,w in [(.148,.009,.067),(.433,.002,.082),(.491,-.013,.079)]:
        hoop(calf,gold,x,y,z,w,w,.017)
    for t in [-1,1]:
        cord(calf,gold,.005,[(x+.06*t,.47,.04),(x+.048*t,.358,.086),(x,.23,.089),(x,.136,.079)])
    gem(calf,gold,x,.51,-.097,.051,.106,.024)
    gem(calf,white,x,.51,-.112,.042,.085,.018)
    lathe(foot,ink,[(x,.019,-.054,.075,.146),(x,.067,-.06,.077,.145),(x,.1,-.037,.073,.123),(x,.137,0,.064,.068)])
    hoop(foot,gold,x,.027,-.054,.076,.147,.014)
    arm='arm'+k;el='elbow'+k;hand='hand'+k;x=.224*s
    lathe(arm,navy,[(x,1.143,.005,.057,.066),(x,1.25,0,.074,.081),(x,1.36,0,.081,.094),(x,1.5,0,.084,.091)])
    orb(arm,white,x,1.486,0,.114,.1,.127)
    for i in range(2):
        y=1.385+i*.066
        hoop(arm,gold,x,y,0,.1+i*.018,.107+i*.019,.019)
    gem(arm,gold,s*.324,1.437,0,.03,.082,.062)
    gem(arm,ice,s*.347,1.45,0,.012,.047,.039,2)
    for i in range(9):
        a=i*2*pi/9
        orb(arm,white,x+.092*cos(a),1.517,.092*sin(a),.039,.045,.043,0,9,5)
    lathe(el,blue,[(x,.886,-.029,.047,.05),(x,1.005,-.014,.061,.061),(x,1.131,0,.073,.075),(x,1.217,.005,.059,.06)])
    for y,z,w in [(.931,-.027,.055),(1.108,0,.077),(1.139,0,.075)]:hoop(el,gold,x,y,z,w,w,.017)
    gem(el,white,x,1.036,.057,.048,.092,.016)
    orb(hand,ink,x,.874,-.039,.051,.08,.052)
    orb(hand,navy,x-.037*s,.874,-.074,.026,.04,.022)
    for i in range(4):orb(hand,ink,x,.828+i*.019,-.067,.048,.015,.029,0,9,5)
    # Two weighted silk streamers with a gold woven selvedge.
    tail='silk'+k
    for a,b,c in [(-1,-.81,gold),(-.81,.78,red),(.78,1,wine)]:
        prev=None
        for j in range(28):
            t=j/27
            def ribbon(u):
                return (s*(.053+.29*t+.048*sin(t*7))+.047*u*(1+.25*sin(t*11)),1.58-(.91 if s<0 else .68)*t-.034*u*t,.158+.435*t+.065*sin(t*9)+.023*u*sin(t*7))
            cur=[vertex(tail,ribbon(u),c,.74+.26*cos(t*8)) for u in [a,(a+b)*.5,b]]
            if prev:stitch(prev,cur,0,False)
            prev=cur
# Face and silver fringe. Each lock tapers from a ribbon of individual strands.
h='head'
lathe(h,skin,[(0,1.618,-.078,.017,.019),(0,1.64,-.068,.062,.063),(0,1.689,-.043,.114,.105),(0,1.759,-.03,.137,.13),(0,1.839,-.024,.139,.137),(0,1.938,-.011,.073,.069)],4,28)
orb(h,0x94a0bf,0,1.815,.024,.162,.182,.145,3,24,16)
for s in [-1,1]:
    orb(h,skin,.137*s,1.728,-.01,.021,.039,.024,4)
    orb(h,white,.055*s,1.742,-.151,.032,.019,.007,0)
    orb(h,0x182244,.056*s,1.743,-.157,.016,.021,.006)
    orb(h,0x329db8,.056*s,1.737,-.161,.012,.011,.003)
    orb(h,white,.05*s,1.751,-.165,.0048,.0055,.002,2)
    cord(h,ink,.0048,[(s*x,y,z) for x,y,z in [(.023,1.746,-.158),(.042,1.76,-.159),(.067,1.76,-.156),(.085,1.751,-.147),(.097,1.758,-.141)]],0)
    cord(h,0x735150,.003,[(s*.025,1.776,-.16),(s*.066,1.79,-.151),(s*.09,1.784,-.136)],0)
    gem(h,gold,s*.163,1.677,-.026,.015,.06,.02)
    gem(h,ice,s*.163,1.658,-.044,.013,.038,.011,2)
    for j in range(6):
        a=j*.205
        x=s*(.011+j*.026)
        lathe(h,[0xe9eefc,0xc7d3ed,0xdbe4fa][j%3],[(x-s*.02,1.772+.037*cos(j)-.095*(j==5),-.173+.073*a*a,.001,.001),(x,1.832-.042*a,-.16+.074*a*a,.03,.015),(x,1.906-.04*a,-.133+.06*a*a,.042,.02),(x*.6,1.966-.032*a,-.074,.044,.044),(0,1.988,0,.014,.024)],3,10)
    for j in range(3):
        lathe(h,[gray,white,0xc4cceb][j],[(s*(.16+.019*j),1.51+.062*j,-.162+.025*j,.001,.001),(s*.153,1.66,-.108+.034*j,.021,.023),(s*(.129+.014*j),1.816,-.073+.027*j,.031,.044),(s*.091,1.961,-.028,.055,.059)],3,12)
    # Gilded hair combs and star pins.
    for j in range(5):
        cord(h,sun,[.011,.009,.001],[(s*.08,1.897,.131),(s*(.123+j*.011),1.908+.019*j,.134),(s*(.187+.018*sin(j)),1.88+.036*j,.11)])
    for j in range(5):
        a=j*pi*.4;orb(h,red,s*.119+.024*cos(a),1.9+.027*sin(a),.134,.021,.024,.015,0,9,5)
    orb(h,gold,s*.119,1.9,.148,.013,.013,.009,1)
cord(h,0xad5652,.003,[(-.02,1.681,-.149),(0,1.677,-.151),(.02,1.681,-.149)],4)
orb(h,gold,0,1.877,.152,.083,.055,.041,1)
for j in range(17):
    u=j/8-1
    prev=None
    for l in range(19):
        t=l/18
        f=(.632-.18*u*u+.074*sin(j*5.6))
        cx=.115*u+.1*sin(6*t+u*.87)*t+.045*t*t+.041*u*sin(pi*t)
        y=1.909-t*f+.028*sin(pi*t)
        z=.14+.137*sin(1.67*t)+.032*sin(t*7+j*.77)+.044*(1-u*u)
        r=(.023+.021*sin(pi*t))*(1-t**3)+.0004
        b=mixbones('locks','tips',(t-.38)/.4)
        cur=[]
        for a in range(10):
            A=a*2*pi/10
            val=(.94+.13*cos(A)+.13*cos(3*A))*(1-.34*t+.12*cos(t*13))
            cur.append(vertex(b,(cx+r*sin(A),y,z+.65*r*cos(A)),[0xecf3ff,0xbfcbe7,0xe2e7fa,0xd6e3ff][j%4],val))
        if prev:stitch(cur,prev,3)
        prev=cur
# Bind the mesh once. Pose keys and blended bone weights survive glTF export.
mesh=bpy.data.meshes.new('SilverThread');mesh.from_pydata(verts,[],faces);mesh.update()
for m in mats:mesh.materials.append(m)
for p,i in zip(mesh.polygons,ids):p.material_index=i;p.use_smooth=(i!=2)
col=mesh.color_attributes.new(name='Dye',type='FLOAT_COLOR',domain='POINT')
for v,c in zip(col.data,colors):v.color=c
obj=bpy.data.objects.new('Warden',mesh);bpy.context.collection.objects.link(obj)
for b,entries in weights.items():
    g=obj.vertex_groups.new(name=b)
    full=[i for i,w in entries if w>.9999]
    if full:g.add(full,1,'REPLACE')
    for i,w in entries:
        if w<=.9999:g.add([i],w,'REPLACE')
mod=obj.modifiers.new('Tailoring','ARMATURE');mod.object=rig;obj.parent=rig
pb=rig.pose.bones
def turn(name,x=0,y=0,z=0):
    pb[name].rotation_quaternion=Q((0,0,1),y) @ Q((1,0,0),x) @ Q((0,-1,0),z)
def ease(t):
    t=max(0,min(1,t));return t*t*(3-2*t)
def counter_pose(name,t):
    # Start from the same neutral pose as the existing strikes. The counter
    # starts at the held block, then dips left before driving up to the right.
    pose('idle',0)
    guard=name=='guard'
    block=ease(t/.15)*(1-ease((t-.58)/.42)) if guard else 1-ease(t/.19)
    load=0 if guard else ease(t/.19)*(1-ease((t-.19)/.17))
    hit=0 if guard else ease((t-.19)/.17)*(1-ease((t-.36)/.2))
    finish=0 if guard else ease((t-.36)/.2)*(1-ease((t-.56)/.44))
    def key(ready,held,low,contact,high):
        return ready+(held-ready)*block+(low-ready)*load+(contact-ready)*hit+(high-ready)*finish
    # Let the off hand retract and the coat and hair trail the shoulder turn.
    lag=sin(pi*t)*(.14 if guard else sin((t-.19)*2*pi))
    settle=sin(2*pi*max(0,min(1,(t-.15)/.43))) if guard else 0
    pb['hips'].location=cv((key(.035,.009,-.014,.023,.054),key(-.019,-.072,-.115,-.095,-.058),key(0,-.018,.022,-.135,-.1)))
    turn('hips',0,key(-.135,-.12,-.21,.09,.28))
    turn('spine',key(-.037,-.154,-.29,-.19,-.036),key(-.134,.25,.63,.27,-.58),key(.053,-.035,.094,-.105,-.145))
    turn('head',key(-.03,.055,.17,.115,-.024),key(.25,-.12,-.39,-.29,.25))
    turn('locks',-.12*lag,.15*lag,.075+.21*lag)
    turn('tips',-.21*lag,.18*lag,-.25*lag)
    for k,s in [('R',1),('L',-1)]:
        right=k=='R'
        turn('thigh'+k,key(-.066,.116,.23,.08,.01) if right else key(.306,.554,.63,.802,.55),0,s*key(.093,.165,.23,.182,.135))
        turn('calf'+k,key(-.123,-.499,-.729,-.642,-.52) if right else key(-.287,-.656,-.88,-.886,-.603))
        turn('foot'+k,key(.168,.39,.5,.55,.5) if right else key(-.02,.1,.25,.08,.05),-s*.106,-s*.09)
        turn('coat'+k,key(-.176,-.245,-.31,-.39,-.29),-.24*lag,s*key(.026,.12,.18,.25,.19))
        turn('hem'+k,-.16*lag,-.42*lag,s*(.03+.14*lag))
        turn('silk'+k,-.21-.31*lag,.13+.34*lag,s*(.34+.15*lag))
    turn('armL',key(-.317,.14,.29,-.49,-.57),key(0,-.39,-.36,-.24,.13),key(-.403,-.49,-.58,-.88,-.75))
    turn('elbowL',key(.783,1.59,1.26,.54,.79),0,key(.216,.48,.39,.16,.13))
    turn('armR',key(-.148,.71,.87,1.48,1.57),key(0,.12,.42,-.18,-.48),key(.311,.5,.23,.15,.37))
    turn('elbowR',key(.473,1.75,1.19,.49,.87)+.06*settle,key(0,.53,.51,.13,-.16),key(-.109,-.43,-.48,-.3,-.15))
    # Direct the blade in world space so the fast cut stays synchronized
    # with impact even while the hips and shoulders counter-rotate.
    yaw=key(1.776,-1.38,-1.07,0,.94)
    pitch=key(-.378,.21,-.43,.18,.82)+.035*settle
    target=V(cv((sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))))
    orientation=Q((1,0,0,0))
    for joint in ['hips','spine','armR','elbowR','handR']:
        orientation=orientation @ pb[joint].rotation_quaternion
    pb['grip'].rotation_quaternion=orientation.inverted() @ V((0,0,1)).rotation_difference(target)
def pose(name,t):
    if name in ('guard','riposte'):return counter_pose(name,t)
    b=sin(pi*t);phase=t*2*pi
    breath=sin(phase) if name=='idle' else 0
    run=int(name=='run');leap=int(name=='jump');dodge=int(name=='dash')
    roll=b*dodge;spin=int(name=='slash3');sign=-1 if name=='slash2' else 1
    hurt=b*int(name=='hurt');dead=ease(t*1.47) if name=='dead' else 0
    cast=int(name in ['ice','fire','storm'])
    cut=int(name.startswith('slash'))
    sc=ease(t/.19)*(1-ease((t-.69)/.31))*cast
    # Left foot forward, sword side dropped back. Return to the same stance
    # on the last keys of each strike so hand and boot positions match.
    weight=1 if name=='idle' else (1-run)*(1-b)**3*(1-dead)
    brace=(1 if name=='fire' else .62)*sc*ease((t-.27)/.17)
    lift=ease(t/.24)*(1-ease((t-.81)/.19))*leap
    swing=ease((t-.115)/.445)
    slash=ease(t/.158)*(1-ease((t-.62)/.38))*cut
    twist=sign*slash*(swing*1.62-.8)
    step=run*sin(phase);gait=run*cos(phase)
    pb['hips'].location=cv((.018*step+.035*weight,.006*breath-.019*weight+run*(.036*cos(2*phase)-.06)-.087*slash-.037*sc-.066*hurt-.855*dead-.335*roll,0))
    turn('hips',-.14*lift-2*pi*dodge*ease(t)-1.52*dead,.36*twist-.135*weight+2*pi*spin*ease((t-.04)/.92),.038*step)
    turn('spine',-.037-.284*run-.18*slash+.345*hurt+sc*(.27-.43*t)-.52*roll-.187*brace,.89*twist-.266*step-.43*sc+.36*brace-.134*weight,.053*weight+.046*step-.133*twist+.095*hurt)
    turn('head',-.049*weight+.019+.236*run-.025*breath-.102*sc-.12*hurt+.15*brace,-twist*.68+.175*step+.047*breath+.25*weight,.027*breath)
    turn('locks',-.16*run+.043*breath-.066*step-.094*lift,.087*breath,.075+.108*breath+.19*twist)
    turn('tips',-.36*run-.13*step-.085*breath,.135*gait,.14*breath-.22*twist)
    for k,s in [('R',1),('L',-1)]:
        right=k=='R';up=max(0,-s*gait)
        turn('thigh'+k,s*step*.763+.28*run+(.925 if right else -.26)*lift+1.1*roll+(.49 if right else -.094)*slash+.126*sc+(-.066 if right else .306)*weight,0,s*(.052+.213*slash+.084*sc+.041*weight))
        turn('calf'+k,-.042-.324*run-1.09*up-.66*lift-1.56*roll-(.641 if right else .12)*slash-.2*sc-(.081 if right else .245)*weight)
        turn('foot'+k,.024+.351*run-.262*up+.17*lift+(.144 if right else -.044)*weight,-s*.106*weight,-s*.09*weight)
        turn('coat'+k,-.052-.124*weight-.35*run-.094*s*step-.19*lift-.054*breath-.198*slash-.17*dead,-.25*twist,s*(.026+.11*run+.166*slash+.022*breath))
        turn('hem'+k,-.32*run+.123*s*gait-.1*lift-.074*breath,-.36*twist,s*(.03+.13*sc+.069*breath))
        turn('silk'+k,-.21-.54*run-.13*breath-.17*sc,.13+.2*twist,s*(.34+.22*run+.115*breath+.16*sc))
        reach=(2.43 if name=='storm' else 1.55 if name=='ice' else 2.02)
        turn('arm'+k,-.067-(.081 if right else .25)*weight-.705*s*step+(1.15 if right else -.49)*slash+(.56 if right else reach)*sc-(.24 if right else .339)*brace+.858*roll-.56*hurt,
             .55*twist if right else .26*sc,s*(.206+(.105 if right else .197)*weight+.031*breath+.3*lift+.115*run+.38*slash+.35*sc+.25*dead))
        turn('elbow'+k,.183+(.29 if right else .6)*weight+.581*run+.354*lift+.62*roll+(.19 if right else .48)*slash+.257*sc,0,s*(.018-(.127 if right else .343)*weight))
        turn('hand'+k,.062*breath,0,0)
    # Counter-rotate the wrist to preserve a deliberate blade arc during the three strikes.
    v=V((1,-.536+.26*run+.05*breath+.115*weight,.194+run+.16*weight))
    if cut:
        a=sign*(1.59-3.24*swing)
        v=v.lerp(V((sin(a),sign*(.65-1.26*swing),-cos(a))),slash)
    if cast:v=v.lerp(V((.4,1.26 if name=='storm' else .48,-.53)),sc)
    orientation=Q((1,0,0,0))
    for key in ['spine','armR','elbowR','handR']:orientation=orientation @ pb[key].rotation_quaternion
    pb['grip'].rotation_quaternion=orientation.inverted() @ V((0,0,1)).rotation_difference(V(cv(v)).normalized())
adata=rig.animation_data_create()
for name,length in [('idle',72),('run',15),('jump',22),('dash',10),('slash1',12),('slash2',14),('slash3',18),('ice',14),('fire',16),('storm',21),('hurt',8),('dead',26),('guard',17),('riposte',19)]:
    act=bpy.data.actions.new(name);adata.action=act
    for i in range(length+1):
        pose(name,i/length)
        for b in pb:
            b.keyframe_insert(data_path='rotation_quaternion',frame=i,group=b.name)
        pb['hips'].keyframe_insert(data_path='location',frame=i,group='hips')
    track=adata.nla_tracks.new();track.name=name;track.strips.new(name,0,act);track.mute=True
    adata.action=None
for b in pb:b.rotation_quaternion=Q((1,0,0,0));b.location=(0,0,0)
scene.frame_start=0;scene.frame_end=72;scene.frame_set(0)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'warden.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'warden.glb'),export_format='GLB',export_yup=True,export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_anim_single_armature=True,export_optimize_animation_size=True)
print('WARDEN',len(verts),len(faces))

