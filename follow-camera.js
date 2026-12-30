import {Vector3} from 'three'

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const ease=(rate,dt)=>1-Math.exp(-rate*dt)

// Probe a narrow camera boom in world space. Any roof or obstruction shortens
// it immediately; the stored distance only smooths the unobstructed return.
function clearance(world,start,dir,zoom){
 const radius=.23
 for(let t=.38;t<=zoom+.38;t+=.38){
  const d=Math.min(t,zoom),x=start.x+d*dir.x,z=start.z+d*dir.z,y=start.y+d*dir.y
  const hit=world.intersects?world.intersects(x,z,y,radius):world.sample(x,z).y>=y-radius
  if(hit)return Math.max(.25,d-.42)
 }
 return zoom
}

export function createFollowCamera({cam,focus,world}){
 const baseFov=cam.fov,target=new Vector3(),dir=new Vector3()
 let length=0,vertical=0,tilt=0,enabled=false
 return function follow({dt,p,angle,zoom,pitch,look,active,ride,combat,shake=1}){
  const m=ride||combat||p.motion
  const speed=active&&!look?(ride?.speed??Math.hypot(p.vx,p.vz)):0
  const widen=ride?clamp((speed-4)/18,0,1):clamp((speed-4.9)/3.3,0,1)
  const fov=baseFov+(ride?8:4.2)*widen
  if(ride){
   zoom+=5.5*widen
   pitch+=clamp(-ride.slope*.74,-.18,.57)
  }
  if(Math.abs(fov-cam.fov)>.001){
   cam.fov+=(fov-cam.fov)*ease(6,dt)
   cam.updateProjectionMatrix()
  }
  if(!active||!m){enabled=false;return focus}
  const grip=m.state==='hang'||m.state==='shimmy'||m.state==='climb'
  const descent=clamp((-(m.vy||0)-3)/10,0,1)
  if(!enabled||Math.abs(vertical-focus.y)>5){
   enabled=true;length=zoom;vertical=focus.y;tilt=0
  }
  tilt+=((grip?-.23:descent*.24)-tilt)*ease(7,dt)
  // Main focus already lags behind planar motion. Filter jump height once
  // more and partially anticipate long drops so the landing stays visible.
  vertical+=(focus.y-vertical)*ease(ride?22:m.grounded?17:7,dt)
  target.copy(focus)
  target.y=vertical-.65*descent
  const sin=Math.sin(angle),cos=Math.cos(angle)
  function aim(elevation){
   const horizontal=Math.cos(elevation)
   dir.set(sin*horizontal,Math.sin(elevation),cos*horizontal)
   return clearance(world,target,dir,zoom)
  }
  const elevation=clamp(pitch+tilt,.08,1.33)
  let room=aim(elevation)
  const tight=clamp((11-Math.min(length,room))/7,0,1)
  if(tight||grip){
   // Track the shoulders instead of looking over the head when the wall
   // behind the character leaves only a few metres of camera travel.
   const weight=grip?1:tight
   target.x+=(p.x-target.x)*weight
   target.z+=(p.z-target.z)*weight
   target.y+=(m.y+(grip?1.25:.99)-target.y)*weight
   room=aim(elevation)
   if(room<3.2){
    // At a very tight corner, raise the lens instead of entering the cat.
    const steep=clamp(elevation+(3.2-room)*.49,elevation,1.49)
    room=Math.min(6.5,aim(steep))
   }
  }
  // Retain pinch and wheel control even when a wall limits the full range.
  const constrained=clamp(2*(1-room/zoom),0,1)
  const limit=room*(1-.58*constrained*clamp(1-zoom/26,0,1))
  if(limit<length)length=limit
  else length+=(limit-length)*ease(5.8,dt)
  cam.position.copy(target).addScaledVector(dir,length)
  if(shake&&m.age<.38&&['land','slam','bump','roll'].includes(m.state)){
   const amount=clamp((m.impact-3)*.013,0,.12)*shake
   cam.position.y+=amount*Math.sin(m.age*48)*Math.exp(-m.age*12)
  }
  return target
 }
}
