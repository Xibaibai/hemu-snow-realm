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
function contactFX(a,hard){
 let g=battle;g.freeze=max(g.freeze,hard?.097:.048);g.shake=max(g.shake,hard?.24:.085)
 chime(hard?'heavy':'hit')
 let o=effect(a.x,a.z,.19,(u,dt,o)=>{o.children[0].material.opacity=1-u;o.children[0].scale.setScalar((hard?5:3)*(1-u))})
 glow(o,0,1,0,3,a===p?0xff5127:0xffdc82)
}
function combatCamera(dt){
 let g=battle;g.shake*=Math.exp(-15*dt)
 cam.position.x+=g.shake*sin(now*148);cam.position.z+=g.shake*cos(now*106)
}
function bladeArc(combo){
 let o=effect(p.x,p.z,.2,(u,dt,o)=>{o.children[0].material.opacity=1-u;o.rotation.y+=dt*3})
 let geo=new T.RingGeometry(1.24,2.25,36,1,-1.09,2.4)
 let m=mesh(o,geo,new T.MeshBasicMaterial({map:null,color:combo===2?0xffb446:0x8bffff,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,1.25,0)
 m.userData.dispose=true;m.castShadow=false;m.rotation.x=A;m.rotation.y=[.09,.8,1.44][combo];o.rotation.y=p.face-A
 if(combo===2)burst(p.x+sin(p.face)*2,p.z+cos(p.face)*2,0xffb052,3)
}
function addIce(x,z,solid){
 let o=group(scene,x,0,z)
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
 if(b.hp<=756&&g.stage===1){
 g.stage=2;g.n=1;g.spawn=0;g.hp=min(100,g.hp+18);say34('冰封 · 双冲撞　F 熔冰',2)
 }
 if(g.stage===2&&now>g.spawn){
 g.spawn=now+17
 for(let i=0;i<3;i++){
 let t=2*PI*i/3+g.t*.4,x=sin(t)*5,z=-65+cos(t)*5
 if(D(x,z)>1.65&&hypot(b.x-x,b.z-z)>1.9)addIce(x,z,true)}
 }
 if(b.hp<=324&&!g.rage){
 g.rage=true;g.stage=3;g.hp=min(100,g.hp+18);burst(b.x,b.z,0xff3812,5)
 g.weather={mode:climate.mode,snow:climate.snow,cover:climate.cover};climate.mode=4
 g.n=0;say34('风暴 · 寻找青色安全圈',1.5)
 }
 for(let i=g.ice.length-1;i>=0;i--){
 let a=g.ice[i];a.life-=dt
 if(a.life<=0){discard(a.o);g.ice.splice(i,1);continue}
 let d=D(a.x,a.z)
 if(a.solid&&d<1.24&&!p.air){let t=atan2(p.x-a.x,p.z-a.z);p.x=a.x+1.24*sin(t);p.z=a.z+1.24*cos(t)}
 }
}
function startSlam(g){
 phase34('leap',1.78)
 let o=g.warn=effect(0,-65,2,()=>{})
 let dir=atan2(p.x,p.z+65)+1.1
 g.safe={x:sin(dir)*5,z:-65+cos(dir)*5}
 let m=mesh(o,new T.CircleGeometry(10.5,72),new T.MeshBasicMaterial({color:0xf33346,transparent:true,opacity:.33,depthWrite:false}),0,.13,0)
 m.rotation.x=-A;m.userData.dispose=true;m.castShadow=false
 let safe=group(o,g.safe.x,.16,g.safe.z+65)
 ring34(safe,3,0x5effeb,1,.22).userData.dispose=true
 stain(safe,0x35ffe7,6,.97,true).position.y=.08
 let f=new Form
 for(let j=0;j<14;j++){
 let a=j*2.4,old=[0,.17,0]
 for(let k=1;k<7;k++){
 let pt=[sin(a)*k*1.68+ar()-.5,.18,cos(a)*k*1.68+ar()-.5]
 f.stick(old,pt,.046,0xffb280,.55,4);old=pt}}
 f.mesh(o,new T.MeshBasicMaterial({vertexColors:true})).userData.dispose=true
}
function slamTick(g){
 g.b.air=4.6*sin(PI*limit(1-g.timer/1.78,0,1))
 if(g.timer<=0){
 g.b.air=0
 if(D(g.safe.x,g.safe.z)>3)hurt(34,g.b,true)
 else say34('完美避震',.81)
 burst(g.b.x,g.b.z,0x87fbff,8);g.shake=.4;chime('heavy');phase34('recover',1.25)
 }}
