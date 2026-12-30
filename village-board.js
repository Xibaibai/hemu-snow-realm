// Use the same physical board and rider pose as the downhill courses.
let villageRide60=null
function leaveBoard60(){
 const q=villageRide60
 if(!q)return
 villageRide60=p.carve=null
 board.visible=false
 p.vx=p.vz=0
 pitch=q.pitch;zoom=q.zoom
 keys.clear()
 footer.innerHTML=normalHelp
 document.body.classList.remove('gliding')
 $('boardBtn').textContent=isTouch?'滑雪':'滑雪 B'
}
function launchBearing60(){
 // The front porch faces a stack of barrels. Turn toward the nearest open lane.
 let best=angle+PI,clear=0
 for(let i=0;i<=16;i++)for(const side of [-1,1]){
  const bearing=angle+PI+side*i*PI/16
  let distance=.25
  while(distance<=4.5&&ok(p.x+sin(bearing)*distance,p.z+cos(bearing)*distance,.12))distance+=.25
  if(distance>clear){best=bearing;clear=distance}
  if(distance>4.5)return best
 }
 return best
}
function toggleBoard60(){
 if(!simReady||practice||ride||lift||battle||!$('chart').hidden||$('gearPanel').open)return
 if(contest){exitWild60();return}
 if(villageRide60){leaveBoard60();return}
 if(controller61?.busy()||p.motion&&(!p.motion.grounded||p.motion.y>floorAt(p.x,p.z)+.35))return toast("回到地面再穿雪板")
 if(p.fallen||waterDepth(p.x,p.z)>.06)return toast('站稳后在岸上或冰面起滑')
 if(!ok(p.x,p.z,.09))return toast('雪板放不下 · 往空地走几步')
 const rolling=hypot(p.vx,p.vz),bearing=atan2(p.vx,p.vz),pushing=keys.has('w')
 cancelCharge();p.action=null;p.vx=p.vz=0;keys.clear();controller61.reset()
 if(resumeWild60())return
 const q=villageRide60=p.carve=startMotion(p.x,p.z,rolling>1.2?bearing:launchBearing60())
 q.speed=rolling;if(pushing)keys.add("w")
 Object.assign(q,{mount:board,zoom,pitch})
 angle=q.heading-PI;look=false;zoom=16;pitch=.68
 board.visible=true
 document.body.classList.add('gliding')
 $('boardBtn').textContent=isTouch?'下板':'下板 B'
 footer.textContent='W 蹬雪　A / D 转向　S 刹车　空格 蓄力跳　R 冰桥　U 顺风　F 急停　B 下板'
 villageGlide60(0)
 toast(isTouch?'上推加速，左右转向，下拉制动':'自由滑雪 · 沿街滑行，E 下板互动')
}
function boardSkill60(k){
 const q=villageRide60
 if(q.cd[k]>now)return
 q.cd[k]=now+({r:3,u:4,f:1.5})[k]
 if(k==='r'){
  nature.spell('r',p.x,p.z,5)
  iceWave()
  if(riverAt(p.x,p.z)<13.6)riverSpell()
  else {q.up=4.8*gearStats().jump;q.air=.01;q.charge=0}
 }else if(k==='u'){
  q.wind=now+1.6;unleash('u')
 }else{
  q.speed=0;q.wind=0;unleash('f')
 }
 hitWild60(k)
}
function villageGlide60(dt){
 const q=villageRide60
 const dx=sin(q.heading),dz=cos(q.heading)
 const icy=frozen42(p.x,p.z)||onSheet(p)
 const slope=Math.atan(floorAt(p.x+.5*dx,p.z+.5*dz)-floorAt(p.x-.5*dx,p.z-.5*dz))
 const powder=limit(nature.sample(p.x,p.z).depth/.28,0,1)
 rideMotion(q,dt,{...gearStats(),slope,powder,icy,charge:keys.has(' '),push:keys.has('w'),
  brake:keys.has('s'),turn:+keys.has('a')-keys.has('d'),wind:q.wind>now})
 const x=p.x,z=p.z,dist=q.speed*dt*cos(slope)
 // Sweep the board in short steps so thin fences and river banks cannot be skipped.
 const pieces=Math.max(1,Math.ceil(dist/.16))
 for(let i=0;i<pieces;i++){
  const u=p.x+sin(q.heading)*dist/pieces,v=p.z+cos(q.heading)*dist/pieces
  const pass=(a,b)=>ok(a,b,.09)&&waterDepth(a,b)<.06&&!(a>200&&trench(a,b))
  if(pass(u,v)){p.x=u;p.z=v;continue}
  if(pass(u,p.z)&&abs(u-p.x)>.01)p.x=u
  else if(pass(p.x,v)&&abs(v-p.z)>.01)p.z=v
  else{q.speed=0;q.wind=0;break}
  q.speed*=.92
 }
 q.distance+=hypot(x-p.x,z-p.z)
 if(!q.air&&q.distance>.24){
  nature.track(p.x,p.z,.24,.94);q.distance=0
  if(q.speed>3){
   const spray=flakes[sprayIndex++%flakes.length]
   spray.position.copy(board.position);spray.visible=true;spray.scale.setScalar(.038+skiRand()*.045)
   spray.userData={life:.36,vy:1+skiRand()*2+q.brake,vz:(skiRand()-.5)*3}
  }
 }
 p.face=q.heading
 board.position.set(p.x,floorAt(p.x,p.z)+q.air+.085+abs(q.edge)*.08,p.z)
 board.rotation.set(-slope,q.heading,-q.edge*.34,'YXZ')
 if(!drag)angle+=atan2(sin(q.heading-PI-angle),cos(q.heading-PI-angle))*(1-Math.exp(-6*dt))
 if(p.x>200){leaveBoard60();resumeWild60()}
}
function boardHint60(){
 const q=villageRide60
 const skill=Object.entries(q.cd).find(([,until])=>until>now)
 const cooling=skill?'　'+({u:'风',r:'冰',f:'火'})[skill[0]]+' '+(skill[1]-now).toFixed(1)+'s':''
 return Math.round(q.speed*3.6)+' km/h　'+(q.air?'腾空 '+q.air.toFixed(1)+' m':q.wind>now?'顺风':q.brake>.4?'制动':q.charge?'蓄力 '+Math.round(q.charge*100)+'%':'自由滑雪')+cooling
}
