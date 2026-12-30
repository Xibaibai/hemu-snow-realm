import {DynamicDrawUsage,IcosahedronGeometry,InstancedMesh,MeshBasicMaterial,MeshLambertMaterial,Object3D,PlaneGeometry} from 'three'

function windNoise(){
 let context,source,filter,gain,noise
 return (sound,speed)=>{
  const rush=Math.min(1,Math.max(0,(speed-5)/18))
  if(source&&(!rush||context!==sound||context.state!=='running')){
   const t=context.currentTime
   gain.gain.setTargetAtTime(0,t,.035)
   source.stop(t+.18)
   source=null
  }
  if(!rush||sound?.state!=='running')return
  if(!source){
   if(context!==sound){
    context=sound
    noise=context.createBuffer(1,context.sampleRate*2,context.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1
   }
   source=context.createBufferSource()
   source.buffer=noise;source.loop=true
   filter=context.createBiquadFilter()
   filter.type='lowpass';filter.Q.value=.45
   gain=context.createGain()
   gain.gain.value=0
   source.connect(filter).connect(gain).connect(context.destination)
   source.start()
  }
  gain.gain.setTargetAtTime(.29*rush*rush,context.currentTime,.095)
  filter.frequency.setTargetAtTime(290+1350*rush,context.currentTime,.14)
 }
}

export function createRideEffects({scene,nature}){
 const wind=windNoise(),dummy=new Object3D()
 function instances(name,geometry,material,capacity){
  const mesh=new InstancedMesh(geometry,material,capacity)
  mesh.name=name;mesh.count=0
  mesh.visible=mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  scene.add(mesh)
  return mesh
 }
 const flakes=Array.from({length:144},()=>({}))
 const cuts=Array.from({length:144},()=>({}))
 const spray=instances('Board spray',new IcosahedronGeometry(1,0),
  new MeshLambertMaterial({color:0xeaf7ff}),flakes.length)
 const tracks=instances('Board tracks',new PlaneGeometry().rotateX(-Math.PI/2),
  new MeshBasicMaterial({color:0x507597,transparent:true,opacity:.36,depthWrite:false,
   polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),cuts.length*2)

 let x,y,z,land=0,carry=0,spacing=0,n=0,next=0
 function contact(p,q,dt){
  const impact=q&&!q.air&&q.land>land?q.land:0
  land=q?.land||0
  if(!q||q.air||q.surface==='wood'){
   x=undefined;carry=spacing=0
   return
  }
  const ice=q.surface==='ice'
  const turn=Math.abs(q.edge),force=.38+.65*turn+.92*q.brake
  const loose=ice?.42:q.surface==='deep'?1.5:q.surface==='powder'?1.15:.72
  const dx=Math.sin(q.heading),dz=Math.cos(q.heading)
  carry+=Math.min(24,q.speed)*dt*force*loose*6
  const burst=Math.round(34*impact*loose)
  const count=burst+Math.floor(carry)
  carry%=1
  for(let i=0;i<count&&spray.count<flakes.length;i++){
   const f=flakes[spray.count++],hit=i<burst
   const side=Math.random()<(hit?.5:.5-.4*q.edge)?1:-1
   const back=hit?Math.random()-.5:.38+.38*Math.random()
   const strength=hit?.8+impact:Math.min(1.65,force+.25*loose)
   const lateral=side*strength*(.55+2*Math.random())
   f.x=p.x-back*dx+.16*side*dz;f.z=p.z-back*dz-.16*side*dx
   f.y=q.y+.06
   f.vx=lateral*dz-back*dx*strength
   f.vz=-lateral*dx-back*dz*strength
   f.vy=strength*(1.1+1.65*Math.random())
   f.life=.25+.42*Math.random()
   f.size=(ice?.013:.034)*(.8+Math.random())*Math.sqrt(loose)
  }
  if(ice){x=undefined;spacing=0;return}
  const u=p.x-x,v=p.z-z,d=Math.hypot(u,v)
  if(d<.12)return
  if(d<=3&&Math.abs(q.y-y)<1){
   // Store each actual chord including pitch, so marks stay on the ridden slope.
   const cut=cuts[next]
   next=(next+1)%cuts.length
   n=Math.min(n+1,cuts.length)
   cut.x=x+u/2;cut.y=(y+q.y)/2+.018;cut.z=z+v/2
   cut.yaw=Math.atan2(u,v);cut.pitch=-Math.atan2(q.y-y,d)
   cut.length=Math.hypot(d,q.y-y)+.025
   cut.width=.054+.035*turn+.06*q.brake
   cut.life=2.4
   spacing+=d
   while(spacing>=.2){
    spacing-=.2
    if(!q.roof)nature.track(p.x-u*spacing/d,p.z-v*spacing/d,.21+.1*q.brake,.86)
   }
  }else spacing=0
  x=p.x;y=q.y;z=p.z
 }
 function drawCuts(dt){
  if(!n)return
  tracks.count=0
  // Read newest first. Once one expires, all older segments expire with it.
  for(let i=0;i<n;i++){
   const c=cuts[(next+cuts.length-1-i)%cuts.length]
   c.life-=dt
   if(c.life<=0){
    n=i
    break
   }
   dummy.rotation.set(c.pitch,c.yaw,0,'YXZ')
   dummy.scale.set(c.width*Math.min(1,c.life*1.6),1,c.length)
   for(let side=-1;side<=1;side+=2){
    dummy.position.set(c.x+side*.15*Math.cos(c.yaw),c.y,c.z-side*.15*Math.sin(c.yaw))
    dummy.updateMatrix();tracks.setMatrixAt(tracks.count++,dummy.matrix)
   }
  }
  tracks.visible=n>0
  tracks.instanceMatrix.needsUpdate=true
 }
 function drawSpray(dt,windX,windZ){
  if(!spray.count)return
  for(let i=spray.count-1;i>=0;i--){
   const f=flakes[i]
   f.life-=dt
   if(f.life<=0){
    flakes[i]=flakes[--spray.count];flakes[spray.count]=f
    continue
   }
   f.vx+=(windX-f.vx)*dt*.65;f.vz+=(windZ-f.vz)*dt*.65
   f.x+=dt*f.vx;f.z+=dt*f.vz;f.y+=dt*(f.vy-4.905*dt);f.vy-=9.81*dt
  }
  for(let i=0;i<spray.count;i++){
   const f=flakes[i]
   dummy.position.set(f.x,f.y,f.z)
   dummy.rotation.set(f.vx,f.vy,f.vz)
   dummy.scale.setScalar(f.size*Math.min(1,f.life*5))
   dummy.updateMatrix();spray.setMatrixAt(i,dummy.matrix)
  }
  spray.visible=spray.count>0
  spray.instanceMatrix.needsUpdate=true
 }
 return ({p,q,dt,windX=0,windZ=0,sound})=>{
  wind(sound,q?.speed||0)
  contact(p,q,dt)
  drawCuts(dt)
  drawSpray(dt,windX,windZ)
 }
}
