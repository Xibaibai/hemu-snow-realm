// The base pose is rebuilt every frame. Only spring coordinates persist between
// frames; additive offsets never feed back into the sword/contact animation.
const limit=(n,cap=1)=>Math.max(-cap,Math.min(cap,n))
function spring(rate){
 let x=0,v=0
 return (target,dt)=>{
  const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps
  for(let i=0;i<steps;i++){
   v+=((target-x)*rate*rate-1.48*rate*v)*h
   x+=v*h
  }
  return x
 }
}
export function createSecondaryMotion({tail,scarf,cloak,blade,ears,hat}){
 const stream=spring(9),lateral=spring(7),bob=spring(16),balance=spring(11)
 const cloth=scarf.map((_,i)=>spring(16-i*.42))
 const joints=tail.map((_,i)=>spring(19-i*.63))
 let speed=0
 return function secondary({p,t,dt,yaw,turn,moving,windX=0,windZ=0}){
  dt=Math.min(.1,Math.max(0,dt))
  const along=windX*Math.sin(yaw)+windZ*Math.cos(yaw)
  const cross=windX*Math.cos(yaw)-windZ*Math.sin(yaw)
  const wind=lateral(limit(cross/9),dt)
  const taut=stream(limit((moving-along)/11),dt)
  const accel=limit((moving-speed)/Math.max(.016,dt)/28)
  speed=moving
  const m=p.motion,land=m&&m.age<.24&&['land','slam','roll','bump'].includes(m.state)
  const impulse=land?limit(m.impact/11)*(1-m.age/.24):0
  const bounce=bob(limit(.55*accel-.93*impulse+.045*(m?.vy||0)),dt)
  const lean=balance(limit(turn*.76+wind*.34),dt)
  const flutter=.06+.075*Math.abs(taut)+.085*Math.abs(wind)
  // The collar and tail attach on opposite shoulders. Constrain roots to the
  // rear hemisphere, then carry the bend down each chain with a phase lag.
  for(let i=0;i<scarf.length;i++){
   const wave=Math.sin(t*8-i*.57)
   const fold=cloth[i](limit(-wind+.54*lean+.31*wave),dt)
   const sway=joints[i](limit(lean+.32*Math.sin(t*3-i*.37)),dt)
   const a=scarf[i].rotation,b=tail[i].rotation
   a.x=limit(a.x+(i?.03:.29)*taut+flutter*.28*wave-(i?.02:.17)*bounce,i?.119:.6)
   a.y=limit(a.y+(i?.052:.4)*fold,i?.091:1.08)
   b.x=limit(b.x+(i?.013:.23)*bounce,i?.13:.49)
   b.y=limit(b.y+(i?.031:.35)*sway,i?.12:1.1)
   if(!i){a.y=Math.min(-.23,a.y);b.y=Math.max(.25,b.y)}
  }
  cloak.rotation.x=Math.max(.28,Math.min(1.35,cloak.rotation.x+.32*taut-.15*bounce))
  cloak.rotation.z=limit(cloak.rotation.z+.32*wind-.11*lean,.52)
  hat.rotation.set(.072*bounce,0,.062*lean)
  for(const ear of ears)ear.rotation.x+=.16*bounce-.046*taut
  if(!p.action&&blade.pivot.visible){
   blade.pivot.rotateX(.09*bounce)
   blade.pivot.rotateZ(-.08*lean)
  }
 }
}
