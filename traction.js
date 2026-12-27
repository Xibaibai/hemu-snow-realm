const unit=x=>Math.max(0,Math.min(1,x))
const rise=x=>{x=unit(x);return x*x*(3-2*x)}
const duration=1.26

// Distances are in metres, time in seconds. Grip is an exponential response
// rate, matching the velocity integrator used by the walking controller.
export function traction(p,cat,dt,surface,active,height,inputX=0,inputZ=0){
 if(!active){
  p.footing=null
  p.fallen=false
  return {grip:19,speed:1,fallen:false,started:false}
 }
 const foot=p.footing??={strain:0,rest:0,age:0,side:1}
 const track=unit(surface.track||0)
 const depth=Math.max(0,surface.depth||0)*(1-.74*track)
 const wet=unit((surface.water||0)/.012)
 const exposed=unit((surface.ice||0)/.012)*(1-rise(depth/.076))
 const slippery=unit(exposed+.19*wet*(1-exposed)+.14*track*unit((surface.depth||0)/.04))
 const effort=unit(depth/.42)
 const velocity=Math.hypot(p.vx,p.vz)
 const input=Math.hypot(inputX,inputZ)
 const alignment=input&&velocity?(inputX*p.vx+inputZ*p.vz)/(input*velocity):0
 const demand=input?unit((.83-alignment)*.95):.82
 foot.height=height
 foot.depth=effort
 foot.ice=exposed
 foot.rest=Math.max(0,foot.rest-dt)
 let started=false
 if(p.fallen){
  foot.age+=dt
  if(foot.age>=duration){
   p.fallen=false
   foot.age=0
   foot.rest=1.6
  }
 }else{
  // Accumulate overload briefly to filter brief direction jitter.
  const unstable=!foot.rest&&!p.action&&!p.air&&velocity>5.65&&slippery>.55
  const load=unstable?demand*slippery*unit((velocity-5.65)/1.45):0
  foot.strain=Math.max(0,foot.strain+dt*(load>.28?load:-2))
  if(foot.strain>=.018){
   foot.age=foot.strain=0
   foot.side=p.vz*inputX-p.vx*inputZ<0?-1:1
   p.face=Math.atan2(p.vx,p.vz)
   started=p.fallen=true
  }
 }
 const age=foot.age
 foot.sit=p.fallen?rise(age/.31)*(1-rise((age-.69)/.46)):0
 foot.flail=p.fallen?Math.sin(Math.PI*unit(age/.46)):0
 foot.push=p.fallen?Math.sin(Math.PI*unit((age-.58)/.68)):0
 const grip=p.fallen?1.55+6*rise((age-.22)/.45):19-slippery*(input?14.2:16.75)
 const speed=p.fallen?0:(1-.53*effort-.05*wet)*(1-.07*exposed)
 return {grip,speed,fallen:!!p.fallen,started}
}
