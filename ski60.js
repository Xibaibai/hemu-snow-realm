// The mountain is rendered in shared world coordinates. Use one physical
// centreline for the snow, tree exclusion, ice vault and board contact.
function caveLine60(x){
 const t=limit(min(910-x,x-580)/95,0,1)
 return spine(x)+forkSize(x)-28*t*t*(3-2*t)
}
function caveGate60(q){return q.path[2]>0&&!q.cave&&p.x<=980&&p.x>910}
function buildIceCave60(){
 const shell=new Form,ice=new Form,random=rng(677)
 const src=group(scene)
 sectors.push({root:src,x:749})
 for(let x=690;x<=809;x+=4){
  let z=caveLine60(x),y=height(x,z)
  for(let s of [-1,1]){
   shell.rock(x,y+4,z+s*13,5,10,4.1,0x386990,random())
   shell.rock(x,y+11,z+s*8,6,4,7,0x5ea7c5,random())
   const u=z+s*(5+random()*4)
   ice.stick([x,y+10,u],[x+.6,y+6+random()*2,u],.65,0x98effe,.03)
   ice.stick([x,y-1,z+9.3*s],[x+.4,y+2+4*random(),z+8.8*s],.66,0x82dafa,.14)
  }
  shell.rock(x,y+13,z,6,3,11,0x40799e,random())
  shell.rock(x,y+15,z,6,2,12,0xe8f6ff,random())
  if((x-690)%16===0)glow(src,x,y+3,z+8,8,0x7cfaff,.55)
 }
 shell.mesh(src);ice.mesh(src,'glow')
 const z=spine(960)+forkSize(960)
 marker(scene,'F 融雪 · 蓝冰暗道',960,height(960,z)+3,z,7).userData.course=true
}
let pausedWild60=null
function exitWild60(){
 if(!contest)return false
 if(trench(p.x,p.z)||!inWorld(p.x,p.z)||!ok(p.x,p.z)){
  toast('此处无法站立 · 滑到开阔雪面再下板')
  return false
 }
 const q=contest
 // Keep a local checkpoint only. Movement, jumps and active VFX are not replayed.
 pausedWild60=q.wild?{x:p.x,z:p.z,stats:{
  startX:q.startX,t:q.t,path:q.path.slice(),style:q.style,kills:q.kills,collisions:q.collisions,
  cave:q.cave,escaped:q.escaped,caught:q.caught,bridge:q.bridge,flights:q.flights,peak:q.peak,
  passedBirds:q.passedBirds,chase:q.chase
 }}:null
 stopRun();p.vx=p.vz=0;pitch=.63;zoom=18
 toast(isTouch?'已下板 · 地图内选野雪赛继续':'已下板 · Z 继续野雪赛 · B 自由滑雪')
 return true
}
function resumeWild60(){
 if(ride||contest||lift||battle||p.x<=66||p.x>2750||(p.x<200&&abs(p.z-6)>=20))return false
 const old=pausedWild60
 p.action=null;nav=null;look=false;p.vx=p.vz=0
 wildStart()
 const q=contest,i=sector(p.x),w=forkSize(p.x),z=spine(p.x)
 if(old&&D(old.x,old.z)<40)Object.assign(q,old.stats)
 else q.path=Array(i).fill(0)
 q.path.length=min(i+1,q.path.length)
 while(q.path.length<i)q.path.push(0)
 if(2750-p.x-i*850>46){
  const inCave=p.x>580&&p.x<910&&abs(p.z-caveLine60(p.x))<10
  q.path[i]=inCave||p.z>z?1:-1
  if(inCave)q.cave=true
  q.oldCenter=inCave?caveLine60(p.x):z+q.path[i]*w
 }
 pausedWild60=null
 return true
}
function skiKey60(k){
 const q=contest
 if(!q)return false
 if(k==='k'){
  if(!q.air)toast(isTouch?'起跳后点抓板':'起跳后按 K 翻转抓板')
  else if(!q.flip){q.flip=q.t||Number.EPSILON;chime('u')}
  return true
 }
 if(k==='j'&&q.wild){
  if(!(q.cd.j>now)){
   q.cd.j=now+.65;q.slash=now;chime('j')
  }
  return true
 }
 return false
}
const flipSeconds60=.73
function poseTrick60(q){
 if(!q.flip)return
 const t=min(1,(q.t-q.flip)/flipSeconds60)
 q.grab=sin(PI*t)
 // Rotate about the centre of mass, keeping both feet attached to the deck.
 if(t<1){board.translateY(.8);board.rotateX(2*PI*t);board.translateY(-.8)}
}
function landTrick60(q){
 if(!q.flip)return
 const complete=q.t-q.flip>=flipSeconds60*.95
 if(complete){
  const score=abs(q.edge)<.38?200:110
  q.style+=score
  toast((score===200?'完美落地':'压刃落地')+' · 翻转抓板 +'+score)
 }else{
  q.speed*=.53;toast('落地失衡 · 提早抓板或用风翼延长腾空')
 }
 q.grab=q.flip=0
}

