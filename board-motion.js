import {advanceBoard} from './freeride-physics.js'
import {updateTrick,finishTrick} from './freeride-tricks.js'

const {sin,cos,hypot,atan,max,min,abs}=Math
const step=1/120
export function startMotion(x,z,heading,y=0){
 return {x,z,y,heading,speed:0,vx:0,vz:0,edge:0,brake:0,tuck:0,land:0,charge:0,air:0,up:0,
  wind:0,cd:{},distance:0,style:0,grab:0,elapsed:0,slope:0,bank:0,surface:'hard',ground:y,
  jumpCount:0,peak:0,freeze:0}
}
export function takeOff(q,impulse){
 if(q.air)return
 q.air=.001;q.up=impulse+q.vx*(q.gx||0)+q.vz*(q.gz||0);q.charge=0;q.jumpCount++
}

// Terrain contacts are in world space. A lip falling away under the board
// must not drag a jump down with it. Narrow obstacles are swept in short steps.
function travel(q,h,terrain){
 const n=max(1,Math.ceil(q.speed*h/.095))
 for(let i=0;i<n;i++){
  const x=q.x+q.vx*h/n,z=q.z+q.vz*h/n
  const pass=(a,b)=>terrain.pass(a,b,q)
  if(pass(x,z)){q.x=x;q.z=z;continue}
  const before=q.speed
  if(q.vx&&pass(x,q.z)){q.x=x;q.vz=0}
  else if(q.vz&&pass(q.x,z)){q.z=z;q.vx=0}
  else q.vx=q.vz=0
  q.speed=hypot(q.vx,q.vz)
  if(before-q.speed>3){q.hit=true;q.wind=0}
 }
}
export function rideMotion(q,dt,input,terrain){
 q.elapsed+=min(dt,.12)
 q.message='';q.hit=false
 let contact
 while(q.elapsed>=step-1e-9){
  const h=step
  q.elapsed-=h
  if(!contact||hypot(q.x-contact.x,q.z-contact.z)>.28){
   contact=terrain?terrain.read(q):{gx:0,gz:Math.tan(input.slope||0),surface:input.icy?'ice':input.powder?'deep':'hard'}
   contact.x=q.x;contact.z=q.z
  }
  const {gx,gz,surface}=contact
  q.gx=gx;q.gz=gz;q.surface=surface
  q.land*=Math.exp(-9*h)
  q.freeze=max(0,q.freeze-h)
  if(!q.air){
   if(input.charge)q.charge=min(1,q.charge+2*h)
   else if(q.charge)takeOff(q,(3.1+4.4*q.charge)*(input.jump||1))
  }
  advanceBoard(q,h,{...input,gx,gz,surface,airborne:q.air>0,wind:input.wind&&!q.hit})
  if(q.freeze>0)q.vx=q.vz=q.speed=0
  const oldX=q.x,oldZ=q.z
  if(!q.air||q.safeX==null){q.safeX=q.x;q.safeY=q.y;q.safeZ=q.z}
  if(terrain)travel(q,h,terrain)
  else {q.x+=q.vx*h;q.z+=q.vz*h}
  q.distance+=hypot(q.x-oldX,q.z-oldZ)
  const floor=terrain?terrain.floor(q.x,q.z,q.y,q.air>0):0
  q.ground=floor
  const along=gx*sin(q.heading)+gz*cos(q.heading)
  const across=gx*cos(q.heading)-gz*sin(q.heading)
  const blend=1-Math.exp(-h*(q.air?4:19))
  q.slope+=(atan(along)-q.slope)*blend
  q.bank+=(atan(across)-q.bank)*blend
  if(!q.air&&q.y-floor>.38){
   q.up=q.vx*gx+q.vz*gz;q.air=q.y-floor;q.charge=0
  }
  if(!q.air){q.y=floor;continue}
  updateTrick(q,h)
  const next=q.y+h*(q.up-4.905*h)
  q.up-=9.81*h
  if(q.up>0&&terrain&&!terrain.clear(q.x,q.z,next))q.up=0
  else q.y=next
  q.air=max(0,q.y-floor)
  q.peak=max(q.peak,q.air)
  if(!q.air){
   if(terrain?.gap?.(q.x,q.z)){
    // A missed jump must never leave the rider on the unwalkable ravine floor.
    q.x=q.safeX;q.z=q.safeZ;q.ground=q.y=q.safeY
    q.vx=q.vz=q.speed=q.up=q.wind=q.grab=q.charge=0
    q.trick=null;q.freeze=.55;q.land=1
    q.message='未能越过断崖 · 已退回起跳处'
    q.elapsed=0
    break
   }
   const impact=abs(q.up-gx*q.vx-gz*q.vz)
   q.y=floor;q.land=min(1,.25+impact*.09);q.up=0
   if(terrain?.wet(q.x,q.z)){q.splash=true;break}
   if(impact>11){
    q.vx*=.64;q.vz*=.64;q.speed*=.64
    q.message='落差过大 · 缓冲减速';q.trick=null;q.grab=0
   }else q.message=finishTrick(q)
   contact=null
  }
 }
}
