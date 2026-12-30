import {DynamicDrawUsage,IcosahedronGeometry,InstancedMesh,MeshLambertMaterial,Object3D} from 'three'

const clamp=(v,low,high)=>Math.min(high,Math.max(low,v))
// Each material has a different attack, noise colour and amount of resonance.
// Frequencies here are short, heavily damped physical impacts.
const profiles={
 snow:[.17,.23,122,.12],powder:[.24,.12,96,.06],
 ice:[.13,.66,2300,.13],wood:[.13,.19,295,.4],
 rock:[.095,.43,640,.17],water:[.22,.32,790,.11]
}
function makeStep(context,material){
 const [duration,cutoff,hz,volume]=profiles[material]
 const buf=context.createBuffer(1,Math.ceil(context.sampleRate*duration),context.sampleRate)
 const samples=buf.getChannelData(0)
 let seed=31641,low=0,body=0
 for(let i=0;i<samples.length;i++){
  const t=i/context.sampleRate,u=t/duration
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const noise=seed/2147483648-1
  low+=(noise-low)*cutoff
  body+=(low-body)*.037
  const gritty=material==='snow'||material==='powder'
  const scatter=gritty?.52+.48*Math.sin(t*170+Math.sin(250*t)*2.2):1
  const texture=(low-body)*scatter*Math.exp(-3.4*u)
  const ring=Math.sin(2*Math.PI*hz*t*(material==='water'?1+u*.44:1))*volume*Math.exp(-6*u)
  samples[i]=Math.min(1,t*640,(duration-t)*240)*Math.tanh(texture+.87*body+ring)
 }
 return buf
}
function createStepAudio(){
 const cache=new Map()
 let last=-1,owner
 return (sound,surface,strength)=>{
  if(!sound||sound.state!=='running')return
  if(owner!==sound){cache.clear();owner=sound;last=-1}
  if(sound.currentTime-last<.072)return
  last=sound.currentTime
  const key=profiles[surface]?surface:'snow'
  if(!cache.has(key))cache.set(key,makeStep(sound,key))
  const src=sound.createBufferSource(),gain=sound.createGain()
  src.buffer=cache.get(key)
  src.playbackRate.value=clamp(1.07-.09*strength+.07*Math.random(),.74,1.2)
  gain.gain.value=.13*strength
  src.connect(gain).connect(sound.destination)
  src.onended=()=>{src.disconnect();gain.disconnect()}
  src.start()
 }
}

// One pool and one draw call cover steps, sliding fans and heavy impacts.
function createSpray(scene){
 const pool=Array.from({length:112},()=>({}))
 const snow=new InstancedMesh(new IcosahedronGeometry(1,0),new MeshLambertMaterial({color:0xe7f4ff}),pool.length)
 const dummy=new Object3D()
 snow.instanceMatrix.setUsage(DynamicDrawUsage)
 snow.frustumCulled=snow.visible=false
 snow.name='Snow kicked up by paws'
 scene.add(snow)
 function emit(p,x,z,count,force,fan){
  for(let i=0;i<count&&snow.count<pool.length;i++){
   const f=pool[snow.count++],r=Math.random()
   const a=fan?p.face+(2*Math.random()-1)*1.38:i*2.39996
   const speed=force*(.6+r*2)
   Object.assign(f,{x:x+.09*Math.sin(a),y:p.motion.y+.06,z:z+.09*Math.cos(a),
    vx:speed*Math.sin(a)-p.vx*.12,vz:speed*Math.cos(a)-p.vz*.12,
    vy:force*(.62+2.1*Math.random()),base:p.motion.y,size:.021+force*r*.045})
  }
 }
 function update(dt,windX=0,windZ=0){
  for(let i=snow.count-1;i>=0;i--){
   const f=pool[i]
   f.vx+=(windX-f.vx)*dt*.62
   f.vz+=(windZ-f.vz)*dt*.62
   f.x+=dt*f.vx;f.z+=dt*f.vz
   f.y+=dt*(f.vy-4.905*dt);f.vy-=dt*9.81
   if(f.y<=f.base){
    pool[i]=pool[--snow.count];pool[snow.count]=f
   }
  }
  snow.visible=snow.count>0
  if(!snow.visible)return
  for(let i=0;i<snow.count;i++){
   const f=pool[i]
   dummy.position.set(f.x,f.y,f.z)
   dummy.rotation.set(f.vx,f.vy,f.vz)
   dummy.scale.setScalar(f.size*clamp((f.y-f.base)*8,.2,1))
   dummy.updateMatrix();snow.setMatrixAt(i,dummy.matrix)
  }
  snow.instanceMatrix.needsUpdate=true
 }
 snow.count=0
 return {emit,update}
}

export function createMovementEffects({scene,nature,climate}){
 const spray=createSpray(scene),stepSound=createStepAudio()
 let x,z,state='',side=1,stride=0,groove=0
 function contact(p,sound){
  const m=p.motion
  const dx=p.x-x,dz=p.z-z,distance=Math.hypot(dx,dz)
  x=p.x;z=p.z
  const entered=m?.state!==state
  state=m?.state
  if(!m?.grounded||distance>1.8){
   stride=groove=0
   return
  }
  const speed=Math.hypot(p.vx,p.vz)
  const snowy=(m.surface==='snow'||m.surface==='powder')&&nature.sample(x,z).depth>.004
  if(entered&&['land','slam','roll','brake','bump'].includes(state)){
   const scale=clamp((m.impact||speed)/8,.55,1.6),stop=state==='brake'||state==='bump'
   stepSound(sound,m.surface,scale*1.85)
   if(snowy){
    nature.track(x,z,.25+.32*scale,1)
    spray.emit(p,x,z,Math.round(23*scale),scale,stop)
   }
   stride=0
  }
  if(!Number.isFinite(distance)||distance<.0001||p.fallen)return
  if(state==='roll'||state==='slide'||state==='brake'){
   if(snowy){
    // Integrate distance, not frames, so rolls form an unbroken track.
    groove+=distance
    while(groove>=.17){
     groove-=.17
     const u=x-dx*groove/distance,v=z-dz*groove/distance
     nature.track(u,v,state==='roll'?.34:.22,.95)
     spray.emit(p,u,v,3,.62,true)
    }
   }
   return
  }
  groove=0
  if(!['walk','run','sprint','turn'].includes(state))return
  stride+=distance
  const spacing=clamp(.47+speed*.082,.45,1.21)
  if(stride<spacing)return
  stride%=spacing
  side=-side
  const u=x+side*.145*dz/distance,v=z-side*.145*dx/distance
  if(snowy){
   nature.track(u,v,.155,.92)
   nature.track(u+.1*dx/distance,v+.1*dz/distance,.115,.84)
   if(climate)climate.prints++
   const strength=clamp(speed*.108,.27,.92)*(m.surface==='powder'?1.32:1)
   spray.emit(p,u,v,Math.ceil(7*strength),strength,false)
  }
  stepSound(sound,m.surface,clamp(.45+speed*.073,.5,1.19))
 }
 return function feedback({dt,p,sound,windX,windZ}){
  contact(p,sound)
  spray.update(dt,windX,windZ)
 }
}
