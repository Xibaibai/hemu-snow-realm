// Open-world encounters share the walking collision world, including tree trunks.
function openGround63(x,z,r,y){
 return waterDepth(x,z)<.45&&world61.canStand(x,z,y,r)
}
function seekOpen63(x,z,r=.5){
 if(openGround63(x,z,r,floorAt(x,z)))return [x,z]
 for(let i=1;i<=24;i++){
  const d=i*.5,n=Math.min(48,8*i)
  for(let j=0;j<n;j++){
   const t=2*Math.PI*j/n,X=x+Math.sin(t)*d,Z=z+Math.cos(t)*d
   if(openGround63(X,Z,r,floorAt(X,Z)))return [X,Z]
  }
 }
 return [x,z]
}

// Subdivide even a dash so that a clear destination cannot skip a narrow obstacle.
function advanceFoe63(a,dx,dz,radius=.5){
 const d=Math.hypot(dx,dz)
 if(!d||!Number.isFinite(d))return false
 const n=Math.ceil(d/.2),step=d/n
 let y=floorAt(a.x,a.z)
 for(let i=0;i<n;i++){
  const x=a.x+dx/n,z=a.z+dz/n,h=floorAt(x,z)
  if(Math.abs(h-y)>.34+step*.75||!openGround63(x,z,radius,h))return i>0
  a.x=x;a.z=z;y=h
 }
 return true
}

function steerFoe63(a,dir,speed,dt,r){
 if(dt<=0)return
 const x=a.x,z=a.z,y=floorAt(x,z)
 if(frozen42(x,z)||onIce(a))speed*=.79
 // Keep the same turning preference around a trunk instead of flipping each frame.
 const side=a.index%2?1:-1
 for(const turn of [0,.62,-.62,1.15,-1.15,1.66,-1.66,2.08,-2.08]){
  const t=dir+turn*side,u=Math.sin(t),v=Math.cos(t)
  const rise=floorAt(x+u*.55,z+v*.55)-y
  if(Math.abs(rise)>.86)continue
  const move=speed*dt/(1+Math.max(0,rise)*1.25)
  if(advanceFoe63(a,u*move,v*move,r))break
 }
 a.vx=(a.x-x)/dt;a.vz=(a.z-z)/dt
}
function huntBoss63(g,dt){
 const b=g.b
 if(g.phase!=='hunt'||b.stun||!b.hp)return
 b.vx=b.vz=0
 b.face=Math.atan2(p.x-b.x,p.z-b.z)
 const d=D(b.x,b.z),wolf=g.zone===0
 if(d<=(wolf?2.2:2.8))return
 const speed=[4.85,2.75,3.5,3.8][g.zone]*(g.rage?1.45:1)
 const flank=wolf&&d>4?((g.n%2?1:-1)*.32):0
 steerFoe63(b,b.face+flank,speed,dt,wolf?.65:.85)
}

function fireOrb63(g,a){
 const x=p.x,z=p.z,dx=a.x-x,dz=a.z-z
 const h=floorAt(a.x,a.z)-floorAt(x,z)+1.3
 const root=effect(x,z,.84,t=>{
  orb.position.set(dx*(1-t),.34+h*(1-t)+Math.sin(t*Math.PI)*2,dz*(1-t))
  if(t===1&&D(x,z)<1.38&&(p.carve?.air||p.air)<.5)hurt(8,a)
 })
 danger60(root,0,0,1.38)
 groundWarning63(root)
 const orb=mesh(root,gem,new T.MeshBasicMaterial({color:zoneTint60[g.zone]}),dx,h+.34,dz,.32,.62,.32)
}

function minion63(g,a,dt){
 const d=D(a.x,a.z),side=a.index%2?1:-1
 a.face=Math.atan2(p.x-a.x,p.z-a.z)
 a.delay-=dt
 if(a.lift){a.lift=Math.max(0,a.lift-dt);a.air=Math.sin(a.lift*Math.PI/.6)*1.4}
 a.vx=a.vz=0
 if(a.stun||a.lift||!a.hp)return
 const ranged=(g.zone===1||g.zone===3)&&a.index===1
 const heavy=g.zone===2&&a.index===1
 let dir=a.face,speed=heavy?1.8:[3.45,2.45,2.7,3.5][g.zone]
 // One lateral dodge per cooldown, even if the player holds a charged strike.
 if(!heavy&&d<3.8&&p.action?.charging&&!(a.dodgeAt63>now)){
  a.dodgeAt63=now+3
  a.dodgeUntil63=now+.32
 }
 if(a.dodgeUntil63>now){
  dir+=side*1.95;speed*=1.5
 }else if(ranged&&d<3.7||!ranged&&a.delay>1.52&&d<3.3){
  dir+=side*2.52
 }else if(d>(ranged?7:1.6)){
  if(!heavy&&d>2.4&&d<10)dir+=side*(a.index===2?.15:.65)
 }else if(a.delay<=0&&ranged){
  fireOrb63(g,a);a.delay=3.6;return
 }else if(a.delay<=0&&(p.carve?.air||p.air)<.48&&!ranged&&
   Math.abs(floorAt(a.x,a.z)-floorAt(p.x,p.z))<1.15&&
   world61.canStand((a.x+p.x)/2,(a.z+p.z)/2,floorAt(a.x,a.z),.15)){
  hurt(heavy?9:6,a);a.delay=2.1;return
 }else{
  dir+=side*Math.PI/2;speed*=.6
 }
 // Separate pack members even when their approach paths cross.
 let u=Math.sin(dir),v=Math.cos(dir)
 for(const other of [g.b,...animals]){
  if(a===other||!other.hp)continue
  const dx=a.x-other.x,dz=a.z-other.z,gap=Math.hypot(dx,dz)
  const space=other===g.b?1.9:1.24
  if(gap>0&&gap<space){
   const push=(space-gap)/gap
   u+=dx*push;v+=dz*push
  }
 }
 steerFoe63(a,Math.atan2(u,v),speed,dt,.45)
}
