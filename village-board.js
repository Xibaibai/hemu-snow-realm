// Free riding uses world coordinates continuously from the summit to the village.
// Only an explicit race entry selects the older guided descent.
let villageRide60=null,rideFX62
const material62={hard:'硬雪',powder:'粉雪',deep:'深雪',ice:'冰面',wood:'木桥'}
const tricks62={k:'grab',i:'front',o:'back',j:'360',l:'720'}
const home62=[OX-4.5,OZ+8,'我的木屋']
const terrain62={
 gap:trench,
 wet:(x,z)=>waterDepth(x,z)>.06,
 clear:(x,z,y)=>world61.canStand(x,z,y,.24)||trench(x,z),
 floor(x,z,y,air){
  return world61.support(x,z,y+(air?0:.26),.24).y
 },
 pass(x,z,q){
  if(!q.air&&this.wet(x,z))return false
  if(trench(x,z))return q.air>0
  if(q.air&&trench(q.x,q.z)&&floorAt(x,z)>q.y+.18)return false
  const y=q.air?q.y:this.floor(x,z,q.y,false)
  return world61.canStand(x,z,y,.24)
 },
 read(q){
  const {x,z,y}=q
  const top=world61.support(x,z,y+.26,.24)
  const s=nature.sample(x,z)
  const pack=s.depth*(1-.8*(s.track||0))
  const bridge=nearBridge(x,z)
  const surface=top.kind==='roof'?'hard':top.kind!=='ground'||bridge?'wood':
   frozen42(x,z)||onSheet(p)||s.ice>.01?'ice':pack>.2?'deep':pack>.055?'powder':'hard'
  // Reject a discontinuity at an eave or the rim of a ravine. The next
  // support query handles the drop independently of the ground normal.
  const sample=(a,b)=>{
   const o=world61.support(a,b,top.y+.68,.24)
   if(o.object!==top.object||abs(o.y-top.y)>.9)return top.y
   return o.y
  }
  q.roof=top.kind==='roof'
  return {surface,gx:(sample(x+.45,z)-sample(x-.45,z))/.9,
   gz:(sample(x,z+.45)-sample(x,z-.45))/.9}
 }
}
function leaveBoard60(){
 const q=villageRide60
 if(!q)return
 if(battle?.open&&!world61.canStand(p.x,p.z,floorAt(p.x,p.z))){
  const [x,z]=seekOpen63(p.x,p.z,.24)
  p.x=x;p.z=z;q.y=floorAt(x,z)
 }
 if(p.action?.mounted)p.action=null
 villageRide60=p.carve=null
 board.visible=false
 p.vx=p.vz=0
 pitch=q.pitch;zoom=q.zoom
 controller61.place(q.y)
 keys.clear()
 footer.innerHTML=normalHelp
 document.body.classList.remove('gliding')
 $('boardBtn').textContent=isTouch?'滑雪':'滑雪 B'
 $('ride62').hidden=true
}
function dismount62(){
 if(villageRide60?.air){toast('落地后再下板');return false}
 leaveBoard60()
 return true
}
function launchBearing60(){
 // Face the view on open ground. Find an open lane near the crowded porch.
 let best=angle+PI,clear=0
 for(let i=0;i<=16;i++)for(const side of [-1,1]){
  const bearing=angle+PI+side*i*PI/16
  let distance=.045
  while(distance<=4.5){
   const x=p.x+sin(bearing)*distance,z=p.z+cos(bearing)*distance
   if(!world61.canStand(x,z,floorAt(x,z),.24)||terrain62.wet(x,z))break
   distance+=distance<.5?.045:.15
  }
  if(distance>clear){best=bearing;clear=distance}
  if(distance>4.5)return best
 }
 return best
}
function toggleBoard60(){
 if(!simReady||practice||ride||lift||battle&&(!battle.open||battle.pause||battle.end||p.down||p.roll||p.air||p.action&&!p.action.mounted)||!$('chart').hidden||$('gearPanel').open)return
 if(contest){exitWild60();return}
 if(villageRide60){dismount62();return}
 if(controller61.busy()||p.motion&&!p.motion.grounded)return toast('站稳后再穿雪板')
 const y=p.motion?.y??floorAt(p.x,p.z)
 const roof=world61.support(p.x,p.z,y+.05,.24).kind==='roof'
 if(p.fallen||!roof&&terrain62.wet(p.x,p.z))return toast('站稳后在岸上或冰面起滑')
 if(!world61.canStand(p.x,p.z,y)||!roof&&!ok(p.x,p.z,.09))return toast('雪板放不下 · 往空地走几步')
 const rolling=hypot(p.vx,p.vz)
 const heading=rolling>1.2?atan2(p.vx,p.vz):roof?p.face:p.x>66?-A:launchBearing60()
 const q=villageRide60=p.carve=startMotion(p.x,p.z,heading,y)
 Object.assign(q,{mount:board,zoom,pitch,vx:p.vx,vz:p.vz,speed:rolling,stats:gearStats(),roof})
 cancelCharge();p.action=null;p.vx=p.vz=0
 for(const key of keys)if(!['w','a','s','d'].includes(key))keys.delete(key)
 controller61.reset()
 angle=heading-PI;look=false;zoom=11.5;pitch=.47
 board.visible=true
 document.body.classList.add('gliding')
 $('boardBtn').textContent=isTouch?'下板':'下板 B'
 $('ride62').hidden=false
 footer.textContent='W 蹬雪　A / D 压刃　S 制动　空格 蓄力跳　R 冰桥 / 起跳　U 顺风　F 急停　J 挥剑　T I O 魔法　H 回家导航　B 下板'
 q.help=footer.textContent
 villageGlide60(0)
 toast(isTouch?'上推蹬雪，左右转向，下拉制动':'自由滑雪 · 松开空格起跳，腾空后可做特技')
}
function guideHome62(){
 nav=home62;routeCache=tripGoal=shopTarget=null;homeward=false
 toast('已标记我的木屋 · 沿箭头返回集市')
}
function summitRide62(){
 if(ride||lift||contest||battle||practice)return
 startPracticeReset62()
 relocate(2746,6)
 angle=A;p.face=-A;nav=home62
 toggleBoard60()
}
function enterCourse62(){
 if(ride||lift||contest||battle||practice||p.x<=66||p.x<200&&abs(p.z-6)>=20)return
 if(villageRide60?.air||p.motion&&!p.motion.grounded||p.fallen||p.action||controller61.busy())return toast('站稳后再进入野雪赛')
 leaveBoard60()
 controller61.reset()
 resumeWild60()
}
function boardSkill60(k){
 const q=villageRide60
 if(q.cd[k]>now)return
 q.cd[k]=now+({r:3,u:4,f:1.5})[k]
 if(k==='r'){
  nature.spell('r',p.x,p.z,5);iceWave()
  if(!riverSpell())takeOff(q,5.5*q.stats.jump)
 }else if(k==='u'){
  q.wind=now+1.6;unleash('u')
 }else{
  q.vx=q.vz=q.speed=q.wind=0;q.freeze=.36;unleash('f')
 }
 if(!battle)hitWild60(k)
}
function villageGlide60(dt){
 const q=villageRide60
 rideMotion(q,dt,{...q.stats,charge:keys.has(' '),push:keys.has('w'),brake:keys.has('s'),
  turn:+keys.has('a')-keys.has('d'),wind:q.wind>now},terrain62)
 p.x=q.x;p.z=q.z;p.face=q.heading
 if(q.splash){
  leaveBoard60();toast('落入河中 · 已收板，涉水到岸边后再起滑');return
 }
 if(q.message)toast(q.message)
 board.position.set(p.x,q.y+.085+abs(q.edge)*.08,p.z)
 board.rotation.set(-q.slope,q.heading,q.bank-q.edge*.36,'YXZ')
 poseTrick(board,q)
 if(!drag)angle+=atan2(sin(q.heading-PI-angle),cos(q.heading-PI-angle))*(1-Math.exp(-5*dt))
 const progress=limit(q.speed/22,0,1)
 $('speed62').textContent=Math.round(q.speed*3.6)
 $('snow62').textContent=q.air?'腾空 '+q.air.toFixed(1)+' m':q.roof?'屋顶积雪':material62[q.surface]
 $('points62').textContent=q.style+' 分'
 $('meter62').style.transform='scaleX('+(q.charge||progress)+')'
 $('ride62').classList.toggle('charging',q.charge>0)
 if(q.air&&!isTouch)footer.textContent='I 前空翻　O 后空翻　J 转体 360°　L 转体 720°　K 抓板　落地前松开转向'
 else if(q.wasAir&&!isTouch)footer.textContent=q.help
 q.wasAir=q.air>0
}
function boardHint60(){
 const q=villageRide60
 if(q.air)return q.trick?.label||(isTouch?'点按特技 · 落地前松开转向':'选择一项空中特技')
 if(q.charge)return '蓄力 '+Math.round(q.charge*100)+'% · 松开起跳'
 if(q.brake>.4)return '制动'
 if(q.wind>now)return '顺风加速'
 if(p.x>66&&!isTouch)return '自由选线 · Z 进入野雪赛'
 return q.speed<.4?(isTouch?'上推起滑':'W 蹬雪起滑'):'自由滑雪'
}
