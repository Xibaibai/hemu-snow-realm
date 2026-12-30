import {clamp,radius} from './character-physics.js'
const smooth=t=>t*t*(3-2*t)
export const hanging=m=>m?.state==='hang'||m?.state==='shimmy'
export const crossing=m=>m?.state==='climb'||m?.state==='vault'

export function findEdge(world,p,m,range=1.25){
 if(!m||m.grabDelay>0||p.fallen||p.action||crossing(m))return null
 if(hanging(m))return m.edge
 const e=world.ledge(p.x,p.z,m.y,Math.sin(p.face),Math.cos(p.face),range)
 if(!e||e.y-m.y>(m.grounded?2.25:1.87)||e.y-m.y<.26)return null
 return e
}
function hand(p,m){
 const e=m.edge
 m.handY=e.y-m.y
 m.handZ=(p.x-e.x)*e.nx+(p.z-e.z)*e.nz
 p.face=Math.atan2(-e.nx,-e.nz)
}
function hang(world,p,m,e){
 const x=e.x+.36*e.nx,z=e.z+.36*e.nz
 const support=world.support(x,z,m.y+.1,radius)
 const y=Math.max(support.y,e.y-1.52)
 if(!world.canStand(x,z,y,radius))return false
 Object.assign(m,{state:'hang',age:0,duration:0,grounded:false,vy:0,edge:e,y})
 p.x=x;p.z=z;p.vx=p.vz=0
 hand(p,m)
 return true
}
function crossingPose(path,t){
 const {from,to,clear}=path
 const u=smooth(clamp((t-.3)/.43,0,1))
 const y=t<.35?from.y+(clear-from.y)*smooth(t/.35):clear+(to.y-clear)*smooth(clamp((t-.65)/.35,0,1))
 return {x:from.x+(to.x-from.x)*u,z:from.z+(to.z-from.z)*u,y}
}
function cross(world,p,m,e,vault){
 const from={x:p.x,y:m.y,z:p.z}
 const distance=vault?.96:.48
 const x=e.x-distance*e.nx,z=e.z-distance*e.nz
 const dest=world.sample(x,z,radius)
 if(dest.y>e.y+.78||(!vault&&dest.y<e.y-.45)||dest.y<e.y-1.8)return false
 if(!world.canStand(x,z,dest.y,radius))return false
 const path={from,to:{x,z,y:dest.y},clear:Math.max(dest.y,e.y)+.22}
 // Check the full arc, not just the destination. A second, taller crate or
 // a neighbouring roof can block the pull-up while the hands still fit.
 for(let j=1;j<=18;j++){
  const a=crossingPose(path,j/18)
  if(!world.canStand(a.x,a.z,a.y,radius))return false
 }
 Object.assign(m,{edge:e,state:vault?'vault':'climb',age:0,duration:vault?.45:.66,vy:0,grounded:false,path})
 p.vx=p.vz=0;hand(p,m)
 return true
}
export function grasp(world,p,m,e){
 if(!e)return false
 if(hanging(m))return cross(world,p,m,e,false)
 if(e.kind==='fence'&&m.grounded&&e.y-m.y<1.55)return cross(world,p,m,e,true)
 if(m.grounded&&e.y-m.y<1.3)return cross(world,p,m,e,false)
 return hang(world,p,m,e)
}
export function parkourStep(world,p,m,input){
 if(hanging(m)){
  const side=input.side||0,e=m.edge
  const next=side?'shimmy':'hang'
  if(next!==m.state){m.state=next;m.age=0}
  if(side){
   const x=p.x+e.nz*side*input.h*1.7,z=p.z-e.nx*side*input.h*1.7
   const ledge=world.ledge(x,z,m.y,-e.nx,-e.nz,.65)
   if(ledge&&ledge.object===e.object&&Math.abs(ledge.y-e.y)<.13){
    const age=m.age
    if(hang(world,p,m,ledge)){m.age=age;m.state='shimmy'}
   }
  }
  m.side=side
  return true
 }
 if(!crossing(m))return false
 const t=clamp(m.age/m.duration,0,1),a=crossingPose(m.path,t)
 if(!world.canStand(a.x,a.z,a.y,radius)){
  releaseEdge(p,m,false);return true
 }
 p.x=a.x;p.z=a.z;m.y=a.y
 hand(p,m)
 if(t>=1){
  Object.assign(m,{state:'land',duration:.14,age:0,grounded:true,peak:m.y,vy:0,impact:1,drop:0,
   edge:null,path:null,handY:0,handZ:0,grabDelay:0})
 }
 return true
}
export function releaseEdge(p,m,jump){
 const e=m.edge
 Object.assign(m,{edge:null,path:null,handY:0,handZ:0,age:0,duration:0,state:jump?'jump':'fall',
  vy:jump?7:0,grounded:false,peak:m.y,grabDelay:.45,side:0})
 p.vx=e.nx*(jump?5:.8);p.vz=e.nz*(jump?5:.8)
 if(jump)p.face=Math.atan2(e.nx,e.nz)
}
