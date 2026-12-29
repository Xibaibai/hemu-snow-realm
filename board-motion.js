// Village snowboarding uses the camera's initial bearing. Speed in m/s, yaw in radians.
export function startMotion(x,z,heading){
 return {heading,speed:0,edge:0,brake:0,tuck:0,land:0,charge:0,air:0,up:0,
  lastX:x,lastZ:z,wind:0,ice:0,cd:{},distance:0}
}
export function rideMotion(q,dt,{push,brake,turn=0,slope=0,powder=0,icy,charge,wind,speed=1,grip=1,jump=1}){
 const follow=1-Math.exp(-9*dt)
 q.brake+=(Number(!!brake)-q.brake)*follow
 q.tuck+=(Number(!!push)-q.tuck)*follow
 q.edge+=(turn-q.edge)*(1-Math.exp(-(icy?4:10)*grip*dt))
 q.heading+=dt*q.edge*(q.air?.85:2.4-Math.min(.85,q.speed*.05))*grip
 q.land*=Math.exp(-9*dt)
 if(!q.air){
  const resistance=(icy?.26:1.05+2.2*powder)+.023*q.speed*q.speed+
   (brake?18*grip*(icy?.65:1):0)+Math.abs(q.edge)*.8
  const force=(wind?20:push&&!brake?10*speed:0)-resistance-9.81*Math.sin(slope)
  q.speed=Math.max(0,Math.min((wind?22:13)*speed,q.speed+force*dt))
  if(charge)q.charge=Math.min(1,q.charge+dt*1.95)
  else if(q.charge){q.air=.001;q.up=(2.9+3.2*q.charge)*jump;q.charge=0}
 }
 if(q.air){
  q.air+=q.up*dt-4.905*dt*dt
  q.up-=9.81*dt
  if(q.air<=0){q.land=1;q.air=q.up=0}
 }
}
