// Ground attacks lock the same coordinates for the telegraph and the hit test.
// wind = seconds to contact, arc = half-angle, width = lane half-width.
const moves64={
 claw:{name:'裂雪爪',wind:.83,r:4.6,arc:1.31,damage:19},
 bite:{name:'扑咬',wind:.86,r:2,travel:5.8,jump:1,damage:18},
 sidestep:{name:'侧跳绕袭',wind:.47,r:0,travel:3.1,jump:.68,next:['bite']},
 tail:{name:'甩尾',wind:.77,r:5.2,low:true,damage:17},
 charge:{name:'冲锋',wind:1.2,width:1.75,speed:18,damage:28,strong:true},
 leap:{name:'三段飞扑',wind:.81,r:2.65,travel:8,jump:1.9,damage:16,next:['leap','leap']},
 howl:{name:'狼群合围',wind:1.25,r:3.65,damage:20},
 frenzy:{name:'狂暴连击',wind:.65,r:3.9,arc:1.65,damage:13,next:['frenzy','bite']},
 tusk:{name:'象牙上挑',wind:.92,r:5.8,arc:.48,damage:24,strong:true},
 trunk:{name:'长鼻横扫',wind:1,r:6.3,arc:1.96,low:true,damage:20},
 stomp:{name:'践踏',wind:.93,r:4.2,low:true,damage:22,next:['stomp']},
 slam:{name:'跃起砸地',wind:1.46,r:4.5,travel:10,jump:3.25,damage:28,strong:true},
 bash:{name:'侧撞',wind:.83,r:2.8,travel:3.75,damage:22,strong:true},
 quake:{name:'震冰',wind:1.55,r:11,low:true,damage:25},
 rock:{name:'投石',wind:1.52,r:3.25,damage:24,strong:true},
 horn:{name:'挑角',wind:.85,r:5.4,arc:.57,damage:24,strong:true},
 head:{name:'摆头横击',wind:.76,r:4.85,arc:2.04,damage:20},
 spin:{name:'回旋横扫',wind:1.02,r:6,damage:23,strong:true},
 rush:{name:'折返冲撞',wind:1.07,width:1.85,speed:16,damage:22,strong:true,next:['rush']},
 fissure:{name:'地裂',wind:1.28,width:1.8,length:17,low:true,damage:26,strong:true},
 wing:{name:'振翼击退',wind:1,r:8,arc:2.25,damage:16},
 frost:{name:'地面喷霜',wind:1.35,r:20,arc:.52,damage:29},
 ice:{name:'冰弹',wind:1.12,r:2.2,damage:17,next:['ice']},
 grab:{name:'龙爪擒拿',wind:.95,r:4.6,arc:.66,damage:21},
 storm:{name:'极寒风暴',wind:1.63,r:3.25,damage:23,strong:true}
}
const pools64=[
 {near:['claw','tail','bite','howl','sidestep'],far:['charge','leap','howl','bite']},
 {near:['tusk','trunk','stomp','bash','slam'],far:['charge','rock','quake','slam']},
 {near:['claw','horn','head','spin','slam'],far:['rush','fissure','slam']},
 {near:['claw','grab','wing','bite','tail'],far:['frost','ice','storm']}
]
function chooseMove64(g){
 const z=g.zone,d=D(g.b.x,g.b.z),near=d<=[3.7,4,4,4.5][z]
 if(z===0&&d>10)return 'charge'
 if(z===1&&d>11)return g.lastMove64==='rock'?'charge':'rock'
 if(z===2&&d>14)return 'rush'
 if(z===3&&d>20)return g.lastMove64==='ice'?'storm':'ice'
 if(near&&p.action?.charging&&g.lastMove64!==['sidestep','bash','horn','grab'][z])
  return ['sidestep','bash','horn','grab'][z]
 if(g.rage&&(g.rageCount64||0)%4===0)
  return [near?'frenzy':'leap','charge',near?'frenzy':'slam','storm'][z]
 if(g.stage>=2&&g.n%4===1)return ['leap','charge','rush','ice'][z]
 if(p.roll&&g.lastMove64!=='tail'&&near&&(z===0||z===3))return 'tail'
 const pool=pools64[z][near?'near':'far'],key=near?'near64':'far64'
 let i=g[key]||0
 if(pool[i%pool.length]===g.lastMove64)i++
 if(pool[i%pool.length]==='bite'&&d>7.8)i++
 g[key]=i+1
 return pool[i%pool.length]
}

