// Normal encounters use the live map. Only #practice creates the training arena.
function placeEncounter63(g){
 const [x,z]=hunting60[g.zone]
 const watcher=watchers60.find(a=>a.zone===g.zone)
 const [bx,bz]=seekOpen63(watcher?.x??x,watcher?.z??z-4,.85)
 Object.assign(g.b,{x:bx,z:bz,face:atan2(p.x-bx,p.z-bz)})
 g.home={x:bx,z:bz}
 for(const [i,a] of animals.entries()){
  const [u,v]=seekOpen63(x+(i===2?0:i?5:-5),z+(i===2?-8:-1))
  Object.assign(a,{x:u,z:v,face:atan2(p.x-u,p.z-v)})
 }
 if(!villageRide60){
  p.face=atan2(bx-p.x,bz-p.z)
  angle=p.face+PI;zoom=g.zone===3?23:18;pitch=g.zone===3?.42:.6
 }
 focus.set(p.x,floorAt(p.x,p.z)+2,p.z)
 document.body.classList.add('open63')
}

function movePlayer63(dx,dz){
 const n=max(1,Math.ceil(hypot(dx,dz)/.1))
 const free=(x,z)=>world61.canStand(x,z,floorAt(x,z))
 for(let i=0;i<n;i++){
  const x=p.x+dx/n,z=p.z+dz/n
  if(free(x,z)){p.x=x;p.z=z}
  else if(dx&&free(x,p.z))p.x=x
  else if(dz&&free(p.x,z))p.z=z
 }
}
function exitField63(g){
 // Leave the player where the pursuit ended, even if they rolled or rode away.
 document.body.classList.remove('open63')
 if(villageRide60){
  villageRide60.slash=villageRide60.charge=0
 }else{
  p.vx=p.vz=0
  controller61.place()
  pitch=g.entry.pitch;zoom=g.entry.zoom
 }
 nav=g.entry.nav;field60.inv=now+2
}
function aimEncounter63(g,dt){
 const b=g.b,d=D(b.x,b.z),dragon=g.zone===3
 const air=dragon?limit(b.air/5,0,1):0
 // Pull back during flight without rotating the player's movement axes.
 const extra=(dragon?7*air:0)+(villageRide60?(dragon?10:3):0)+max(0,1-cam.aspect)*18
 g.pullback=(g.pullback??extra)+(extra-(g.pullback??extra))*(1-Math.exp(-5*dt))
 const h=floorAt(p.x,p.z)+1.6+(villageRide60?.air||0)*.65
 const w=min(dragon?.48:villageRide60?.18:.31,(dragon?6:3.5)/max(.1,d))
 const up=limit((floorAt(b.x,b.z)+b.air+(dragon?2.65:1.65)-h)*w,-1.6,4.5)
 focus.lerp(V(p.x+(b.x-p.x)*w,h+up,p.z+(b.z-p.z)*w),1-Math.exp(-13*dt))
}
function rideAttack63(k){
 const q=villageRide60
 if(!q)return false
 if(q.air&&tricks62[k]){if(startTrick(q,tricks62[k]))chime('u');return true}
 if(k==='j'){
  if(!p.action&&!q.air&&!(q.cd.j>now)){
   p.action=swordAction(2);p.action.mounted=true
   q.cd.j=now+.52/gearStats().attack
   swingSound()
  }
  return true
 }
 if(!'ruftio'.includes(k))return false
 if(q.cd[k]>now||battle?.cd[k]>now)return true
 if(battle)battle.cd[k]=now+skill34[k][1]
 if('ruf'.includes(k))boardSkill60(k)
 else{
  q.cd[k]=now+skill34[k][1]
  unleash(k);chime(k)
  if(!battle)hitWild60(k)
 }
 return true
}
function combatRideKeys63(k){
 if(k==='b'||k==='e'){dismount62();return}
 if(rideAttack63(k))return
 if(['w','a','s','d',' '].includes(k))keys.add(k)
}
function challengeNear63(){
 if(ride||lift||contest||battle||practice)return -1
 return hunting60.findIndex(([x,z],i)=>D(x,z)<(i===2?10:8))
}

// The warning is fixed to the snow when the attack is committed.
const chargeSpeed63=18,chargeTime63=1.65
function rushLane63(root,mat){
 const length=chargeSpeed63*chargeTime63
 // Each strip has its own vertices so the shared unit cube stays untouched.
 for(const edge of [0,-1,1]){
  const geo=new T.PlaneGeometry(edge?.06:3.4,length,1,48).rotateX(-PI/2)
  const strip=mesh(root,geo,edge?new T.MeshBasicMaterial({color:0xffb14b,side:T.DoubleSide}):mat,edge*1.7,edge?.16:.14,length/2)
  strip.castShadow=false;strip.userData.dispose=true
 }
}
function groundWarning63(root){
 if(!battle?.open)return
 root.updateMatrixWorld(true)
 const point=V()
 root.traverse(o=>{
  if(!o.isMesh||!o.userData.dispose)return
  const a=o.geometry.attributes.position
  for(let i=0;i<a.count;i++){
   point.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)
   point.y+=floorAt(point.x,point.z)-root.position.y
   o.worldToLocal(point);a.setXYZ(i,point.x,point.y,point.z)
  }
  a.needsUpdate=true;o.geometry.computeBoundingSphere()
 })
}
function fieldSpell63(e){
 if(!simReady||practice||showcase)return
 const kind={i:'meteor',f:'fire',t:'thunder'}[e.k]
 if(!kind)return
 const target=e.k==='t'&&e.marks.length?e.marks[0]:e
 impactTerrain63(target.x,target.z,e.r,kind)
}
