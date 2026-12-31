import {motionLayer} from './motion.js'
import {heroPose64} from './hero-poses64.js'
import {createLocomotion} from './animation-controller.js'
import {footIK} from './foot-ik.js'
import {createSecondaryMotion} from './secondary-motion.js'
import * as T from 'three'
import {Form,group,vec,glow,stain} from './art.js'
import {sin,cos,clamp,PI,hypot} from './world.js'
const ink=0x231b31,coat=0x147b82,pale=0xffebc6,fur=0xe0914a,tan=0x673129,red=0xf34539,gold=0xffbc48,mid=0x223359
const sat=x=>clamp(x,0,1),ease=x=>sat(x)**2*(3-2*sat(x)),tau=PI*2
// Snow receives contact shadows directly. Keep the old decal on other surfaces.
function shadowScale(p,surface){
 if(p.carve?.roof||surface==='ice'||surface==='roof'||surface==='water')return 1
 const slope=Math.abs(p.carve?.slope||p.motion?.slope||0)
 return .35*(1-ease((slope-.024)/.065))
}
const yaxis=vec(0,1,0),v=vec(0,0,0),d=vec(0,0,0),knee=vec(0,0,0)
function pivot(parent,x=0,y=0,z=0){
 const b=new T.Bone();b.position.set(x,y,z);parent.add(b);return b
}
function bone(parent,w,c,trim){
 const joint=pivot(parent),b=new Form()
 b.cone(0,.46,0,w,1,c,10,.84).oval(0,.08,0,w,.28,w,c)
 if(trim)b.cone(0,.795,0,w*1.06,.19,trim,10,1)
 b.mesh(joint)
 return joint
}
function join(b,a,c){
 b.position.copy(a);v.subVectors(c,a);b.scale.y=v.length()
 b.quaternion.setFromUnitVectors(yaxis,v.normalize())
}
// Place the foot or hand first. The pole selects which side of the limb the joint bends toward.
function joint(pair,start,end,pole,len){
 d.subVectors(end,start)
 const dist=Math.max(.001,d.length())
 d.divideScalar(dist)
 pole.addScaledVector(d,-d.dot(pole)).normalize()
 knee.lerpVectors(start,end,.5).addScaledVector(pole,Math.sqrt(Math.max(.001,len*len-dist*dist*.25)))
 join(pair[0],start,knee);join(pair[1],knee,end)
}
const inkEye=0x25192b
function face(head,species='cat'){
 const f=species==='fox'?0xe06b30:species==='bunny'?0xffe6d9:species==='puppy'?0x97522a:species==='kitty'?0xebe8f2:fur
 const cream=species==='kitty'?0xfffaf5:pale
 const h=new Form(),eyes=[],ears=[]
 h.oval(0,.062,0,.575,.5,.5,f,0,25)
 h.oval(0,-.066,.11,.59,.331,.427,cream,0,22)
 for(const s of [-1,1]){
   const ear=group(head,s*.36,.33,-.026);ears.push(ear)
   const e=new Form()
   if(species==='bunny')e.oval(.07*s,.31,0,.146,.498,.114,cream,[0,0,-s*.21]).oval(.07*s,.33,.038,.103,.339,.091,0xf09899,[0,0,-s*.21])
   else if(species==='puppy')e.oval(.167*s,-.22,.002,.17,.333,.236,0x5a2925,[.04,0,.3*s])
   else{
     e.cone(.056*s,.145,-.015,.258,.561,species==='cat'?tan:f,4,.07,[.04,.772,-s*.35])
     e.cone(.058*s,.145,.045,.244,.512,f,4,.06,[.05,.772,-s*.35])
     e.cone(.062*s,.147,.121,.148,.332,0xff988b,4,.075,[.08,.757,-s*.35])
   }
   e.mesh(ear)
   if(species==='cat'||species==='kitty'){
     for(let i=0;i<3;i++)h.oval(s*(.497-i*.022),.009+i*.085,.214,.11,.026,.123,species==='cat'?tan:0xa992ad,[.04,-s*.51,s*.3])
     for(let j=0;j<2;j++)h.oval(.35*s,.058+.129*j,-.336,.169,.038,.06,species==='cat'?tan:0xbca4b2,[.28,s*.84,-s*.1])
   }
   const eye=group(head,s*.236,.061,.454)
   eye.rotation.y=s*.38;eyes.push(eye)
   new Form().oval(0,0,0,.122,.158,.058,inkEye,0,18).oval(0,-.022,.023,.103,.126,.051,0x27979a,0,17).oval(0,.018,.043,.083,.119,.041,0x16182b,0,16).mesh(eye)
   new Form().oval(-.031,.064,.079,.036,.041,.019,0xffffff).oval(.043,-.063,.074,.017,.017,.01,0xafffff).mesh(eye,'glow')
   h.oval(.226*s,.243,.416,.095,.019,.025,tan,[.22,.38*s,s*.21])
   h.oval(.38*s,-.069,.427,.077,.036,.029,0xff9b8c,[.07,.61*s,0])
   h.oval(.076*s,-.097,.508,.108,.075,.069,cream)
   h.stick([0,-.104,.577],[.046*s,-.132,.566],.011,ink,.76,6)
   h.stick([.046*s,-.132,.566],[.087*s,-.115,.565],.008,ink,.62,6)
   if(species!=='puppy')for(let j=0;j<2;j++)h.stick([.297*s,-.115-j*.047,.455],[.683*s,-.098-j*.117,.42],.01,0x502a32,.45,5)
 }
 h.oval(0,-.056,.561,.054,.037,.035,ink)
 if(species==='cat')for(let i=-1;i<=1;i++){
   h.oval(i*.154,.439,.258,.051,.054,.184,tan,[.82,i*.26,0])
   h.oval(i*.145,.302,-.362,.058,.185,.046,tan,[-.61,-i*.26,0])
 }
 h.mesh(head)
 return {eyes,ears}
}
function jacket(body,color=coat,neck=red){
 const b=new Form()
 b.oval(0,.22,0,.337,.395,.279,color,0,16)
 b.cone(0,.067,0,.402,.427,mid,16,.731).cone(0,-.111,0,.408,.043,gold,16,.99)
 b.oval(0,.318,.224,.176,.222,.078,pale)
 b.cone(0,.122,0,.365,.091,0x542f28,16,.98)
 b.box(0,.125,.366,.149,.125,.052,gold).box(0,.125,.384,.096,.081,.037,mid)
 for(const s of [-1,1]){
   b.stick([.25*s,.433,.119],[.035*s,.19,.308],.026,gold)
   b.oval(s*.31,.41,0,.14,.098,.189,gold)
   b.oval(s*.31,.427,0,.135,.087,.182,color)
 }
 b.oval(0,.498,0,.438,.148,.376,neck,0,18).oval(0,.439,.319,.12,.096,.069,gold)
 b.oval(0,.44,.374,.081,.075,.035,0x36e5ff)
 b.oval(.28,.471,-.206,.13,.128,.112,neck)
 b.mesh(body)
}
function sword(parent){
 const pivot=group(parent)
 const blade=new Form()
 blade.stick([0,-.31,0],[0,.242,0],.047,mid,.91)
 for(let j=0;j<5;j++)blade.cone(0,-.18+j*.072,0,.05,.018,gold,8,1)
 blade.rock(0,-.299,0,.072,.102,.064,gold,0,1)
 for(const s of [-1,1]){
   blade.stick([0,.162,0],[s*.231,.265,0],.064,gold,.65)
   blade.stick([s*.221,.251,0],[s*.264,.392,0],.044,gold,.03)
 }
 blade.cone(0,.733,0,.128,1.049,0x387aae,4,.63,.785).cone(0,1.37,0,.082,.24,pale,4,.012,.785)
 blade.rock(0,.176,0,.148,.147,.095,gold)
 const steel=group(pivot)
 blade.mesh(steel)
 const core=new Form()
 for(const s of [-1,1]){
    core.rock(0,.187,s*.078,.078,.09,.041,0x7fffff)
    core.stick([s*.089,.236,0],[s*.054,1.254,0],.024,0xe4ffff,.72)
    core.stick([0,.31,s*.092],[0,1.36,s*.032],.036,0x5be4ff,.37)
 }
 core.mesh(steel,'glow')
 // All blades share the same guard and tip anchors, keeping the trail on the cutting edge.
 const rime=group(pivot),ember=group(pivot)
 for(const [mount,heavy] of [[rime,false],[ember,true]]){
   const h=new Form(),runes=new Form(),edge=heavy?0xff7624:0x7af6ff
   h.stick([0,-.33,0],[0,.2,0],.052,tan)
    .rock(0,-.3,0,.08,.12,.08,gold).rock(0,.2,0,.13,.15,.13,gold)
    .cone(0,.79,0,heavy?.23:.086,1.12,heavy?0x781f2b:0x1770af,4,heavy?.7:.42)
    .cone(0,1.42,0,heavy?.16:.04,.16,edge,4,.01)
   for(const s of [-1,1]){
     h.stick([0,.19,0],[s*.31,.22,0],.069,gold,.59)
     runes.stick([s*.28,.21,0],[s*(heavy?.29:.18),heavy?.51:.57,0],.071,edge,.02,4)
     runes.stick([s*(heavy?.226:.088),.26,0],[s*(heavy?.16:.04),1.35,0],.035,edge,.53)
     for(let i=0;i<3;i++)runes.rock(0,.39+.195*i,s*(heavy?.21-.011*i:.08-.008*i),.043,.075,.025,edge)
   }
   h.mesh(mount);runes.mesh(mount,'glow')
   mount.visible=false
 }
 const gleam=glow(pivot,0,1.37,0,.517,0x1efaff,.93)
 return {pivot,gleam,variants:{steel,rime,ember},tip:group(pivot,0,1.5,0),guard:group(pivot,0,.21,0)}
}
function winterClothes(body,head,legs,scarf,blade){
 const hat=new Form().oval(0,.46,-.04,.535,.307,.485,0xdb4d37,0,20)
  .oval(0,.352,-.035,.59,.119,.529,pale,0,20).oval(0,.793,-.078,.137,.14,.135,pale)
  .rock(0,.402,-.554,.085,.096,.043,gold).mesh(head)
 const collar=new Form().oval(0,.495,0,.455,.163,.399,0x1dbab9,0,18)
  .oval(.28,.471,-.206,.145,.145,.135,0x1dbab9).mesh(body)
 const boots=legs.map(({paw})=>new Form()
  .oval(0,.035,.05,.151,.133,.207,0x325173)
  .cone(0,.167,0,.151,.1,gold,10,1)
  .box(0,-.058,.054,.235,.087,.345,0x171932)
  .box(0,.027,.244,.15,.07,.045,gold).mesh(paw))
 const cloak=group(body,0,.456,-.274),cloth=new Form()
 for(let i=-3;i<=3;i++){
  const x=i*.103,z=-.08*cos(i*.465)
  cloth.box(x,-.34,z,.112,.69,.074,Math.abs(i)===3?0x694395:0x473085)
   .box(x,-.67,z,.112,.04,.082,gold)
 }
 cloth.rock(0,-.27,-.127,.113,.165,.028,gold).rock(0,-.27,-.145,.076,.11,.028,0x73efff).mesh(cloak)
 const equip=gear=>{
  hat.visible=!!gear.hat;cloak.visible=!!gear.cloak;collar.visible=!!gear.scarf
  for(const boot of boots)boot.visible=!!gear.boots
  const color=new T.Color(gear.scarf?0x1dbab9:red)
  scarf.forEach((part,i)=>{
   if(i===9)return
   const attr=part.children[0].geometry.attributes.color
   for(let j=0;j<attr.count;j++)attr.setXYZ(j,color.r,color.g,color.b)
   attr.needsUpdate=true
  })
  for(const [id,model] of Object.entries(blade.variants))model.visible=gear.weapon===id
  blade.gleam.material.color.set(gear.weapon==='ember'?0xff7219:0x1efaff)
  blade.style=gear.weapon
 }
 equip({weapon:'steel'})
 return {equip,cloak,hat}
}
function trail(scene){
 const count=17,idx=[],geom=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(count*6),3),colors=new T.BufferAttribute(new Float32Array(count*6),3)
 for(let i=0;i<count-1;i++)idx.push(2*i,2*i+1,2*i+2,2*i+2,2*i+1,2*i+3)
 geom.setAttribute('position',pos);geom.setAttribute('color',colors);geom.setIndex(idx)
 const o=new T.Mesh(geom,new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}))
 o.frustumCulled=false;o.renderOrder=6;scene.add(o)
 let points=[]
 return (blade,t,on,finisher)=>{
    if(on){
      const p=blade.tip.getWorldPosition(vec()),q=blade.guard.getWorldPosition(vec())
      if(points[0]&&p.distanceTo(points[0].p)>3.1)points=[]
      points.unshift({p,q,t,finisher})
    }
    points=points.filter(a=>t-a.t<.118&&t>=a.t).slice(0,count)
    o.visible=points.length>1
    if(!o.visible)return
    for(let i=0;i<points.length;i++){
      const {p,q,t:time,finisher:f}=points[i],alpha=(1-(t-time)/.118)**1.18
      pos.setXYZ(i*2,p.x,p.y,p.z);pos.setXYZ(i*2+1,q.x,q.y,q.z)
      const hot=f||blade.style==='ember'
      colors.setXYZ(i*2,alpha*(hot?1.4:.19),alpha*(hot?.71:1.1),alpha*(hot?.24:1.21));colors.setXYZ(i*2+1,.02*alpha,.07*alpha,.12*alpha)
    }
    geom.setDrawRange(0,(points.length-1)*6);colors.needsUpdate=pos.needsUpdate=true
 }
}
export function hero(scene){
 const root=group(scene),body=pivot(root),head=pivot(body,0,.935,.029),sample=motionLayer()
 const {eyes,ears}=face(head);jacket(body)
 const legs=[],arms=[],tail=[],scarf=[]
 for(const s of [-1,1]){
    const paw=group(root),hand=group(root)
    new Form().oval(0,.009,.048,.133,.124,.194,0x492c35).oval(0,.075,.043,.139,.099,.168,0x8d4f35)
    .cone(0,.142,0,.139,.098,pale,10,1).oval(0,-.037,.039,.132,.065,.195,0x301b32).mesh(paw)
    new Form().oval(0,0,0,.117,.109,.126,pale).mesh(hand)
    legs.push({paw,bones:[bone(root,.124,mid),bone(root,.11,0x51353d)]})
    arms.push({hand,bones:[bone(root,.124,coat),bone(root,.115,mid,gold)]})
 }
 const blade=sword(arms[1].hand),trace=trail(scene)
 for(let i=0;i<11;i++){
    const m=group(i?tail[i-1]:body,i?0:-.21,i?0:.12,i?-.102:-.236)
    const r=.091+.014*sin(PI*i/10)
    new Form().oval(0,0,-.051,r,r,.11,i===10?pale:i%3===2?tan:fur,0,10).mesh(m)
    tail.push(m)
    const bit=group(i?scarf[i-1]:body,i?0:.26,i?0:.485,i?-.134:-.206)
    new Form().box(0,0,-.066,.225,.036,.155,i===9?gold:red).mesh(bit)
    scarf.push(bit)
 }
 const {equip,cloak,hat}=winterClothes(body,head,legs,scarf,blade)
 const secondary=createSecondaryMotion({tail,scarf,cloak,blade,ears,hat,body,root,head})
 const locomotion=createLocomotion()
 const boot=[vec(),vec()],shadow=stain(scene,0x271736,1.75,.8)
 let run=0,yaw=0,phase=0,stop=0,turn=0,prevUser=null
 function animateMovement(g,t,dt,frame){
   const p=g.p,m=p.motion,roll=m.state==='roll',stand=m.grounded&&!roll&&!frame.reaching
   const y=g.height(p),base=g.ground?.(p)??y
   const solver=stand&&p.footing?.height&&m.surface!=='water'?
     footIK(p.footing.height,p.x,p.z,y,yaw,frame):null
   const slope=clamp(m.slope||0,-.64,.64),lean=frame[2]
   const blink=sat(1-Math.abs((t+1.13)%3.11-1.56)*16)
   root.position.set(p.x,y,p.z);root.scale.setScalar(.95)
   root.rotation.set(0,yaw,0,'YXZ')
   body.position.set(frame[19],frame[0]+(solver?.hip||0),frame[1])
   body.rotation.set(lean,frame[3],frame[4],'YXZ')
   head.rotation.set(-.19-.54*lean-.14*slope+.032*sin(3.5*t),-.62*frame[3]+.13*turn+
    (m.state==='idle'?.25*sin(t*1.25):0),-.32*frame[4]+.031*sin(t*2))
   if(roll){
    // Spin about the crouched centre of mass, never the character's feet.
    const f=sat((frame.progress-.09)/.78),a=tau*ease(f)
    const pivot=vec(0,.73,.36),centre=pivot.clone().applyAxisAngle(yaxis,yaw)
    root.rotateX(a);root.rotateZ(.14*sin(a))
    root.position.addScaledVector(centre.sub(pivot.applyQuaternion(root.quaternion)),.95)
    head.rotation.x=.55*sin(PI*f)
    const h=head.position.clone().applyQuaternion(body.quaternion).add(body.position)
    const dy=h.applyQuaternion(root.quaternion).y*.95
    root.position.y=Math.max(root.position.y,y+.54-dy)
   }
   for(let i=0;i<2;i++){
    const side=i?1:-1,sole=i?solver?.right:solver?.left
    ears[i].rotation.set(-.24*run+.056*sin(4*t+i)-.11*lean,0,side*(-.05+.039*sin(t*3+i)))
    eyes[i].scale.y=1-.92*Math.max(blink,m.state==='slam'?.95:0)
    const paw=legs[i].paw,f=13+3*i
    const lift=sat((frame[f+1]-.104)/.29)
    const deep=p.footing?.depth||0
    paw.position.set(frame[f],frame[f+1]+(sole?.y||0)+lift*deep*.12,frame[f+2])
    paw.rotation.set((sole?.pitch||0)-.52*lift,.14*side,sole?.bank||0)
    const hip=vec(side*.165,.046,0).applyQuaternion(body.quaternion).add(body.position)
    joint(legs[i].bones,hip,paw.position,vec(side*.41,0,1),.292)
    const origin=vec(side*.308,.419,.034).applyQuaternion(body.quaternion).add(body.position)
    const hand=arms[i].hand.position,j=i?5:8
    hand.set(frame[j],frame[j+1]+(solver?.hip||0),frame[j+2])
    hand.sub(origin).clampLength(0,frame.reaching?.735:.6).add(origin)
    joint(arms[i].bones,origin,hand,vec(side*.68,-1,-1),.289)
   }
   blade.pivot.visible=!frame.stow
   const az=.98+.85*run+.078*sin(t*2.6),el=.56+.09*run*sin(phase)
   blade.pivot.quaternion.setFromUnitVectors(yaxis,vec(sin(az)*cos(el),sin(el),cos(az)*cos(el)))
   blade.gleam.material.opacity=.15+.11*sin(t*5)
   shadow.position.set(p.x,base+.025,p.z)
   shadow.material.opacity=.71*shadowScale(p,m.surface)/(1+Math.max(0,y-base)*1.22)
   shadow.scale.set(1.87,1,1.39);shadow.renderOrder=-15
 }
 function update(g,t,dt){
    const p=g.p,m=p.action,k=m?.k,attack=!!m,moving=hypot(p.vx,p.vz),dash=k===' ',melee=k==='j'
    blade.pivot.visible=!p.carve
    cloak.rotation.x=.42+.67*sat((p.carve?.speed||moving)/10)+.08*sin(t*6)
    cloak.rotation.z=.08*cos(t*4)+turn*.17
    if(p.carve){
      arms[0].hand.scale.setScalar(1)
      locomotion(null)
      const q=p.carve,e=q.edge,air=sat(q.air),speed=sat(q.speed/13),grab=sat(q.grab||0),bend=.075*speed+.108*q.charge+.09*q.tuck+.122*q.land+.06*air
      // Local +X follows the board nose. Sweep out past the leading shoulder.
      const slash=air?0:sat(q.slash||0),cut=ease((slash-.12)/.58)
      const reach=ease(slash/.18)*(1-ease((slash-.71)/.29)),twist=(.26-.57*cut)*reach
      blade.pivot.visible=slash>0
      if(slash){
       const arc=-1.2+2.35*cut,lift=.49-.62*cut+.25*cut*(1-reach)
       blade.pivot.quaternion.setFromUnitVectors(yaxis,vec(cos(arc)*cos(lift),sin(lift),sin(arc)*cos(lift)))
       blade.gleam.material.opacity=.22+.76*reach
      }
      root.position.copy(q.mount.position);root.quaternion.copy(q.mount.quaternion);root.rotateY(-PI/2);root.scale.setScalar(.95)
      root.translateY(.119)
      body.position.set(.046+.064*q.tuck+.12*grab,.536-bend-.14*grab,-e*.065+.08*grab)
      body.rotation.set(.16+.29*q.tuck+.04*e+.62*grab,.56-e*.15+twist,-.08-.12*q.tuck+.13*air-.62*grab,'YXZ')
      head.rotation.set(-.22-.17*q.tuck,.88+e*.19-.48*q.brake-twist*.8,.08+e*.16)
      for(let i=0;i<2;i++){
       const d=i?1:-1,foot=legs[i].paw.position
       foot.set(.37*d,.106,0);legs[i].paw.rotation.set(0,d*.28,0)
       joint(legs[i].bones,vec(.18*d,body.position.y+.034,body.position.z),foot,vec(d*.51,0,1),.292)
       const origin=vec(d*.308,.419,.034).applyQuaternion(body.quaternion).add(body.position),hand=arms[i].hand.position
       hand.set(d*(.69-.17*q.tuck-.13*q.charge),body.position.y+.26+d*e*.23+.27*air+.05*sin(t*5+i)-.09*q.tuck,-.16*d+.19-.28*e)
       if(i&&reach){
        hand.lerp(vec(.74+.12*sin(PI*cut),body.position.y+.55-.27*cut,-.48+.76*cut),reach)
        hand.sub(origin).clampLength(0,.6).add(origin)
       }
       if(grab&&i)hand.lerp(vec(.64,-.045,.23),grab)
       joint(arms[i].bones,origin,hand,vec(d*.5,-1,-.4),.289)
       ears[i].rotation.set(-.16-.31*speed+.07*sin(t*12+i),0,-.06*d)
       eyes[i].scale.y=.98-.84*Math.max(0,1-Math.abs(t%3-1.5)*15)
      }
      for(let i=0;i<11;i++){
       const flap=sin(t*11-i*.61)
       tail[i].rotation.set(i?.04*flap:.14,i?.064*cos(t*5-i*.4):.75+e*.31,0)
       scarf[i].rotation.set(i?.067*flap:-.36+.46*speed,i?.043*cos(t*7-i*.64):.87+e*.24,.075*flap)
      }
      shadow.position.set(p.x,g.height(p)-.06,p.z);shadow.rotation.z=q.slope;shadow.scale.set(2.2,1,1.3);shadow.material.opacity=(.58-.34*air)*shadowScale(p,q.surface)
      secondary({p,t,dt,yaw:p.face,turn:q.edge,moving:q.speed,windX:g.windX,windZ:g.windZ})
      trace(blade,t,slash>.15&&slash<.73,false)
      prevUser=null;return
    }
    shadow.rotation.z=0;root.rotation.set(0,0,0,'XYZ')
    if(prevUser!==p){prevUser=p;yaw=p.face;phase=run=turn=0}
    const facing=Math.atan2(sin(p.face-yaw),cos(p.face-yaw))
    const tw=facing*(1-Math.exp(-(attack?37:18)*dt))
    yaw+=tw
    turn+=(clamp(facing,-1.32,1.32)-turn)*(1-Math.exp(-dt*14))
    const footing=p.footing,sit=footing?.sit||0,flail=footing?.flail||0,push=footing?.push||0
    const surface=g.surface(p),movingFast=sat(moving/5.6),slip=surface==='ice'||footing?.ice>.55,wade=surface==='water'
    const next=p.fallen?0:movingFast*(slip?.36:wade?.67:1)*(attack?.32:1)
    stop=stop*Math.exp(-14*dt)+Math.max(0,run-next)*dt*6
    run+=(next-run)*(1-Math.exp(-dt*17))
    const velYaw=Math.atan2(p.vx,p.vz)
    const stride=clamp(moving,0,8.31)*dt*(slip?1.57:wade?1.98:2.68)
    phase+=stride
    const motion=sin(phase),pulse=sin(phase*2-.68),breath=sin(t*3.55)
    const u=m?m.age/m.duration:0,contact=m?m.age/m.hit:0
    const prep=m&&!dash?ease(contact*1.75)*(1-ease((contact-.61)*2.42)):0
    const strike=m&&!dash?ease((contact-.47)*1.92)*(1-ease((m.age-m.hit-.042)/(m.duration-m.hit-.042))):0
    const swoop=dash?sin(PI*sat(u)):0
    const flinch=sat(p.flash/.13),fin=melee&&(m.move?['heavy','execute','whirl'].includes(m.move):m.combo===2),sign=melee&&m.combo===1?-1:1
    // Keep the legacy sampler warm, but never index its three baked cuts
    // with the new combo indices. Its spring still drives the scarf and tail.
    const combat=heroPose64(p)
    const base=sample(combat||m?.move?null:m,dt,moving,turn,combat?0:p.flash)
    const pose=combat||base,mix=pose.weight
    if(combat)pose.lag+=base.lag
    const fist=pose.fist||0
    arms[0].hand.scale.set(1+.32*fist,1+.22*fist,1-.19*fist)
    const active=!attack&&!p.fallen&&!p.roll&&!p.down&&mix<.02&&p.motion
    const frame=locomotion(active,dt,phase,velYaw-yaw,run)
    if(frame){
      if(frame.reaching)yaw=p.face
      animateMovement(g,t,dt,frame)
    }else{
    const thrust=!combat&&melee&&blade.style==='rime'&&!fin&&!m.heavy?strike:0
    const sweep=!combat&&melee&&blade.style==='ember'&&!fin&&!m.heavy?mix:0
    const twist=pose[3]+.3*sweep*sign*sin((u-.25)*PI)
    const rollCurl=p.roll?sin(PI*p.roll/.39):0
    const centerY=pose[0]-.19*rollCurl+.073*run*(pulse+.66)+breath*.014-.16*swoop-stop*.14-.31*sit-.065*push
    const heading=yaw+(pose.spin||0)
    root.position.set(p.x,g.height(p)+p.air+(pose.lift||0),p.z)
    root.rotation.y=heading;if(p.roll){let u=1-p.roll/.39;root.rotation.x=PI*2*ease(u);root.rotation.z=.36*sin(PI*u);root.position.y+=.91*(1-cos(root.rotation.x))}else if(p.down){root.rotation.x=-1.37*sat(p.down*5);root.position.y+=.28*sat(p.down*5)}
    root.scale.setScalar(.95)
    body.position.set(.035*run*motion+pose[19],centerY,.082*run+pose[1])
    body.rotation.set(pose[2]+.226*run+.62*swoop-.11*flinch+(wade?.17:0),twist-.165*motion*run,.072*motion*run-.255*turn-.23*swoop+pose[4],'YXZ')
    head.rotation.set(-.217+.038*breath-.184*run-.58*pose[2]-.28*swoop,-twist*.65+.088*sin(t*1.6)*(1-run)+turn*.29,.04*sin(t*2.21)+.14*turn+.09*flinch)
    head.rotation.x+=pose.gaze||0
    if(p.fallen){
      body.rotation.x+=-.62*sit-.33*flail+.68*push
      body.rotation.z+=footing.side*(.24*flail+.09*sit)
      head.rotation.x+=.42*sit-.27*push
    }
    // Sample each planted sole in world space before solving its knee.
    const ground=footing?.height&&!p.air&&!wade?footing.height:null
    const floor=ground?ground(p.x,p.z):0,cy=cos(heading),sy=sin(heading)
    const blink=Math.max(0,1-Math.abs((t+1.13)%3.11-1.56)*16)
    for(let i=0;i<2;i++){
        const s=i?1:-1
        ears[i].rotation.x=-.28*run+.077*sin(4*t+i)+.23*prep-.37*flinch-.25*swoop
        ears[i].rotation.z=s*(.046*sin(t*3+i*2)-.06-.269*flinch)
        eyes[i].scale.y=1-.914*Math.max(blink,flinch*.78,flail)
        const a=phase+i*PI,q=cos(a),lift=Math.max(0,sin(a))
        const lateral=(s*(.198+prep*.085+strike*.095+swoop*.091))
        const fwd=-q*.423*run+s*.123*rollCurl,side=sin(velYaw-yaw)*fwd
        const pitch=run*(.38*Math.max(0,q)-.94*lift)
        const foot=boot[i].set(lateral+side,.104+lift*run*.284+Math.max(0,s*.109)*swoop,cos(velYaw-yaw)*fwd+s*(strike*.265-prep*.145)*sign+s*swoop*.39)
        if(pose.plant){
          const j=13+3*i
          foot.lerp(vec(pose[j],pose[j+1],pose[j+2]),pose.plant*(1-.35*run))
        }
        foot.z+=sit*(.47+s*.04)-push*.07
        foot.y+=flail*(.16+s*.06)+lift*run*(footing?.depth||0)*.14
        let slope=0
        if(ground){
          const x=p.x+.95*(foot.x*cy+foot.z*sy),z=p.z+.95*(foot.z*cy-foot.x*sy)
          const toe=ground(x+.13*sy,z+.13*cy),heel=ground(x-.13*sy,z-.13*cy)
          foot.y+=clamp(((toe+heel)*.5-floor)/.95,-.11,.15)
          slope=clamp(Math.atan2(heel-toe,.26),-.43,.43)*(1-lift*run)
        }
        legs[i].paw.position.copy(foot)
        legs[i].paw.rotation.set(pitch+slope-.71*sit,s*.154+twist*.35,0)
        joint(legs[i].bones,vec(s*.165+pose[19],centerY+.046,body.position.z),foot,vec(s*.41,0,1),.292)
        const origin=vec(s*.308,.419,.034).applyQuaternion(body.quaternion).add(body.position)
        const hand=arms[i].hand.position
        hand.set((.46-.22*rollCurl+(wade?.09:0))*s,.718+run*.112+.028*breath,.256+.296*run*q+.22*rollCurl)
        const j=i?5:8
        hand.lerp(vec(pose[j],pose[j+1],pose[j+2]),mix)
        if(i&&thrust)hand.lerp(vec(.18,.97,.78),thrust)
        hand.lerp(vec(s*.49,.128,-.26),sit)
        hand.lerp(vec(s*.71,1.08,.16),flail)
        hand.lerp(vec(s*.39,.19,.33),push)
        hand.sub(origin).clampLength(0,.59).add(origin)
        joint(arms[i].bones,origin,hand,vec(s*.68,-1,-1),.289)
    }
    let az=.98+.1*breath+.97*run,el=.52+.067*sin(t*2.41)+.13*run*motion
    if(dash){az+=swoop*1.37;el-=swoop*.43}
    az+=(pose[11]-az)*mix;el+=(pose[12]-el)*mix
    az*=1-thrust;el*=1-thrust
    az+=sweep*.47*sign*sin((contact-1)*PI*.73);el*=1-.76*sweep
    az+=(1.48-az)*sit
    el+=.29*flail
    blade.pivot.quaternion.setFromUnitVectors(yaxis,vec(sin(az)*cos(el),sin(el),cos(az)*cos(el)))
    blade.gleam.material.opacity=.52+(m?.charging?m.charge*.7:0)+strike*.91+.17*sin(t*5.1)
    shadow.position.set(p.x,(g.ground?.(p)??g.height(p))+.025,p.z);shadow.material.opacity=(.71-.21*swoop)*shadowScale(p,surface)
    shadow.scale.set(1.87,1,1.39);shadow.renderOrder=-15
    }
    for(let i=0;i<11;i++){
        const flow=sin(t*7.6-i*.6+phase*.085)
        tail[i].rotation.set(i?.072+.058*sin(t*4-i*.54):-.16+.168*sin(t*2),i?.075*sin(t*4-i*.43):.728+.228*sin(t*3)+turn*.4-pose.lag*.68,0)
        scarf[i].rotation.set(i?.076*flow:.106-.515*(1-run)+.11*flow-.16*strike,i?.054*cos(t*5.86-i*.72):-.72-turn*.51+pose.lag*.93,.118*flow)
    }
    secondary({p,t,dt,yaw,turn,moving,windX:g.windX,windZ:g.windZ})
    const spinning=!!pose.spin,cut=melee||k==='u'||k==='f'
    trace(blade,t,cut&&!m.charging&&m.age>(spinning?.15*m.hit:m.hit-.075)&&m.age<m.hit+(spinning?.22:.109),fin||k==='f')
    return {phase,run,foot:legs[cos(phase)>0?0:1].paw}
 }
 return {root,update,blade,body,head,legs,arms,equip}
}
export function villager(scene,n){
 const root=group(scene),body=group(root),head=group(body,0,.91,.07)
 const {eyes,ears}=face(head,n.id)
 const [color,wrap]={bunny:[0xb7425a,0xffad71],kitty:[0x7555bf,0xff873d],puppy:[0x235188,0xeba52c],fox:[0x29836d,0xffc55f]}[n.id]
 jacket(body,color,wrap)
 const trim=new Form()
 if(n.id==='puppy'||n.id==='kitty'&&n.phase<3.2){
    trim.oval(0,.411,-.058,.548,.302,.463,color,0,18)
    trim.oval(0,.343,-.032,.593,.112,.509,wrap,0,17)
    trim.oval(.062,.761,-.089,.138,.139,.144,pale)
    trim.oval(-.247,.368,.418,.096,.074,.072,gold)
 }else if(n.id==='bunny'){
    for(const s of [-1,1])trim.oval(-.322+s*.12,.369,.185,.136,.118,.094,color,[0,.043,s*.311])
    trim.oval(-.322,.359,.262,.088,.073,.064,gold)
 }else{
    trim.oval(-.391,.409,.13,.126,.096,.131,wrap)
    trim.oval(-.459,.43,.166,.059,.093,.076,gold)
 }
 trim.mesh(head)
 const arms=[],feet=[]
 for(const s of [-1,1]){
   const hand=group(body,s*.324,.331,0),boot=group(body,s*.18,0,0)
   new Form().oval(.095*s,-.116,.061,.13,.221,.152,color).oval(.13*s,-.271,.146,.132,.131,.141,pale).mesh(hand)
   new Form().oval(0,-.162,0,.139,.221,.135,ink).oval(0,-.304,.066,.151,.124,.199,0x633827).mesh(boot)
   arms.push(hand);feet.push(boot)
 }
 root.scale.setScalar(n.h/2)
 const shade=stain(root,0x342044,1.68,.58);shade.position.y=.043
 return (t,p)=>{
    if(n.walk)n.walk(t,n)
    root.visible=Math.abs(n.x-p.x)<21&&Math.abs(n.z-p.z)<26
    if(!root.visible)return
    const d=hypot(p.x-n.x,p.z-n.z),a=t*.84+n.phase,x=n.walk?n.x:n.x+.412*sin(a),z=n.walk?n.z:n.z+.18*sin(a*2)
    root.position.set(x,n.y||0,z);root.rotation.y=n.walk&&n.speed>.16?n.dir:d<2.8?Math.atan2(p.x-x,p.z-z):-.664*Math.sign(n.x)+.71*cos(a)
    let gait=n.walk?n.stride:a*4,weight=n.walk?Math.min(1,n.speed):.45;body.position.y=.44+.064*weight*Math.abs(sin(gait))
    head.rotation.set(-.215+.085*sin(a*2.7),.23*sin(a*1.66),.093*cos(a))
    arms[0].rotation.z=-.163-(d<2.8?.979+.31*sin(t*7):0)
    for(let i=0;i<2;i++){
       feet[i].rotation.x=.67*weight*sin(gait+i*PI)
       arms[i].rotation.x=-.22-.47*weight*sin(gait+i*PI)
       eyes[i].scale.y=Math.abs(sin(a+2))<.053?.12:1
       ears[i].rotation.x=.079*sin(a*3+i)
    }
 }
}