function clearPose64(b){
 b.move64='';b.progress64=0;b.hit64=0;b.wind=0;b.air=0
}
function cancelBoss64(g){
 clearPose64(g.b)
 g.attack64=null;g.chain64=[];g.dragonHint='';g.dragonTarget=null
 g.b.flight=undefined;g.hint64=''
 if(g.warn)phase34(g.phase,g.timer)
}

function warn64(g,a){
 const {x,z,face,r,width,arc,wind,length,targets}=a
 const root=g.warn=effect(x,z,wind+.18,()=>{})
 if(width||arc){
  root.rotation.y=face
  for(const rim of [false,true]){
   const geo=width?new T.PlaneGeometry(2*width,rim?.12:length,4,rim?1:36)
    :new T.RingGeometry(rim?r-.11:0,r,48,rim?1:8,PI/2-arc,arc*2)
   geo.rotateX(PI/2)
   const m=mesh(root,geo,new T.MeshBasicMaterial({color:rim?0xffd080:0xff3424,transparent:true,
    opacity:rim?.95:.4,depthWrite:false,side:T.DoubleSide}),0,rim?.17:.14,width?(rim?length:length/2):0)
   m.castShadow=false;m.userData.dispose=true
  }
 }else for(const t of targets)danger60(root,t.x-x,t.z-z,r)
 groundWarning63(root)
 // Keep projectiles attached to their warning, so parries remove both.
 if(a.id==='ice'||a.id==='rock'){
  const rock=a.id==='rock',t=targets[0]
  const orb=mesh(root,gem,new T.MeshBasicMaterial({color:rock?0xb89672:0x65eeff}),0,2,0)
  orb.scale.setScalar(rock?.8:.42)
  a.orb=orb;a.drop=floorAt(t.x,t.z)-floorAt(x,z)
 }
}
function startMove64(g,id,follow=false){
 const b=g.b,z=g.zone,d=D(b.x,b.z),face=atan2(p.x-b.x,p.z-b.z)
 const a=g.attack64={...moves64[id],id,x:b.x,z:b.z,face}
 b.side64=-(b.side64||-1);b.face=face;b.move64=id;b.progress64=0;b.recoil=null
 if(!follow){
  g.n++;g.lastMove64=id;g.chain64=[...(a.next||[])]
  if(g.rage)g.rageCount64=(g.rageCount64||0)+1
  if(z===3)g.ground64=(g.ground64||0)+1
  if(g.stage>1&&id==='charge')g.chain64=['charge']
  if(id==='frenzy'&&z===2)g.chain64=['head','spin']
 }
 if(id==='slam'&&z===1){a.name='双足砸地';a.travel=0;a.jump=.78;a.r=6}
 if(id==='slam'&&z===2&&g.rage){
  startSlam(g);a.safe=true;a.wind=g.timer
 }else if(id==='quake'||id==='frost'){
  startSpecial60(g);a.wind=g.timer
 }else{
  a.wind*= (g.rage?.82:1)*(follow?.85:1)
  if(a.speed)a.length=min(29.7,max(7,d+4))
  a.distance=a.travel?min(a.travel,max(0,d-(id==='bite'?1:0))):0
  a.dir=face
  if(id==='bash'){b.face=face-b.side64*PI/2}
  if(id==='sidestep'){a.dir+=b.side64*1.78;a.distance=a.travel}
  if(id==='howl'){
   a.pack=[b,...animals].map(foe=>({foe,dir:atan2(p.x-foe.x,p.z-foe.z),
    travel:min(4.5,max(0,D(foe.x,foe.z)-1.9))}))
  }
  const aim=['howl','ice','rock','storm'].includes(id)
  a.targets=[aim?{x:p.x,z:p.z}:{x:b.x+sin(a.dir)*a.distance,z:b.z+cos(a.dir)*a.distance}]
  if(id==='storm')for(let j=0;j<5;j++){
   const t=face+j*2*PI/5
   a.targets.push({x:p.x+sin(t)*5.8,z:p.z+cos(t)*5.8})
  }
  phase34(id==='howl'?'special':a.speed?'rush':'sweep',a.wind)
  if(a.r||a.width)warn64(g,a)
 }
 a.recovery=g.chain64.length?.22:(a.strong?.94:.66)
 if(a.safe)a.recovery=1.25
 if(id==='quake'||id==='frost')a.recovery=1.1
 a.total=a.wind+(a.speed?a.length/a.speed:0)+a.recovery
 b.hit64=a.wind/a.total
 const tip=a.safe?'进入青色安全圈':id==='quake'?'贴近或跳起':a.low?'跳起或翻滚':a.width||a.arc?'横向闪避':id==='sidestep'?'留意扑咬':'离开红圈'
 g.hint64=a.name+' · '+tip
}

