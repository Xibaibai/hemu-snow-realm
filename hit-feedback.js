// One short, non-musical collision sample per weight. Share the game's unlocked
// AudioContext and vary playback speed slightly on each actual hit.
function impactAudio(getContext){
 const buffers=new Map(),voices=new Set()
 let last=-1,lastWeight=-1
 function make(c,weight,hurt){
  const rate=c.sampleRate,length=.18+weight*.07
  const sample=c.createBuffer(1,Math.ceil(rate*length),rate)
  const out=sample.getChannelData(0)
  let slow=0,fast=0,seed=157+weight
  const tau=Math.PI*2
  for(let i=0;i<out.length;i++){
   const t=i/rate
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   const noise=seed/2147483648-1
   slow+=(noise-slow)*.068;fast+=(noise-fast)*.58
   // Edge strike, damped metal vibration and a descending pressure pulse.
   const edge=(fast-slow)*Math.exp(-t*81)+(noise-fast)*.57*Math.exp(-t*320)
   const ring=(Math.sin(tau*2461*t)+.4*Math.sin(tau*3627*t))*Math.exp(-t*35)
   const thud=Math.sin(tau*((94-14*weight)*t+2.3*(1-Math.exp(-t*65))))*Math.exp(-t*(35-7*weight))
   const grain=slow*Math.exp(-t*29)
   const envelope=Math.min(1,t*1000,(length-t)*120)
   out[i]=Math.tanh(edge*.86+grain*.9+thud*(.41+.13*weight)+ring*(hurt?.018:.119))*envelope
  }
  return sample
 }
 function play(weight,hurt){
  const c=getContext()
  if(!c||c.state!=='running')return
  const now=c.currentTime
  if(now-last<.045&&weight<=lastWeight)return
  last=now;lastWeight=weight
  const key=weight+(hurt?3:0)
  if(!buffers.has(key))buffers.set(key,make(c,weight,hurt))
  const source=c.createBufferSource(),gain=c.createGain()
  source.buffer=buffers.get(key)
  source.playbackRate.value=(hurt?.83:.96)+Math.random()*.075
  gain.gain.value=.29+weight*.055
  source.connect(gain).connect(c.destination)
  voices.add(source)
  source.onended=()=>{voices.delete(source);source.disconnect();gain.disconnect()}
  source.start()
 }
 function clear(){for(const voice of voices)voice.stop();voices.clear();last=-1}
 return {play,clear}
}

function canvasMap(T,width,height){
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=height
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.generateMipmaps=false;map.minFilter=T.LinearFilter
 return map
}
function glintMap(T){
 const map=canvasMap(T,256,256),g=map.image.getContext('2d')
 g.translate(128,128)
 const halo=g.createRadialGradient(0,0,0,0,0,124)
 halo.addColorStop(0,'#fff');halo.addColorStop(.18,'#ffffffa0');halo.addColorStop(.5,'#ffffff29');halo.addColorStop(1,'#ffffff00')
 g.fillStyle=halo;g.fillRect(-128,-128,256,256)
 g.fillStyle='#fff'
 for(const [angle,r,w] of [[0,127,9],[1.57,64,6],[.67,99,3],[-.85,80,3]]){
  g.save();g.rotate(angle);g.beginPath()
  g.moveTo(-r,0);g.lineTo(0,-w);g.lineTo(r,0);g.lineTo(0,w);g.closePath();g.fill()
  g.restore()
 }
 return map
}
function drawDamage(map,n,weight,hurt){
 const c=map.image.getContext('2d')
 const label=(hurt?'−':'')+String(n)
 c.clearRect(0,0,256,96)
 c.font='italic 900 73px Arial, sans-serif'
 c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
 const ink=c.createLinearGradient(0,20,0,74)
 ink.addColorStop(0,hurt?'#ffecce':'#ffffef')
 ink.addColorStop(.42,hurt?'#ffad87':weight?'#ffe887':'#fff6cf')
 ink.addColorStop(1,hurt?'#ff4a37':weight?'#ff8a1c':'#ffce66')
 c.strokeStyle=hurt?'#461622':'#2c1d29';c.lineWidth=10
 c.strokeText(label,125,54,231)
 c.fillStyle=ink;c.fillText(label,125,52,231)
 map.needsUpdate=true
}

