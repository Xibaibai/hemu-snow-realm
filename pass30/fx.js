import * as T from 'three'
import {vec,ground,aura,blot,rest,spot} from './valley.js'
import {clamp,smooth,randomSeed} from '../land.js'
import swing from '../assets/foley/Slash.wav'
import impact from '../assets/foley/Impact.wav'
import ice from '../assets/foley/Ice.wav'

const {PI,cos,sin,pow,abs}=Math
const random=randomSeed(3027)
export function soundBank(){
 let context,master,wind,enabled=true
 const clips={}
 function start(){
  if(context){context.resume().catch(()=>{});return}
  try{
   const c=context=new AudioContext()
   master=c.createGain();master.gain.value=enabled?.69:0;master.connect(c.destination)
   for(const [name,url] of Object.entries({swing,impact,ice})){
     fetch(url).then(r=>r.arrayBuffer()).then(b=>c.decodeAudioData(b)).then(b=>clips[name]=b).catch(()=>{})
   }
   clips.noise=c.createBuffer(1,c.sampleRate*5,c.sampleRate)
   const v=clips.noise.getChannelData(0)
   for(let i=0;i<v.length;i++)v[i]=(Math.random()-.5)*1.9
   wind=c.createBufferSource();wind.buffer=clips.noise;wind.loop=true
   const f=c.createBiquadFilter(),g=c.createGain();f.frequency.value=434;g.gain.value=.115;f.Q.value=.65
   wind.connect(f).connect(g).connect(master);wind.start()
   const lfo=c.createOscillator(),amp=c.createGain();lfo.frequency.value=.18;amp.gain.value=185;lfo.connect(amp).connect(f.frequency);lfo.start()
  }catch{}
 }
 function play(name,level=1,pitch=1){
   const c=context
   if(!enabled||!c||!master||!clips[name])return
   const src=c.createBufferSource(),gain=c.createGain(),t=c.currentTime
   src.buffer=clips[name];src.playbackRate.value=pitch
   gain.gain.value=level
   if(name==='noise'){
     const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=pitch;f.Q.value=.61
     src.connect(f).connect(gain);gain.gain.exponentialRampToValueAtTime(.0001,t+.29)
     src.start(t,random()*3,.32)
   }else{src.connect(gain);src.start()}
   gain.connect(master)
 }
 return {play,start,pause(){context?.suspend().catch(()=>{})},mute(){enabled=!enabled;if(master)master.gain.value=enabled?.69:0;return !enabled}}
}
function seal(ice){
 const c=document.createElement('canvas');c.width=c.height=512
 const g=c.getContext('2d');g.translate(256,256);g.strokeStyle='white'
 function rim(r,w){g.lineWidth=w;g.beginPath();g.arc(0,0,r,0,2*PI);g.stroke()}
 function stroke(pts,w){g.lineWidth=w;g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.stroke()}
 const f=g.createRadialGradient(0,0,10,0,0,247);f.addColorStop(0,'#ffffff08');f.addColorStop(.82,ice?'#ffffff18':'#ffffff49');f.addColorStop(.975,'#ffffff77');f.addColorStop(1,'#ffffff00');g.fillStyle=f;g.fillRect(-256,-256,512,512)
 rim(238,4);rim(245,1.35)
 if(ice){
   rim(204,1.5);rim(124,1)
   for(let j=0;j<6;j++){
    stroke([[0,0],[0,232],[25,157],[0,116],[-25,157],[0,232]],3)
    stroke([[0,8],[58,85],[0,58],[-58,85],[0,8]],2.5)
    stroke([[0,204],[177,102],[107,62],[0,204]],2)
    for(let k=0;k<12;k++){stroke([[0,227],[0,k%3?218:210]],2);g.rotate(PI/36)}
   }
 }else for(let j=0;j<8;j++){stroke([[-15,204],[0,175],[15,204]],5);g.rotate(PI/4)}
 return new T.CanvasTexture(c)
}
export function effects(scene){
 const icelight=new T.PointLight(0x4cceff,0,10,1.7),strikeLight=new T.PointLight(0xff9e48,0,5,1.75)
 scene.add(icelight,strikeLight)
 const heroShade=blot(scene,1.38,1.03),wolfShade=blot(scene,2.55,2.55)
 const warning=blot(scene,1,1),sigil=blot(scene,1,1)
 for(const m of [warning,sigil]){
   m.geometry.dispose()
   m.geometry=new T.PlaneGeometry(1,1,32,32)
   m.rotation.set(0,0,0)
 }
 function conform(m,x,z,w){
   if(m.position.x===x&&m.position.z===z&&w===m.userData.width)return
   m.position.set(x,ground(x,z),z);m.userData.width=w
   const {position,uv}=m.geometry.attributes
   for(let i=0;i<position.count;i++){
     const dx=(uv.getX(i)-.5)*w,dz=(.5-uv.getY(i))*w
     position.setXYZ(i,dx,ground(x+dx,z+dz)+.059-m.position.y,dz)
   }
   position.needsUpdate=true;m.geometry.computeBoundingSphere()
 }
 warning.material.color.set(0xff4923);warning.material.map=seal(false);warning.renderOrder=3
 sigil.material.color.set(0x9feaff);sigil.material.map=seal(true);sigil.material.blending=T.AdditiveBlending
 const flash=aura(scene,0xffb356,2,0),chill=aura(scene,0x67f5ff,4,0),hand=aura(scene,0x75eaff,1,0)
 const footprint=Array.from({length:56},()=>{const m=blot(scene,.24,.4,0x293958,.56);m.visible=false;return m})
 let next=0
 const pool=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({transparent:true,depthWrite:false}),300)
 pool.frustumCulled=false;pool.renderOrder=3;scene.add(pool)
 const motes=[],dummy=new T.Object3D(),temp=new T.Color()
 function burst(pos,count,color,force,size=.056){
  for(let j=0;j<count;j++){
   const a=random()*PI*2,s=(.28+random()*.8)*force
   motes.push({p:pos.clone(),v:vec(cos(a)*s,random()*force*1.35+.42,sin(a)*s),size:size*(.5+random()),life:.19+random()*.49,color,twist:a})
  }
 }
 function stamp(x,z,angle){const f=footprint[next++%footprint.length];rest(f,x,z,.046);f.rotateZ(angle);f.visible=true;burst(f.position,7,0xddefff,1.19,.026)}
 const geo=new T.BufferGeometry(),coords=[],color=[]
 const facet=(a,b,c,hex)=>{coords.push(...a,...b,...c);const col=new T.Color(hex);for(let k=0;k<3;k++)color.push(col.r,col.g,col.b)}
 const ring=(i,r,y)=>[cos(i*PI/3)*r,y,sin(i*PI/3)*r]
 for(let j=0;j<6;j++){
   const u=ring(j,1,.61),v=ring(j+1,1,.61),a=ring(j,.49,0),b=ring(j+1,.49,0),apex=[.29,1,.18]
   facet(a,b,u,[0x2d6fda,0x51b4ee,0x056db8][j%3]);facet(b,u,v,[0x6feaff,0xe0fcff,0x3fbaff][j%3]);facet(u,v,apex,j%2?0xd6ffff:0x98e9ff)
   facet(u,ring(j+.055,1.018,.61),apex,0xffffff)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
 const crystal=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 const spikes=new T.InstancedMesh(geo,crystal,61);spikes.frustumCulled=false;scene.add(spikes)
 const iceList=[]
 let age=99,blast=99,oldSign=0
 function eruption(pos,from){
  age=0;iceList.length=0;conform(sigil,pos.x,pos.z,6)
  chill.position.copy(pos);chill.position.y+=.71
  icelight.position.copy(chill.position);icelight.position.y+=1
  for(let j=0;j<36;j++){
   const a=j*2.4,d=1.02+random()*1.43
   const x=pos.x+cos(a)*d,z=pos.z+sin(a)*d
   iceList.push({x,z,h:.67+random()*1.69,r:.115+random()*.22,a,delay:.024+d*.051,tilt:.21+random()*.48})
  }
  const d=pos.distanceTo(from)
  for(let j=1;j<Math.min(17,2*d);j++){
   const t=j/(d*2),p=from.clone().lerp(pos,t)
   iceList.push({x:p.x+.34*sin(j*3),z:p.z+.27*cos(j*5),h:.26+t*.68,r:.14,a:j*5,delay:t*.124,tilt:.36})
  }
  burst(pos,98,0xb9f6ff,4.8)
 }
 function impactAt(pos,finisher){
  blast=0;flash.position.copy(pos);strikeLight.position.copy(pos)
  flash.scale.setScalar(finisher?3.5:2.25);burst(pos,finisher?45:26,finisher?0xffd591:0xffefcc,4.2,.043)
 }
 const trailGeo=new T.BufferGeometry(),verts=new Float32Array(64*3),cols=new Float32Array(64*3),indices=[]
 for(let i=1;i<32;i++){const k=i*2;indices.push(k-2,k-1,k,k,k-1,k+1)}
 trailGeo.setIndex(indices);trailGeo.setAttribute('position',new T.BufferAttribute(verts,3));trailGeo.setAttribute('color',new T.BufferAttribute(cols,3))
 const ribbon=new T.Mesh(trailGeo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 ribbon.frustumCulled=false;ribbon.renderOrder=4;scene.add(ribbon)
 const samples=[]
 function blade(b,cut,dt){
  if(cut&&cut!==oldSign)samples.length=0
  oldSign=cut
  for(const s of samples)s.life-=dt
  if(cut)samples.unshift({start:b.base.clone().lerp(b.tip,.41),end:b.tip.clone(),life:.107})
  while(samples.length&&(samples.length>32||samples.at(-1).life<=0))samples.pop()
 }
 function draw(dt,p,e,hero,air,camera){
  age+=dt;blast+=dt
  rest(heroShade,p.x,p.z);rest(wolfShade,e.x,e.z)
  wolfShade.material.opacity=e.alpha*.75*(1-air*.76)
  warning.visible=e.state==='prepare'||e.state==='jump'
  if(warning.visible){
   conform(warning,e.tx,e.tz,e.radius*512/238);warning.material.opacity=.81+.18*cos(e.elapsed*21)
  }
  hand.visible=p.action==='ice'&&p.phase<.68
  if(hand.visible){hero.hand.getWorldPosition(hand.position);hand.scale.setScalar(.4+1.62*p.phase);hand.material.opacity=.95}
  let alive=0
  const dx=(camera?.position.x??p.x)-e.x,dz=(camera?.position.z??p.z)-e.z
  const horizontal=Math.max(.1,Math.hypot(dx,dz))
  for(const s of iceList){
   const u=age-s.delay;if(u<=0||u>1.66)continue
   const k=(1-pow(1-clamp(u/.24),3))*(1-smooth(1.08,1.66,u))
   dummy.position.set(s.x,ground(s.x,s.z)-.11,s.z)
   dummy.rotation.set(s.tilt*sin(s.a),s.a*.19,-s.tilt*cos(s.a),'ZXY')
   const clear=smooth(.44,1.22,Math.hypot(p.x-s.x,p.z-s.z))
   const occlusion=smooth(-.1,.72,((s.x-e.x)*dx+(s.z-e.z)*dz)/horizontal)*(1-smooth(.55,1.49,abs((s.x-e.x)*dz-(s.z-e.z)*dx)/horizontal))
   dummy.scale.set(s.r*k,s.h*k*(.13+.87*clear)*(1-.77*occlusion),s.r*k);dummy.updateMatrix();spikes.setMatrixAt(alive++,dummy.matrix)
  }
  spikes.count=alive;if(alive)spikes.instanceMatrix.needsUpdate=true
  flash.material.opacity=1.16*expFade(blast,17);strikeLight.intensity=15*expFade(blast,18)
  sigil.visible=age<1.8;sigil.material.opacity=.81*smooth(0,.14,age)*(1-smooth(.55,1.8,age))
  chill.material.opacity=.62*expFade(age,2.9);icelight.intensity=21*expFade(age,2.67)
  alive=0
  for(let i=motes.length-1;i>=0;i--){
   const s=motes[i];s.life-=dt
   if(s.life<=0||alive>=300){motes.splice(i,1);continue}
   s.p.addScaledVector(s.v,dt);s.v.y-=dt*10.8
   dummy.position.copy(s.p);dummy.rotation.set(s.twist,s.life*7,s.twist+s.life*4)
   const size=s.size*clamp(s.life*5);dummy.scale.set(size*.62,size*1.5,size*.63);dummy.updateMatrix()
   pool.setColorAt(alive,temp.setHex(s.color));pool.setMatrixAt(alive++,dummy.matrix)
  }
  pool.count=alive;if(alive){pool.instanceColor.needsUpdate=pool.instanceMatrix.needsUpdate=true}
  samples.forEach(({start,end,life},i)=>{
   const u=pow(life/.107,1.5)
   start.toArray(verts,6*i);end.toArray(verts,6*i+3)
   cols.set([.001*u,.009*u,.025*u,.22*u,.7*u,1.4*u],6*i)
  })
  ribbon.visible=samples.length>=2
  trailGeo.setDrawRange(0,6*Math.max(0,samples.length-1));trailGeo.attributes.position.needsUpdate=trailGeo.attributes.color.needsUpdate=true
 }
 function reset(){age=blast=99;iceList.length=motes.length=samples.length=0;footprint.forEach(m=>m.visible=false)}
 return {draw,blade,reset,burst,stamp,impactAt,eruption}
}
const expFade=(t,k)=>Math.exp(-k*t)