function advance64(b,dir,distance,dt,radius){
 if(distance<=0||dt<=0)return true
 const x=b.x,z=b.z
 advanceFoe63(b,sin(dir)*distance,cos(dir)*distance,radius)
 b.vx=(b.x-x)/dt;b.vz=(b.z-z)/dt
 return hypot(b.x-x,b.z-z)>=distance-.001
}
function wind64(g,a,dt){
 const b=g.b,u=limit(1-g.timer/a.wind,0,1),t=a.targets[0]
 b.wind=min(.78,max(.001,g.timer))
 if(a.orb){
  const f=limit((u-.28)/.72,0,1)
  a.orb.position.set((t.x-a.x)*f,2*(1-f)+a.drop*f+sin(f*PI)*3.5,(t.z-a.z)*f)
  a.orb.rotation.x=6*f
 }
 // Integrate a normalized travel curve. Even a short last frame cannot overshoot the mark.
 const f=limit((u-(a.pack?.6:.32))/(a.pack?.4:.68),0,1)
 const fraction=f-(a.last||0)
 a.last=f
 if(a.pack){
  for(const {foe,dir,travel} of a.pack)if(foe.hp&&!foe.stun)
   advance64(foe,dir,fraction*travel,dt,foe===b?.65:.5)
 }
 if(a.distance)advance64(b,a.dir,fraction*a.distance,dt,g.zone===0?.65:.85)
 if(a.jump)b.air=sin(PI*f)*a.jump
}
function contact64(g,a){
 const b=g.b,{id,x,z,r,face,length,width,arc}=a
 b.air=0
 let hit=false
 if(id==='howl')hit=a.pack.some(({foe})=>foe.hp&&!foe.stun&&D(foe.x,foe.z)<4)&&D(a.targets[0].x,a.targets[0].z)<r
 else if(id==='fissure'){
  const dx=p.x-x,dz=p.z-z,along=dx*sin(face)+dz*cos(face)
  hit=along>=0&&along<=length&&abs(dx*cos(face)-dz*sin(face))<width
  for(let i=2;i<length;i+=3){
   const X=x+i*sin(face),Z=z+i*cos(face)
   burst(X,Z,0x84eaff,width);impactTerrain63(X,Z,width,'quake')
  }
 }else if(arc)hit=D(x,z)<r&&cos(atan2(p.x-x,p.z-z)-face)>cos(arc)
 else if(a.travel)hit=D(b.x,b.z)<r&&D(a.targets[0].x,a.targets[0].z)<r
 else hit=a.targets.some(t=>D(t.x,t.z)<r)
 if(a.low&&max(p.air,villageRide60?.air||0)>.39)hit=false
 if(id!=='sidestep'&&id!=='fissure')for(const t of a.travel?[b]:a.targets){
  burst(t.x,t.z,g.zone===0?0xffb45e:0x8deaff,r)
  if(['slam','stomp','rock'].includes(id))impactTerrain63(t.x,t.z,r,'quake')
  if(id==='storm')addIce(t.x,t.z,false)
 }
 if(hit&&hurt(a.damage,b,!!a.strong)){
  if(id==='grab'||id==='wing'){
   const dir=atan2(p.x-b.x,p.z-b.z),speed=id==='grab'?-21:32
   g.kx=sin(dir)*speed;g.kz=cos(dir)*speed
   if(id==='grab'&&!villageRide60){
    a.carry=true;p.air=max(.01,p.air);p.vy=7.2;p.down=.95
    a.recovery=.98
    a.total=a.wind+a.recovery;b.hit64=a.wind/a.total
   }
  }
 }
 if(a.strong){chime('heavy');g.shake=.2}
 phase34('recover',a.recovery)
}
function charge64(g,a,dt){
 const b=g.b,step=min(dt,max(0,g.timer+dt))*a.speed
 const moved=advance64(b,a.face,step,dt,.8)
 if(step)impactTerrain63(b.x,b.z,a.width,'charge')
 if(!a.hit&&D(b.x,b.z)<a.width){hurt(a.damage,b,true);a.hit=true}
 if(moved&&!pillarCrash(b)&&g.timer>0)return
 burst(b.x,b.z,0xffd27b,3)
 if(moved&&g.chain64.length){phase34('recover',a.recovery);return}
 cancelBoss64(g);phase34('dazed',2.4);b.stun=g.timer;g.guard=0
}
function fly64(g,dt){
 const b=g.b
 dragonStep63(g,dt)
 if(g.phase==='dazed'){
  g.ground64=0;clearPose64(b)
 }else if(g.phase!=='hunt'){
  b.move64=({ascend:'takeoff',orbit:'',frostAim:'breath',breath:'breath',diveAim:'dive',dive:'dive'})[g.phase]
  const u=limit(1-g.timer/g.flightTime,0,1)
  b.hit64=.6
  b.progress64=g.phase==='frostAim'||g.phase==='diveAim'?u*.6:g.phase==='breath'||g.phase==='dive'?.6+u*.4:u
  b.side64=1
 }
 g.hint64=g.dragonHint||''
}
function bossStep64(g,dt){
 const b=g.b,dragon=g.zone===3
 if(g.phase==='dazed'){
  if(g.attack64)cancelBoss64(g)
  if(g.timer>0)return
  cancelBoss64(g);b.stun=0;b.recoil=null;phase34('hunt',.54);return
 }
 if(dragon&&(g.phase==='hunt'&&(g.ground64===undefined||g.ground64>=4)||b.flight)){
  if(b.progress64===undefined)clearPose64(b)
  fly64(g,dt);return
 }
 if(g.phase==='hunt'){
  clearPose64(b)
  if(b.stun){g.timer+=dt;return}
  if(g.timer>0){huntBoss63(g,dt);return}
  startMove64(g,dragon||g.lastMove64||g.n?chooseMove64(g):['howl','quake','claw'][g.zone])
  return
 }
 const a=g.attack64
 if(!a)return
 if(g.phase==='recover'){
  if(a.carry)b.air=1.8*sin(PI*limit(1-g.timer/a.recovery,0,1))
  b.progress64=limit(1-g.timer/a.total,0,1)
  g.hint64=g.chain64.length?'连招 · 留意下一击':'收招 · 趁机反击'
  if(g.timer>0)return
  if(g.chain64.length){startMove64(g,g.chain64.shift(),true);return}
  cancelBoss64(g);phase34('hunt',g.rage?.58:1.04);return
 }
 if(g.phase==='charge'){
  b.progress64=limit(1-(g.timer+a.recovery)/a.total,0,1)
  charge64(g,a,dt);return
 }
 b.progress64=limit((a.wind-g.timer)/a.total,0,b.hit64)
 if(a.safe){slamTick(g);return}
 if(a.id==='quake'||a.id==='frost'){resolveSpecial60(g);return}
 wind64(g,a,dt)
 if(g.timer>0)return
 if(a.speed){phase34('charge',a.length/a.speed);return}
 contact64(g,a)
}
