// Each timed attack locks its origin when the warning appears.
const bossNames60=['银月狼王','冰河巨兽','霜角雪兽','天穹霜龙']
const zoneTint60=[0xffd997,0x64ebff,0x9cfaff,0xdba8ff]
const specialHints60=['狼群合围 · 离开爪印','冰潮 · 跳起或贴近首领','','霜龙吐息 · 躲到侧面']

// Keep the field of play clear. Each region has its own silhouette on the skyline.
const arenaSets60=[]
function styleArena60(zone){
 const color=zoneTint60[zone]
 arena.children[0].material.color.set(color)
 for(const set of arenaSets60)if(set)set.visible=false
 if(zone===2)return
 if(arenaSets60[zone]){arenaSets60[zone].visible=true;return}
 const set=arenaSets60[zone]=group(arena)
 const rim=new Form,lit=new Form
 for(let i=-10;i<=10;i++){
  const a=i*.196,x=sin(a)*12.6,z=-cos(a)*12.6,h=2.3+1.1*cos(i*4.1)
  if(zone===0){
   rim.stick([x,0,z],[x+.2,4+h,z],.19,0xe9dbbd,.57)
   for(let j=0;j<5;j++)rim.stick([x,j+1,z],[x+.32,j+1.37,z+.3],.1,0x473d48,.3)
   if(i%3===0)lit.rock(x,2,z+.3,.23,.41,.23,color)
  }else if(zone===1){
   rim.stick([x,0,z],[x*1.13,h*1.65,z*1.1],.99,i%2?0x3aa4cf:0x91dffc,.04,5)
   lit.stick([x,.2,z],[x*1.09,h,z*1.1],.18,color,.03)
  }else{
   const y=1.26+.39*sin(i*2)
   lit.rock(x,y,z,.32,.8,.32,color)
   if(i>-10){
    const prev=a-.196
    lit.stick([sin(prev)*12.6,1.26+.39*sin((i-1)*2),-cos(prev)*12.6],[x,y,z],.038,0x81e8ff)
   }
  }
 }
 if(rim.pos.length)rim.mesh(set)
 lit.mesh(set,'glow')
}
function danger60(parent,x,z,r,inner=0){
 const o=group(parent,x,0,z)
 const mat=new T.MeshBasicMaterial({color:0xff433f,transparent:true,opacity:.38,depthWrite:false,side:T.DoubleSide})
 const disc=mesh(o,new T.RingGeometry(inner,r,64),mat,0,.15,0)
 disc.rotation.x=-A;disc.castShadow=false;disc.userData.dispose=true
 ring34(o,r,0xffb688).userData.dispose=true
 if(inner)ring34(o,inner,0x95ffef).userData.dispose=true
}

function startSpecial60(g){
 const b=g.b,time=[1.25,1.55,0,1.35][g.zone]*(g.rage?.8:1)
 phase34('special',time)
 const o=g.warn=effect(b.x,b.z,time+.2,()=>{})
 g.origin={x:b.x,z:b.z,face:b.face}
 if(g.zone===0){
  // Wolves converge where the player stood when the howl started.
  g.mark={x:p.x,z:p.z}
  danger60(o,p.x-b.x,p.z-b.z,3.65)
  for(let j=-1;j<=1;j++){
   const claw=box(o,new T.MeshBasicMaterial({color:0xffb88a}),p.x-b.x+j*.68,.19,p.z-b.z,.15,.025,3.3)
   claw.rotation.y=.36
  }
 }else if(g.zone===1)danger60(o,0,0,11,3)
 else{
  // A telegraphed cone stays fixed even when wind shoves the dragon.
  o.rotation.y=b.face
  const cone=mesh(o,new T.CircleGeometry(20,40,PI/2-.52,1.04),
   new T.MeshBasicMaterial({color:0xff3777,opacity:.4,transparent:true,depthWrite:false,side:T.DoubleSide}),0,.16,0)
  cone.rotation.x=A;cone.castShadow=false;cone.userData.dispose=true
  for(const side of [-1,1]){
   const edge=group(o);edge.rotation.y=side*.52
   box(edge,new T.MeshBasicMaterial({color:0xffbfce}),0,.18,10,.08,.02,20)
  }
 }
 groundWarning63(o)
}

