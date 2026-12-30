export const radius=.24
export const fixedStep=1/120
export const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
export const deltaAngle=a=>Math.atan2(Math.sin(a),Math.cos(a))

export function classifySurface(ground,input){
 if(ground.kind==='rock')return 'rock'
 if(ground.kind!=='ground'||input.wood)return 'wood'
 if(input.icy)return 'ice'
 if(input.water>.055)return 'water'
 return input.depth>.13?'powder':'snow'
}

// Grounded and airborne motion share the same units. Gravity acts along the grade
// in the contact plane, and vertically only after losing support.
export function steer(p,m,input,h){
 const {dx,dz}=input,speed=Math.hypot(p.vx,p.vz)
 const strength=Math.min(1,Math.hypot(dx,dz))
 const x=dx/(strength||1),z=dz/(strength||1)
 let grip=input.grip
 const factors={snow:.95,ice:1,wood:1,rock:.9,water:.63,powder:1}
 const snow=m.surface==='powder'||m.surface==='snow'
 const effort=(snow?input.speed:1)*(input.actionScale??1)
 const base=(input.running?8.2:5.4)*factors[m.surface]*effort
 const grade=clamp(m.slope,-.75,.8)
 const target=base*(1-.41*grade)
 if(m.grounded){
  if(m.surface==='water')grip=8
  if(m.surface==='wood'||m.surface==='rock')grip=22
  const a=1-Math.exp(-grip*h)
  p.vx+=(x*target-p.vx)*a
  p.vz+=(z*target-p.vz)*a
  if(m.surface==='water'){
   p.vx+=(input.flowX||0)*h*3
   p.vz+=(input.flowZ||0)*h*3
  }
 }else if(strength){
  // Redirect a running jump gently, without discarding the run-up speed.
  const a=1-Math.exp(-2.3*h),v=Math.max(base,speed)
  p.vx+=(x*v-p.vx)*a;p.vz+=(z*v-p.vz)*a
 }
 if(strength&&!p.action&&!p.fallen){
  const turn=deltaAngle(Math.atan2(x,z)-p.face)
  const amount=clamp(turn,-h*14,h*14)
  p.face+=amount
  m.turn+=(amount/h-m.turn)*(1-Math.exp(-h*13))
 }else m.turn*=Math.exp(-10*h)
}

// Support height is measured at the capsule footprint. Sweep each axis so that
// diagonal input slides along a wall instead of sticking on the first contact.
export function sweep(world,p,m,dx,dz){
 const pieces=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.09))
 let blocked=false
 const move=(x,z)=>{
  const foot=world.support(x,z,m.y+(m.grounded?.235:0),radius)
  const step=m.grounded&&Math.abs(foot.y-m.y)<.28
  const y=step?foot.y:m.y
  if(!world.canStand(x,z,y,radius))return false
  p.x=x;p.z=z;m.y=y
  return true
 }
 for(let i=0;i<pieces;i++){
  const x=p.x+dx/pieces,z=p.z+dz/pieces
  if(move(x,z))continue
  if(dx&&!move(x,p.z)){blocked=true;p.vx=0}
  if(dz&&!move(p.x,z)){blocked=true;p.vz=0}
 }
 return blocked
}
export function landing(drop,surface,depth){
 const d=Math.max(0,drop-(surface==='powder'?Math.min(depth*3.8,2.2):surface==='water'?.9:0))
 if(d>=4)return ['slam',d>=7?1.13:.7]
 if(d>=2)return ['roll',.48]
 if(d>=.6)return ['land',.19]
 return ['land',.08]
}