export function createHits(T,scene,getContext=()=>null){
 const sound=impactAudio(getContext)
 const root=new T.Group()
 root.name='Combat impacts';root.visible=false;scene.add(root)
 const glint=glintMap(T)
 const slots=Array.from({length:12},()=>{
  const flash=new T.Sprite(new T.SpriteMaterial({map:glint,blending:T.AdditiveBlending,depthWrite:false,fog:false}))
  const number=new T.Sprite(new T.SpriteMaterial({map:canvasMap(T,256,96),depthTest:false,depthWrite:false,sizeAttenuation:false,fog:false}))
  flash.visible=number.visible=false
  flash.renderOrder=12;number.renderOrder=18
  root.add(flash,number)
  return {flash,number,age:1,style:''}
 })
 const cap=192,particles=Array.from({length:cap},()=>({age:1,life:0}))
 const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({
  transparent:true,depthWrite:false,fog:false,toneMapped:false
 }),cap)
 sparks.count=0;sparks.frustumCulled=false;sparks.renderOrder=11
 sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
 root.add(sparks)
 const dummy=new T.Object3D(),up=new T.Vector3(0,1,0),direction=new T.Vector3(),color=new T.Color()
 const gold=[0xffb447,0xffda89,0xfffce3],red=[0xff4738,0xff885a,0xffdee1]
 let cursor=0,next=0
 function hit(x,y,z,angle,damage,heavy=0,player=false){
  if(!Number.isFinite(damage)||damage<=0)return
  const weight=heavy>=2?2:heavy?1:0,n=Math.max(1,Math.round(damage))
  const slot=slots[cursor++%slots.length],{flash,number}=slot
  const style=[n,weight,player].join('/')
  if(style!==slot.style){drawDamage(number.material.map,n,weight,player);slot.style=style}
  slot.age=0;slot.weight=weight;slot.x=x;slot.y=y;slot.z=z
  slot.side=(cursor%2?1:-1)*(.41+.14*(cursor%3))
  flash.position.set(x,y,z)
  flash.material.rotation=(cursor%2?.54:-.48)+angle*.16
  flash.material.color.setHex(player?0xff6241:weight===2?0xffbb59:0xffe397)
  const count=10+weight*7
  for(let j=0;j<count;j++){
   const s=particles[next++%cap]
   // Bias fragments into the outgoing blow, with a few chips kicked back.
   const a=angle+Math.sin(j*2.4+cursor)*1.34+(j%5===0?Math.PI:0)
   const speed=(3.5+Math.random()*6.2)*(1+weight*.26)
   s.x=x;s.y=y;s.z=z;s.age=0;s.life=.16+.17*Math.random()+weight*.04
   s.vx=Math.sin(a)*speed;s.vz=Math.cos(a)*speed;s.vy=(Math.random()-.24)*10
   s.length=(.16+Math.random()*.28)*(1+.28*weight)
   s.radius=.024+weight*.008+Math.random()*.017
   s.color=(player?red:gold)[j%3]
  }
  root.visible=true
  update(0)
  sound.play(weight,player)
 }
 function update(dt){
  if(!root.visible)return
  let visible=false
  for(const s of slots){
   if(s.age>=.72)continue
   const t=s.age+=dt,w=s.weight,{number,flash}=s
   flash.visible=t<.125
   if(flash.visible){
    flash.scale.setScalar((2.7+w*1.3)*(1+t*3))
    flash.material.opacity=(1-t/.125)**2
   }
   number.visible=t<.72
   if(!number.visible)continue
   visible=true
   const pop=1+.23*Math.sin(Math.min(1,t/.17)*Math.PI)
   const h=(.035+.0065*w)*pop
   number.scale.set(h*256/96,h,1)
   number.position.set(s.x+s.side*(.56+t),s.y+.89+1.52*t+.53*(1-Math.exp(-16*t)),s.z-.22)
   number.material.opacity=Math.min(1,(.72-t)/.22)
  }
  let count=0
  for(const s of particles){
   if(s.age>=s.life)continue
   const t=s.age+=dt
   if(t>=s.life)continue
   const fade=1-t/s.life,drag=Math.exp(-4*t),d=(1-drag)/4+.026
   dummy.position.set(s.x+s.vx*d,s.y+s.vy*d-5*t*t,s.z+s.vz*d)
   direction.set(s.vx*drag,s.vy*drag-10*t,s.vz*drag).normalize()
   dummy.quaternion.setFromUnitVectors(up,direction)
   dummy.scale.set(s.radius*fade,s.length*fade*fade,s.radius*fade)
   dummy.updateMatrix()
   sparks.setMatrixAt(count,dummy.matrix)
   sparks.setColorAt(count++,color.setHex(s.color).multiplyScalar(.56+.62*fade))
  }
  sparks.count=count
  if(count){sparks.instanceMatrix.needsUpdate=true;sparks.instanceColor.needsUpdate=true}
  root.visible=visible||count>0
 }
 function clear(){
  for(const s of slots){s.number.visible=s.flash.visible=false;s.age=1}
  for(const s of particles)s.age=s.life
  root.visible=false;sparks.count=0;sound.clear()
 }
 return {hit,update,clear}
}