function resolveSpecial60(g){
 const b=g.b,{x,z,face}=g.origin
 b.wind=min(.78,max(.001,g.timer))
 if(g.timer>0)return
 if(g.zone===0){
  const m=g.mark
  for(const a of [b,...animals])if(a.hp&&!a.stun){
   const t=atan2(a.x-m.x,a.z-m.z)
   if(g.open){
    const leap=limit(hypot(a.x-m.x,a.z-m.z)-1.9,0,4.5)
    advanceFoe63(a,-sin(t)*leap,-cos(t)*leap,a===b?.65:.5)
   }else{
    a.x=m.x+sin(t)*1.9;a.z=m.z+cos(t)*1.9
    limitRing(a,9)
   }
  }
  burst(m.x,m.z,zoneTint60[0],3.65)
  if(D(m.x,m.z)<3.65&&(!g.open||foes().some(a=>!a.stun&&D(a.x,a.z)<4)))hurt(20,b)
 }else if(g.zone===1){
  const d=D(x,z)
  if(g.open)impactTerrain63(x,z,10,'quake')
  if(d>=3&&d<11&&max(p.air,villageRide60?.air||0)<.39)hurt(25,b,true)
  burst(x,z,zoneTint60[1],10)
  for(let j=-1;j<=1;j++)addIce(x+5*sin(face+j),z+5*cos(face+j),false)
 }else{
  const d=D(x,z),offset=atan2(p.x-x,p.z-z)-face
  if(d<20&&cos(offset)>cos(.52))hurt(29,b,true)
  const plume=effect(x,z,.61,(t,dt,o)=>{
   for(const [i,shard] of o.children.entries()){
    const q=((i*.618+t)%1),a=.49*sin(i*17),r=q*19
    shard.position.set(r*sin(a),2.2*(1-q)+.36+sin(i)*.43,r*cos(a))
    shard.scale.setScalar((1-t)*(.26+q*.56))
   }
  })
  plume.rotation.y=face
  for(let i=0;i<36;i++)mesh(plume,gem,new T.MeshBasicMaterial({color:i%3?0xa5e9ff:0xdbabff}),0,0,0)
 }
 chime('heavy');g.shake=.2;phase34('recover',1.1)
}

function minion60(g,a,dt){
 const d=D(a.x,a.z)
 a.face=atan2(p.x-a.x,p.z-a.z);a.delay-=dt
 if(a.lift){a.lift=max(0,a.lift-dt);a.air=sin(a.lift*PI/.6)*1.4}
 a.vx=a.vz=0
 if(a.stun)return
 // Foxes flank, ice spirits and drakes fire from a distance, golems lumber.
 const ranged=(g.zone===1||g.zone===3)&&a.index===1
 let dir=a.face,speed=[2.9,1.8,2.26,3.2][g.zone]
 if(g.zone===0&&d>3)dir+=(a.index?1:-1)*.76
 if(g.zone===2&&a.index===1)speed*=.76
 if(d>(ranged?7:1.6)){
  a.vx=sin(dir)*speed;a.vz=cos(dir)*speed;a.x+=a.vx*dt;a.z+=a.vz*dt
 }else if(a.delay<=0){
  if(ranged){
   const x=p.x,z=p.z,dx=a.x-x,dz=a.z-z
   const o=effect(x,z,.84,(t,dt,root)=>{
    const orb=root.children[1]
    orb.position.set(dx*(1-t),.34+1.3*(1-t)+sin(t*PI)*2,dz*(1-t))
    if(t===1&&D(x,z)<1.38&&p.air<.5)hurt(8,a)
   })
   danger60(o,0,0,1.38)
   mesh(o,gem,new T.MeshBasicMaterial({color:zoneTint60[g.zone]}),dx,1.6,dz,.32,.62,.32)
   a.delay=3.6
  }else if(p.air<.48){
   hurt(g.zone===2&&a.index===1?9:6,a);a.delay=2.1
  }
 }
 limitRing(a,9.75)
}

function reaction60(name){
 battle.reaction=name;battle.reactionEnd=now+1.5
}

// Fire and wind combine only where their areas overlap. The resulting column
// travels in the cast direction and damages each foe at most once per pulse.
function fireTwister60(fire){
 const dir=atan2(fire.x-p.x,fire.z-p.z)
 const x=fire.x,z=fire.z
 let next=0
 const o=effect(x,z,2.4,(t,dt,root)=>{
  root.position.set(x+sin(dir)*5*t,0,z+cos(dir)*5*t)
  if(battle.open)root.position.y=floorAt(root.position.x,root.position.z)
  for(const [i,m] of root.children.entries()){
   const q=(i*.618+t*1.82)%1,r=.7+q*2.3,a=i*2.4+t*24
   m.position.set(sin(a)*r,.22+q*5,cos(a)*r)
   m.scale.setScalar((.18+.25*q)*(1-t**5))
  }
  if(next>now)return
  next=now+.36
  for(const target of foes())if(target.air<5&&hypot(target.x-root.position.x,target.z-root.position.z)<3.8){
   strikeEnemy(target,7*gearStats().spell.f,.08)
  }
 })
 for(let i=0;i<48;i++)mesh(o,gem,new T.MeshBasicMaterial({color:i%3?0xff701c:0xffdb75}),0,0,0)
 reaction60('风火龙卷')
}
