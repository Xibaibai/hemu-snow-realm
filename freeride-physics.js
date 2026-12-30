// Resistance in m/s^2, lateral velocity damping in 1/s and full braking in m/s^2.
const snow={
 hard:   {drag:.75,bite:13,stop:18},
 powder: {drag:1.55,bite:10,stop:19},
 deep:   {drag:2.8,bite:8,stop:20},
 ice:    {drag:.18,bite:1.5,stop:11},
 wood:   {drag:1.1,bite:7,stop:15}
}

// One substep (h <= 1/120 s). The caller handles contact, jumps and position.
export function advanceBoard(q,h,{
 gx=0,gz=0,surface='hard',push,brake,turn=0,wind,speed=1,grip=1,airborne
}){
 const {drag,bite,stop}=snow[surface]??snow.hard
 const follow=1-Math.exp(-10*h)
 q.brake=(q.brake??0)*(1-follow)+Number(!!brake)*follow
 q.tuck=(q.tuck??0)*(1-follow)+Number(!!push&&!brake)*follow
 const response=1-Math.exp(-(surface==='ice'?5:11)*grip*h)
 q.edge=(q.edge??0)*(1-response)+turn*response

 let vx=q.vx??0,vz=q.vz??0
 const rate=airborne ? .85 : 2.55-Math.min(1.48,.065*Math.hypot(vx,vz))
 q.heading+=q.edge*rate*h
 if(!airborne){
  const x=Math.sin(q.heading),z=Math.cos(q.heading)
  // Horizontal projection of gravity onto y = gx*x + gz*z + c.
  const gravity=9.81/(1+gx*gx+gz*gz)
  const forward=vx*x+vz*z
  // Taper propulsion without capping the speed gained on a descent.
  const limit=(wind?26:15)*speed
  const taper=Math.max(0,1-Math.max(0,forward/limit)**2)
  const drive=brake ? 0 : (wind?17:9*q.tuck)*speed*taper
  vx+=(drive*x-gravity*gx)*h
  vz+=(drive*z-gravity*gz)*h

  // Edges resist only motion across the board. On ice the old direction persists.
  const slip=(vx*z-vz*x)*(1-Math.exp(-bite*grip*h))
  vx-=slip*z
  vz+=slip*x
  const v=Math.hypot(vx,vz)
  const resistance=drag+.011*(v/speed)**2+stop*grip*q.brake
  const keep=v>0?Math.max(0,1-resistance*h/v):0
  vx*=keep
  vz*=keep
 }
 q.vx=vx
 q.vz=vz
 q.speed=Math.hypot(vx,vz)
}
