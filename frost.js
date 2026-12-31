// Short non-musical impacts and air noise. Existing recorded spell clips remain in use.
let sound35
function enableSound(){
 if(window.capture)return
 try{sound35??=new AudioContext();if(sound35.state==='suspended')sound35.resume()}catch{}
}
function chime(k){
 let c=sound35;if(!c||c.state!=='running')return
 let n=c.currentTime,t=k==='hit'?.13:k==='heavy'?.31:.25
 let buf=c.createBuffer(1,Math.ceil(t*c.sampleRate),c.sampleRate),arr=buf.getChannelData(0)
 for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1
 let src=c.createBufferSource(),eq=c.createBiquadFilter(),amp=c.createGain()
 src.buffer=buf;eq.type='bandpass';eq.Q.value=1.35
 let hz=({heavy:280,hit:1000,r:7600,u:2420,j:3300,t:6400,land:410})[k]||700
 eq.frequency.setValueAtTime(hz,n);eq.frequency.exponentialRampToValueAtTime(hz*.16,n+t)
 amp.gain.setValueAtTime(.0001,n);amp.gain.linearRampToValueAtTime(k==='heavy'?.46:.22,n+.012);amp.gain.exponentialRampToValueAtTime(.0001,n+t)
 src.connect(eq).connect(amp).connect(c.destination);src.start()
}
let shakeLevel=1
function initShake(){
 const input=$('shake55')
 shakeLevel=matchMedia('(prefers-reduced-motion: reduce)').matches?0:isTouch?.5:1
 try{const v=localStorage.getItem('hemu.shake');if(['0','0.5','1'].includes(v))shakeLevel=Number(v)}catch{}
 input.value=String(shakeLevel)
 input.onchange=()=>{shakeLevel=Number(input.value);try{localStorage.setItem('hemu.shake',input.value)}catch{}}
}
function combatCamera(dt){
 if(battle){
  battle.shake*=Math.exp(-15*dt)
  cam.position.x+=shakeLevel*battle.shake*sin(now*148)
  cam.position.z+=shakeLevel*battle.shake*cos(now*106)
 }
 if(!shakeLevel||kick.age>.35)return
 const t=kick.age,a=shakeLevel*kick.strength*Math.exp(-12*t)
 const push=a*cos(47*t),side=a*.6*sin(73*t)
 cam.position.x+=kick.x*push+kick.z*side
 cam.position.z+=kick.z*push-kick.x*side
 cam.position.y+=a*cos(63*t)
}
function bladeArc(combo){
 const move=p.action.move,heavy=p.action.heavy||move==='execute'
 const vertical=['heavy','leap','plunge'].includes(move)
 const spin=['spin','air','whirl'].includes(move)&&!p.action.mounted
 const thrust=['forward','thrust','execute'].includes(move)
 const sign=combo===1||move==='retreat'?-1:1
 const o=effect(p.x,p.z,heavy?.245:.17,(u,dt,o)=>{
  o.children[0].material.opacity=(1-u)**2
  o.scale.setScalar(1+.18*u)
 })
 // Taper both ends of the slash. A thin bright cutting edge fades inward.
 const geo=new T.BufferGeometry(),positions=[],colors=[],indices=[]
 for(let i=0;i<=32;i++){
  const t=i/32,a=(t-.5)*(spin?(move==='spin'?4.25:PI*2):vertical?1.74:2.56),f=sin(PI*t)
  for(let j=0;j<3;j++){
   const r=(heavy?2.65:2.27)-[.48,.068,0][j]*f
   if(thrust)positions.push((j-1)*.15*f,.08*t,.55+3.32*t)
   else if(spin)positions.push(sin(a)*r*(1+t*.29),.34*sin(a+.7),cos(a)*r*(1+t*.29))
   else positions.push(vertical?.21+sin(a)*.41:sign*sin(a)*r,vertical?-sin(a)*r:sin(a)*sign*.51,cos(a)*r)
   const c=[0,.94,.23][j]*f
   colors.push(vertical?c:c*.35,vertical?c*.62:c*.95,vertical?c*.18:c)
   const k=i*3+j
   if(i&&j)indices.push(k-4,k-3,k,k-4,k,k-1)
  }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices)
 const m=mesh(o,geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,1.22+p.air,0)
 m.userData.dispose=true;m.castShadow=false;o.rotation.y=p.face
}
function addIce(x,z,solid){
 let o=group(scene,x,battle.open?floorAt(x,z):0,z)
 let m=mesh(o,new T.CircleGeometry(solid?2.1:3.3,32),new T.MeshBasicMaterial({color:0x51c8ff,transparent:true,opacity:.46,depthWrite:false}),0,.095,0)
 m.rotation.x=-A;m.userData.dispose=true;m.castShadow=false
 if(solid)for(let j=-1;j<=1;j++){
 let spike=mesh(o,gem,new T.MeshStandardMaterial({color:0x86eeff,emissive:0x205888}),j*.46,1.02,0,.61,j?1.62:2.52,.7)
 spike.rotation.z=-j*.32}
 battle.ice.push({x,z,solid,o,life:solid?24:7})
}
function restoreWeather(){
 if(battle.weather){Object.assign(climate,battle.weather);battle.weather=null}
}
function thawAll(){restoreWeather();for(let a of battle.ice)discard(a.o)}
function onIce(a){return battle.ice.some(v=>hypot(a.x-v.x,a.z-v.z)<(v.solid?2.1:3.3))}
function pillarCrash(b){
 let o=battle.ice.find(a=>a.solid&&a.life>0&&hypot(a.x-b.x,a.z-b.z)<1.78)
 if(o){o.life=0;burst(o.x,o.z,0x73efff,3);return true}
 return false
}
function stageTick(g,dt){
 let b=g.b
 if(now-g.lastSword>1.9)g.guard=0
 if(b.hp<=.7*g.maxHP&&g.stage===1){
 g.stage=2;g.n=1;g.spawn=0;g.hp=min(100,g.hp+18);say34('冰封 · 留意连招　F 熔冰',2)
 }
 if(g.stage===2&&now>g.spawn){
 g.spawn=now+17
 for(let i=0;i<3;i++){
 let t=2*PI*i/3+g.t*.4,x=(g.open?b.x:0)+sin(t)*5,z=(g.open?b.z:-65)+cos(t)*5
 if(D(x,z)>1.65&&hypot(b.x-x,b.z-z)>1.9)addIce(x,z,true)}
 }
 if(b.hp<=.3*g.maxHP&&!g.rage){
 g.rage=true;g.stage=3;g.hp=min(100,g.hp+18);burst(b.x,b.z,0xff3812,5)
 g.weather={mode:climate.mode,snow:climate.snow,cover:climate.cover};climate.mode=4
 g.n=0;say34(g.zone===2?'风暴 · 寻找青色安全圈':'风暴 · 首领加速',1.5)
 }
 for(let i=g.ice.length-1;i>=0;i--){
 let a=g.ice[i];a.life-=dt
 if(a.life<=0){discard(a.o);g.ice.splice(i,1);continue}
 let d=D(a.x,a.z)
 if(a.solid&&d<1.24&&!p.air&&!villageRide60){let t=atan2(p.x-a.x,p.z-a.z);if(g.open)movePlayer63((1.24-d)*sin(t),(1.24-d)*cos(t));else{p.x=a.x+1.24*sin(t);p.z=a.z+1.24*cos(t)}}
 }
}
function startSlam(g){
 phase34('leap',1.78)
 const X=g.open?g.b.x:0,Z=g.open?g.b.z:-65
 let o=g.warn=effect(X,Z,2,()=>{})
 let dir=atan2(p.x-X,p.z-Z)+1.1
 g.safe={x:X+sin(dir)*5,z:Z+cos(dir)*5}
 let m=mesh(o,new T.CircleGeometry(10.5,72),new T.MeshBasicMaterial({color:0xf33346,transparent:true,opacity:.33,depthWrite:false}),0,.13,0)
 m.rotation.x=-A;m.userData.dispose=true;m.castShadow=false
 let safe=group(o,g.safe.x-X,.16,g.safe.z-Z)
 ring34(safe,3,0x5effeb,1,.22).userData.dispose=true
 stain(safe,0x35ffe7,6,.97,true).position.y=.08
 let f=new Form
 for(let j=0;j<14;j++){
 let a=j*2.4,old=[0,.17,0]
 for(let k=1;k<7;k++){
 let pt=[sin(a)*k*1.68+ar()-.5,.18,cos(a)*k*1.68+ar()-.5]
 f.stick(old,pt,.046,0xffb280,.55,4);old=pt}}
 f.mesh(o,new T.MeshBasicMaterial({vertexColors:true})).userData.dispose=true
 groundWarning63(o)
}
function slamTick(g){
 g.b.air=4.6*sin(PI*limit(1-g.timer/1.78,0,1))
 if(g.timer<=0){
 g.b.air=0
 if(g.open)impactTerrain63(g.b.x,g.b.z,8,'quake')
 if(D(g.safe.x,g.safe.z)>3&&(!g.open||D(g.b.x,g.b.z)<10.5))hurt(34,g.b,true)
 else say34('完美避震',.81)
 burst(g.b.x,g.b.z,0x87fbff,8);g.shake=.4;chime('heavy');phase34('recover',1.25)
 }}