// Pool the pursuer, bird and sword arc between runs. No new geometry per frame.
let skiFX60
function makeSkiEffects60(){
 const front=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshLambertMaterial({color:0xe8f8ff,transparent:true,opacity:.8,depthWrite:false}),110)
 front.frustumCulled=false;scene.add(front)
 const hawk=group(scene),wings=[]
 const body=new Form().rock(0,0,0,.84,.32,.36,0x324581,0,1)
 body.rock(.59,.17,0,.37,.35,.31,0xb0f8ff)
 body.stick([.78,.18,0],[1.22,.04,0],.17,0xff8b42,.02)
 for(let side of [-1,1]){
  body.rock(.8,.24,side*.19,.12,.07,.07,0xff4319)
  const wing=group(hawk,0,.08,.19*side),f=new Form
  for(let i=0;i<6;i++)f.stick([.36-i*.15,0,0],[.1-.27*i,.28,side*(2.3-i*.18)],.24,i%2?0x68cee9:0x294a91,.08)
  f.mesh(wing);wings.push(wing)
 }
 body.mesh(hawk)
 glow(hawk,.88,.2,0,2.2,0xff753d,.65)
 const slash=group(scene)
 const sweep=new Form()
 for(let i=-10;i<10;i++){
  const tip=j=>[-2*cos(j*.125),1+j*.06,3*sin(j*.125)]
  sweep.stick(tip(i),tip(i+1),.16,abs(i)>7?0x43d2ff:0xf5fbff)
 }
 sweep.mesh(slash,'glow')
 return {front,hawk,wings,slash,dummy:new T.Object3D}
}
function hideSkiEffects60(){
 if(skiFX60)skiFX60.front.visible=skiFX60.hawk.visible=skiFX60.slash.visible=false
}
function dangerHint60(q){
 if(caveGate60(q))return isTouch?'点融雪进入蓝冰暗道':'F 融雪 · 进入蓝冰暗道'
 if(q.bird)return isTouch?'冰隼俯冲 · 挥刃或转向躲开':'冰隼俯冲 · J 挥刃或转向躲开'
 if(q.chase)return isTouch?'雪崩迫近 · 上推加速，风翼突围':'雪崩迫近 · W 收身加速，U 风翼突围'
 if(q.air>.1)return q.flip?'翻转抓板 · 回正雪板':isTouch?'腾空 · 点抓板':'腾空 · K 翻转抓板'
 return ''
}
function avalanche60(q,dt){
 const {front,dummy}=skiFX60
 if(!q.chase&&!q.escaped&&!q.caught&&p.x<1690&&p.x>1450){
  q.chase=14;chime('heavy');toast('雪崩！冲到前方林线避险')
 }
 if(!q.chase)return
 // The avalanche descends at 13 m/s along the valley. Tucking or wind
 // creates separation, braking or traversing quickly consumes the gap.
 q.chase+=q.prevX60-p.x-dt*13
 if(q.chase<=0){
  q.chase=0;q.caught=true;q.speed*=.25;q.collisions++
  chime('heavy');toast('雪浪追上了你 · 失速，继续滑行')
 }else if(p.x<1280){
  q.chase=0;q.escaped=true;toast('甩开雪崩 · 抵达终点奖励 1 雪晶')
 }
 if(!q.chase||q.chase>32)return
 front.visible=true
 for(let i=0;i<front.count;i++){
  let seed=i*2.399,phase=(q.t*1.4+i*.33)%1
  let side=sin(seed)*11,x=p.x+q.chase+cos(seed)*2.4-abs(side)*.81
  let z=spine(x)+(q.path[1]||-1)*forkSize(x)+side
  let size=i<50?1.57+.68*sin(seed+q.t*3):.23+.62*phase
  dummy.position.set(x,height(x,z)+(i<50?.48:phase*(1-phase)*18),z)
  dummy.rotation.set(seed,q.t*2,seed+q.t*4)
  dummy.scale.set(size,size*.86,size*1.15);dummy.updateMatrix()
  front.setMatrixAt(i,dummy.matrix)
 }
 front.instanceMatrix.needsUpdate=true
}
function skiDanger60(q,dt){
 skiFX60??=makeSkiEffects60()
 hideSkiEffects60()
 const {hawk,wings,slash}=skiFX60
 if(q.cave){
  const t=limit(min(858-p.x,p.x-648)/27,0,1)
  zoom+=(11-zoom)*t;pitch+=(.36-pitch)*t
 }
 q.prevX60??=p.x
 avalanche60(q,dt)
 q.prevX60=p.x
 const attack=now-q.slash
 if(attack<.37){
  slash.visible=true
  slash.position.set(p.x-attack*16,board.position.y-attack*16*sin(q.slope),p.z)
  slash.scale.setScalar(.74+attack*1.7)
 }
 q.passedBirds??=[]
 for(const x of [2470,2080,1190,605,315]){
  if(p.x<x&&p.x>x-52&&!q.bird&&!q.passedBirds.includes(x)){
   q.passedBirds.push(x);q.bird={distance:22,lane:p.z}
  }
 }
 const b=q.bird
 if(!b)return
 b.distance-=dt*(7+q.speed*.32)
 if(b.distance>8)b.lane+=(p.z-b.lane)*min(1,dt*6)
 let x=p.x-b.distance
 hawk.visible=true
 hawk.position.set(x,height(x,b.lane)+1.22+max(0,b.distance-5)*.21,b.lane)
 wings[0].rotation.x=sin(now*12)*.65;wings[1].rotation.x=-wings[0].rotation.x
 if(attack<.37&&b.distance<7&&abs(p.z-b.lane)<4&&q.air<3){
  hawk.visible=false;q.bird=null;q.kills++
  chime('hit');toast('击退冰隼 · 终点领取 1 雪晶')
 }else if(b.distance<=0){
  if(abs(p.z-b.lane)<1.7&&q.air<2.4){
   q.speed*=.53;q.collisions++;chime('heavy');toast('遭遇冰隼 · 换刃避开俯冲')
  }
  q.bird=null
 }
}
