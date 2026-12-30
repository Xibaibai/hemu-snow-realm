import {fixedStep,radius,clamp,classifySurface,steer,sweep,landing} from './character-physics.js'
import {hanging,crossing,findEdge,grasp,parkourStep,releaseEdge} from './parkour.js'

const {hypot,sin,cos}=Math
const locked=m=>crossing(m)||hanging(m)||['roll','slam','recover'].includes(m?.state)
function enter(m,state,duration=0){
 if(m.state===state)return
 m.state=state;m.age=0;m.duration=duration
}
export function createController({p,world,floorAt}){
 let elapsed=0,jumpBuffer=0
 function reset(){
  p.motion=null;elapsed=jumpBuffer=0
  p.footing=null;p.fallen=false
 }
 function place(y=floorAt(p.x,p.z)){
  p.motion={state:'idle',age:0,duration:0,y,grounded:true,peak:y,vy:0,slope:0,drop:0,
   impact:0,turn:0,side:0,handY:0,handZ:0,grabDelay:0,rollDelay:0,surface:'snow',windX:0,windZ:0,
   shadowY:y,coyote:0,bumpDelay:0}
  return p.motion
 }
 function press(key){
  const m=p.motion||place()
  if(p.action||p.fallen)return
  if(hanging(m)){
   if(key==='x'||key===' ')releaseEdge(p,m,key===' ')
   return
  }
  if(locked(m))return
  if(key===' ')jumpBuffer=.14
  if(key==='control'&&m.grounded&&m.rollDelay<=0){
   const v=hypot(p.vx,p.vz)
   if(v>.6)p.face=Math.atan2(p.vx,p.vz)
   enter(m,'roll',.43);m.rollDelay=.8;m.impact=0
   m.rollSpeed=8.4;jumpBuffer=0
  }
 }
 function edge(){
  const m=p.motion
  return m&&(!locked(m)||hanging(m))?findEdge(world,p,m):null
 }
 function interact(){
  const m=p.motion,e=edge()
  if(!e)return false
  jumpBuffer=0
  return grasp(world,p,m,e)
 }
 function tick(h,input,m){
  m.age+=h
  m.grabDelay-=h;m.rollDelay-=h;m.bumpDelay-=h
  if(parkourStep(world,p,m,input))return
  if(m.duration>0&&m.age>=m.duration){
   if(m.state==='slam')enter(m,'recover',.42)
   else enter(m,'idle')
  }
  const ground=world.support(p.x,p.z,m.y+.22,radius)
  m.surface=classifySurface(ground,input)
  const speed=hypot(p.vx,p.vz)
  const sx=sin(p.face),sz=cos(p.face)
  const sample=(dx,dz)=>world.support(p.x+dx,p.z+dz,m.y+.59,radius).y
  let gx=sample(.36,0)-sample(-.36,0),gz=sample(0,.36)-sample(0,-.36)
  if(ground.kind!=='ground'&&Math.abs(gx)>.85)gx=0
  if(ground.kind!=='ground'&&Math.abs(gz)>.85)gz=0
  const grade=Math.atan((sx*gx+sz*gz)/.72)
  m.slope+=(grade-m.slope)*(1-Math.exp(-16*h))
  if(m.grounded)m.coyote=.09
  else m.coyote-=h
  if(jumpBuffer>0&&m.coyote>0&&!locked(m)&&!p.fallen&&!p.action){
   m.peak=m.y;m.vy=8.55;m.grounded=false;m.coyote=jumpBuffer=0
   enter(m,'jump')
  }
  jumpBuffer-=h
  const steep=m.grounded&&ground.kind==='ground'&&hypot(gx,gz)>.88
  if(m.state==='roll'){
   const v=m.rollSpeed*(1-.65*m.age/m.duration)
   p.vx=sx*v;p.vz=sz*v
  }else if(m.state==='slam'||m.state==='recover'){
   p.vx=p.vz=0
  }else if(steep){
   const a=(1-Math.exp(-5*h))
   p.vx+=(-gx*4.8-p.vx)*a;p.vz+=(-gz*4.8-p.vz)*a
  }else steer(p,m,input,h)
  if(m.grounded&&!p.fallen&&!locked(m)&&Math.abs(input.dx)+Math.abs(input.dz)>0){
   const rise=world.support(p.x+p.vx*h,p.z+p.vz*h,m.y+.51,radius).y-m.y
   if(rise>.235&&rise<=.5&&world.canStand(p.x+p.vx*h,p.z+p.vz*h,m.y+rise,radius))m.y+=rise
  }
  const struck=sweep(world,p,m,p.vx*h,p.vz*h)
  if(struck&&m.grounded&&!p.fallen&&!locked(m)&&!p.action){
   if(input.running&&speed>3){
    const e=findEdge(world,p,m,.58)
    if(e?.kind==='fence'&&grasp(world,p,m,e))return
   }
   if(speed>5.7&&m.bumpDelay<=0&&hypot(p.vx,p.vz)<speed*.65){
    m.bumpDelay=.46;m.impact=speed;enter(m,'bump',.2)
   }
  }
  const floor=world.support(p.x,p.z,m.y+.03,radius)
  if(m.grounded&&floor.y<m.y-.27){
   m.peak=m.y;m.grounded=false;m.vy=0;enter(m,'fall')
  }
  if(!m.grounded){
   // Cutting the ascent early gives a short hop; hold through the apex for 2 m.
   if(!input.held&&m.vy>5.65)m.vy=5.65
   const target=m.y+m.vy*h-9*h*h
   m.vy-=18*h
   if(m.vy>0&&!world.canStand(p.x,p.z,target,radius))m.vy=0
   else m.y=target
   m.peak=Math.max(m.peak,m.y)
   if(m.vy<=0)enter(m,'fall')
   if(m.vy<=0&&m.y<=floor.y){
    m.y=floor.y;m.grounded=true;m.impact=-m.vy;m.vy=0;m.drop=m.peak-m.y
    const [state,duration]=landing(m.drop,m.surface,input.depth)
    enter(m,state,duration)
    if(state==='roll'){m.rollSpeed=clamp(speed,3,7);m.rollDelay=.7}
    if(state==='slam')p.vx=p.vz=0
   }else if(struck&&m.vy<2&&input.dz*sz+input.dx*sx>.4){
    const e=findEdge(world,p,m,.64)
    if(e&&e.y-m.y>.6&&e.kind==='roof')grasp(world,p,m,e)
   }
  }else{
   m.y=floor.y
   if(!m.duration){
    const v=hypot(p.vx,p.vz)
    const moving=hypot(input.dx,input.dz)>.01
    if(p.fallen)enter(m,'slide')
    else if(steep)enter(m,'slide')
    else if(!moving&&speed>4.1)enter(m,'brake',.21)
    else if(Math.abs(m.turn)>5.5&&v>2.1)enter(m,'turn')
    else enter(m,v<.15?'idle':v<3.25?'walk':v<6.3?'run':'sprint')
   }
  }
 }
 function step(dt,input){
  const m=p.motion||place()
  elapsed+=Math.min(.12,dt)
  m.windX=input.windX||0;m.windZ=input.windZ||0
  input.h=fixedStep
  while(elapsed>=fixedStep-1e-9){
   tick(fixedStep,input,m);elapsed-=fixedStep
  }
  m.shadowY=world.support(p.x,p.z,m.y,radius).y
 }
 function footHeight(x,z){
  const m=p.motion
  if(!m)return floorAt(x,z)
  const floor=world.support(x,z,m.y+.24).y
  return Math.abs(m.y-floor)<.32?floor:m.y
 }
 return {step,press,place,edge,interact,reset,footHeight,
  busy:()=>locked(p.motion),hanging:()=>hanging(p.motion)}
}
