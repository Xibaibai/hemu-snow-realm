import {createController} from './character-controller.js'
import {createCollisionWorld} from './collision-world.js'
import {createFollowCamera} from './follow-camera.js'
import {createMovementEffects} from './movement-effects.js'
import {startMotion,rideMotion,takeOff} from './board-motion.js'
import {startTrick,poseTrick} from './freeride-tricks.js'
import {createRideEffects} from './freeride-effects.js'
import {createNature} from './nature.js'
import {createNaturalIce} from './natural-ice.js'
import {updateWinterWeather} from './winter-assets.js'
import {createSnowRenderer} from './snow-render.js'
import {traction} from './traction.js'
import {createVillagePhysics} from './village-physics.js'
import {createHits} from './hit-feedback.js'
import {swordAction,advanceSword,swordContact,selectSword64,defense64,canExecute64,incomingAngle64} from './sword.js'
import {isTouch,initTouch} from './touch.js'
import atlas42 from './hemumap.json'
import {landmarkModel} from './landmarks.js'
import {loadWinterAssets as loadWinterArt,laneHeight,marketRoof,winterArt,winterMesh,winterObject,setWinterLevel,scatterWinter,finishWinter,tickWinter} from './winter-assets.js'
import art0 from './winter-art/LOD0.glb'
import art1 from './winter-art/LOD1.glb'
import art2 from './winter-art/LOD2.glb'
import * as T from 'three'
import {makeWater,WATER_Y} from './water.js'
import {atmosphere,wetShoreMaterial,enhanceSky,tickAtmosphere} from './atmosphere.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {hero,villager} from './ranger.js'
import {wolf} from './beasts.js'
import skyURL from './altai.jpg'
import {tex,Form,rng,glow,group,vec,stain,haze,logWalls} from './art.js'
import atlas from './mat.jpg'
import street from './stone.webp'
import ice from './Ice.wav'
import fire from './Fire.wav'
import bolt from './Storm.wav'
import slash from './Slash.wav'
const {PI,sin,cos,hypot,atan2,abs,max,min}=Math,rand=rng(89),V=vec,A=PI/2
const showcase=location.hash==='#spells',practice=showcase||location.hash==='#practice'
const nature=createNature((x,z)=>height(x,z)-limit((8.2-riverAt(x,z))*.62,0,1.2))
const snowRender=createSnowRenderer(T,nature,isTouch)
let naturalIce,villagePhysics,simReady=false,lastSave=0
const scene=new T.Scene,cam=new T.PerspectiveCamera(34,1,.15,125),r=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:false,preserveDrawingBuffer:!!window.capture})
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
let touchUpdate,phoneRatio=1,phoneScale=1
// Change resolution only after sustained load. Ignore background-tab delays.
let sampleTime=0,sampleFrames=0
function tunePhone(dt){
 if(!isTouch||quality39!==1||dt>.4||document.hidden||!$('chart').hidden||$('settingsPanel').open)return
 sampleTime+=dt;sampleFrames++
 if(sampleTime<3)return
 const fps=sampleFrames/sampleTime
 sampleTime=sampleFrames=0
 const scale=limit(phoneScale+(fps<25?-.1:fps>45?.05:0),.7,1)
 if(scale!==phoneScale){phoneScale=scale;resize()}
}
function resize(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();r.setPixelRatio(isTouch?min(phoneRatio,devicePixelRatio,1280/max(innerWidth,innerHeight))*phoneScale:min(1.25,devicePixelRatio,1600/innerWidth));r.setSize(innerWidth,innerHeight,false)}
onresize=resize;resize()
scene.background=new T.Color(0xb2c4db);scene.fog=new T.FogExp2(0xa1b6d0,.009)
let sun=new T.DirectionalLight(0xffdfbf,1.87)
sun.position.set(-17,24,12);sun.castShadow=true;sun.shadow.mapSize.setScalar(isTouch?768:1536)
Object.assign(sun.shadow.camera,{left:-27,right:27,top:27,bottom:-27,near:.5,far:85});sun.shadow.normalBias=.032;sun.shadow.bias=-.00022
const ambient=new T.HemisphereLight(0xa3c5ff,0x978aa6,1.34);scene.add(sun,sun.target,ambient)
const models=[],walls=[],lamps=[],emissions=[],locals=[],audio={r:ice,f:fire,t:bolt,j:slash},log=[]
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,12,8),pipe=new T.CylinderGeometry(1,1,1,16),cache={}
function mesh(p,geo,m,x,y,z,w=1,h=1,d=1){
 if(typeof m==='number')m=cache[m]??=new T.MeshStandardMaterial({color:m})
 let o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;p.add(o);return o}
const box=(p,m,...v)=>mesh(p,cube,m,...v),cyl=(p,m,x,y,z,w,h)=>mesh(p,pipe,m,x,y,z,w,h,w)
function beam(p,m,l,b,w,d=w){let v=b.clone().sub(l),mid=b.clone().lerp(l,.5),o=box(p,m,...mid.toArray(),v.length(),w,d);o.quaternion.setFromUnitVectors(V(1,0,0),v.normalize());return o}
function bake(p){
 let parts=new Map
 for(let o of [...p.children])if(o.isMesh&&!o.material.transparent){
 o.updateMatrix();let geo=o.geometry.clone().applyMatrix4(o.matrix)
 if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
 if(!parts.has(o.material))parts.set(o.material,[])
 parts.get(o.material).push(geo);p.remove(o)}
 for(let [m,arr] of parts)mesh(p,mergeGeometries(arr),m,0,0,0)
}
const lampMat=new T.MeshBasicMaterial({color:0xffd36d}),metal=0x3e4149,snow=0xe5efff
const houseGlass=new T.MeshStandardMaterial({color:0x938776,emissive:0x362716,emissiveIntensity:.22,roughness:.38})
let wood,oak,slate,rock,lime
function mat(im,x,y,n,color){
 let c=document.createElement('canvas');c.width=c.height=512;c.getContext('2d').drawImage(im,x*n+5,y*n+5,n-10,n-10,0,0,512,512)
 let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.wrapS=map.wrapT=T.RepeatWrapping
 return new T.MeshStandardMaterial({map,color,bumpMap:map,bumpScale:.13,roughness:.86})}
function house(x,z,angle,w,h,d,id){
 let name=['cabin','inn','shop','cabin'][id%4],gp=group(scene,x,terrace(x,z),z)
 gp.rotation.y=angle
 let obj=winterObject(name),mat=obj.material.clone()
 mat.onBeforeCompile=obj.material.onBeforeCompile;mat.customProgramCacheKey=obj.material.customProgramCacheKey
 mat.transparent=true;obj.material=mat
 obj.scale.set(w/6,(h+w*.32)/6.9,d/7);gp.add(obj)
 mat.userData.base=1;obj.userData.base=1
 models.push({name,p:gp,x,z,angle,w,d,top:h+w*.32,fade:1})
 walls.push({x,z,angle,w:w/2+.29,d:d/2+.39})

}

function cargo(x,z,n){
 let p=group(scene,x,0,z)
 for(let j=0;j<n;j++){
 let X=j%3*1.02,Z=j>2?.04:0,y=j>2?1.17:0
 if(j%3===1){
 box(p,wood,X,y+.52,Z,1,1,1)
 for(let s of [-1,1]){
 box(p,oak,X+s*.45,y+.5,Z,.1,1.07,1.09);box(p,oak,X,y+.51+s*.46,Z,1.04,.11,1.1)
 box(p,oak,X,y+.5,Z+s*.52,1.29,.11,.095).rotation.z=.77}
 }else{
 cyl(p,wood,X,y+.55,Z,.445,1.1)
 for(let dy of [.12,.34,.89,1.05])cyl(p,metal,X,y+dy,Z,.463,.073)
 cyl(p,j%2?wood:snow,X,y+1.115,Z,.413,.033)}
 }
 bake(p);stain(p,0x1a1723,4,.86).position.set(.85,.17,0)
 walls.push({x:x+.94,z,w:1.63,d:.72,angle:0,cargo:n})
}
function lantern(x,z){
 let p=group(scene,x,0,z)
 cyl(p,metal,0,1.43,0,.085,2.86);cyl(p,rock,0,.34,0,.22,.68)
 box(p,lampMat,0,2.98,0,.48,.74,.48)
 for(let j of [-1,1])for(let k of [-1,1])box(p,metal,j*.24,3,k*.24,.052,.8,.052)
 for(let y of [2.58,3.4])box(p,metal,0,y,0,.71,.11,.71)
 mesh(p,new T.ConeGeometry(.52,.42,4),snow,0,3.65,0).rotation.y=.78
 bake(p);glow(p,0,3,0,2.6,0xff9b2a,.74)
 lamps.push(V(x,2.84,z))
 walls.push({x,z,w:.38,d:.38,angle:0,kind:"wall",top:3.88})
}
// The south yard uses regular collision shapes so this route can be entered
// from either side, without a separate tutorial scene or a change of save.
function buildPractice61(){
 const x=OX-10,root=group(scene,x,0,OZ),lumber=0x965431,brace=0x553529
 const fence=17.8
 for(let d of [-1,1])box(root,brace,d*1.53,.51,fence,.15,1.02,.18)
 for(let y of [.42,.88])box(root,lumber,0,y,fence,3.14,.16,.14)
 box(root,snow,0,1.005,fence,3.2,.09,.18)
 walls.push({x,z:OZ+fence,w:1.6,d:.09,angle:0,kind:'fence',top:1.05})
 for(const [z,n] of [[15.25,1],[13.16,2]]){
  for(let i=0;i<n;i++){
   const y=.56+i*1.1
   box(root,lumber,0,y,z,1.59,1.04,1.38)
   for(let s of [-1,1]){
    box(root,brace,0,y+s*.45,z,1.65,.13,1.46)
    box(root,brace,s*.74,y,z,.12,1.03,1.45)
    beam(root,0xdfab65,V(0,y+.15,z+.71),V(s*.32,y-.12,z+.71),.095)
   }
  }
  box(root,snow,0,n*1.1,z,1.66,.08,1.46)
  walls.push({x,z:OZ+z,w:.83,d:.73,angle:0,kind:'crate',top:n*1.1+.04})
 }
 bake(root)
}
function paving(image){
 let c=document.createElement('canvas');c.width=c.height=2048;let g=c.getContext('2d')
 for(let i=0;i<8;i++)for(let j=0;j<8;j++)g.drawImage(image,i*256,j*256,256,256)
 let data=g.getImageData(0,0,2048,2048),b=data.data
 let noise=Array.from({length:65536},rand)
 function N(x,y){let u=x|0,v=y|0,h=x-u,k=y-v,i=(u+v*256)&65535
 return (noise[i]*(1-h)+noise[i+1&65535]*h)*(1-k)+(noise[i+256&65535]*(1-h)+noise[i+257&65535]*h)*k}
 function snowAt(i,j){let x=abs(i-1024)/32,z=abs(j-1024)/32
 return min(x-2.4,z-2.12,hypot(x,z)-7.4)+3.7*(N(i/117,j/117)-.49)+1.38*(N(i/33,j/33)-.5)+.67*N(i/9,j/9)+.31*N(i/3,j/3)}
 for(let j=0;j<2048;j++)for(let i=0;i<2048;i++){
 let f=min(1,max(0,(snowAt(i,j)+.22)*2.8)),idx=4*(j*2048+i),t=rand()*11+N(i/31,j/31)*10
 // Packed snow softens the underlying gravel; faint paired ruts follow the lanes.
 let x=(i-1024)/32,z=(j-1024)/32,rad=hypot(x,z),rut=min(abs(abs(x)-.95-.06*sin(z*.5)),abs(abs(z)-.95-.06*sin(x*.5)))
 let groove=max(0,1-rut/.33)*min(1,max(0,(rad-4)/4))*8
 let gravel=157+((b[idx]+b[idx+1]+b[idx+2])/3-120)*.22+t*.32
 b[idx]=(gravel-4)*(1-f)+(205+t)*f-groove;b[idx+1]=(gravel+5)*(1-f)+(214+t)*f-groove;b[idx+2]=(gravel+19)*(1-f)+(232+t)*f-groove}
 g.putImageData(data,0,0)
 let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 let geo=new T.PlaneGeometry(64,64,200,200);geo.rotateX(-A)
 let attr=geo.attributes.position
 for(let i=0;i<attr.count;i++){let x=attr.getX(i),z=attr.getZ(i)
 let across=min(abs(x),abs(z)),along=max(abs(x),abs(z))
 let blend=limit((along-6)/4,0,1)*limit((30-along)/5,0,1)*limit((6-across)/2,0,1)
 let profile=blend?(abs(x)<abs(z)?laneHeight(x,z):laneHeight(z,x)):0
 attr.setY(i,blend*max(.006,.053+profile*.77)+(1-blend)*min(1,max(0,min(abs(z-24),abs(x+32))-2.55))*.15*min(1,max(0,snowAt(x*32+1024,z*32+1024)/1.4))*(.84+.16*sin(x*2+z)))}
 geo.computeVertexNormals()
 let m=mesh(scene,geo,new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.21}),OX,0,OZ);m.castShadow=false;winterPaving(m.material);snowRender.surface(m.material,'plaza')
}
let world61,controller61,follow61,feedback61,ledgeHint61=false
const p={x:0,z:2,vx:0,vz:0,face:2.92,air:0,flash:0},state={p,height:b=>b.motion?.y??b.carve?.ground??floorAt(b.x,b.z),ground:b=>b.motion?.shadowY??floorAt(b.x,b.z),surface:a=>(onSheet(a)||frozen42(a.x,a.z))?'ice':waterDepth(a.x,a.z)>.06?'water':''}
let cat,now=0,angle=0,zoom=26,pitch=.70,drag=null,focus=V(0,2.8,2),cool=0,mode='r',modeTime=-9,aim=V(0,0,-1),animals=[],pool=[],keys=new Set
const ray=new T.Raycaster,flat=new T.Plane(V(0,1,0),0),pointer=new T.Vector2(0,.7)
function wolves(){
 for(let [i,b]of animals.entries()){b.x=[-2.6,0,2.6][i];b.z=-3;b.hp=4;b.dead=0;b.stun=0;b.flash=0;b.face=0}
}
function cast(k){
 if(battle||ride||lift||contest||villageRide60||controller61?.busy()||p.motion&&!p.motion.grounded||cool>0||p.fallen||p.action?.charging||p.action?.heavy)return
 const melee=k==='j'||k==='l'
 if(melee){
  freeCombo=now-lastFreeSwing<.92?(freeCombo+1)%6:0;lastFreeSwing=k==='l'?-2:now
  p.action=selectSword64(freeCombo,keys,false,false,k==='l')
  cool=p.action.duration/gearStats().attack
 }else{
 if(k!=='j')mode=k
 cool=1.46
 p.action={k,age:0,duration:.71,hit:.275,combo:0}
 }
 ray.setFromCamera(pointer,cam)
 flat.constant=-height(p.x,p.z);let q=ray.ray.intersectPlane(flat,V())
 if(q){aim.copy(q).sub(V(p.x,height(p.x,p.z),p.z)).normalize();if(aim.lengthSq()<.5)aim.set(0,0,-1)}
 p.face=atan2(aim.x,aim.z)
 if(melee){
  const close=closestWild60(3.3)||animals.filter(a=>a.hp>0&&D(a.x,a.z)<3.3).sort((a,b)=>D(a.x,a.z)-D(b.x,b.z))[0]
  if(close)p.face=atan2(close.x-p.x,close.z-p.z)
  if(k==='j')swingSound()
  return
 }
 if(window.capture)log.push([window.frameNo,k]);else{let a=new Audio(audio[k]||audio.t);a.volume=.42;a.play().catch(()=>{})}
}
const qualityKey='hemu.quality.1',qualityNames=['均衡','流畅','清晰']
function setQuality(q,notify=false){
 if(!Number.isInteger(q)||q<0||q>2)return
 quality39=q
 if(isTouch){phoneScale=1;phoneRatio=[1.25,1,1.65][q];resize()}
 for(let b of document.querySelectorAll('[data-quality]'))b.setAttribute('aria-pressed',String(Number(b.dataset.quality)===q))
 $('qualityDescription').textContent=['兼顾细节与流畅度。','降低渲染开销，适合较慢的设备。','优先保留水面与场景细节。'][q]
 if(notify){
  try{localStorage.setItem(qualityKey,String(q))}catch{toast('画质设置无法保存，请检查浏览器存储权限')}
  const badge=$('quality');badge.hidden=false;badge.textContent=qualityNames[q]+(isTouch?'':' · F2');clearTimeout(badge.timer);badge.timer=setTimeout(()=>badge.hidden=true,1600)
 }
}
function initSettings(){
 let q=isTouch?1:0;try{let saved=localStorage.getItem(qualityKey);if(saved!==null&&/^[012]$/.test(saved))q=Number(saved)}catch{}
 setQuality(q)
 const panel=$('settingsPanel')
 $('settingsBtn').onclick=()=>{cancelCharge();keys.clear();drag=null;panel.showModal()}
 $('streetBtn').onclick=()=>{cancelCharge();keys.clear();drag=null;if(!battle&&!contest&&!lift&&$('chart').hidden)trailKeys('v');$('streetBtn').blur()}
 $('settingsClose').onclick=()=>panel.close()
 panel.onclose=()=>{keys.clear();drag=null}
 for(let b of document.querySelectorAll('[data-quality]'))b.onclick=()=>setQuality(Number(b.dataset.quality),true)
}
function preview58(k){
 clearWaves();trial();angle=0;pitch=.55
 zoom=cam.aspect<1?('ru'.includes(k)?40:29):'ru'.includes(k)?23:19
 Object.assign(animals[1],{x:0,z:-66})
 focus.set(p.x,1.65+floorAt(p.x,p.z),p.z)
 cast(k);p.face=PI
 for(const b of document.querySelectorAll('#spells58 button'))b.setAttribute('aria-pressed',String(b.dataset.key===k))
}
function gallery58(){
 const style=document.createElement('style')
 style.textContent=`
 body>*:not(canvas):not(#spells58){display:none!important}
 #spells58{position:fixed;bottom:calc(12px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;gap:4px;z-index:9999;background:#102232dd;padding:6px;border-radius:14px}
 #spells58 button,#spells58 a{position:static;display:block;width:clamp(37px,12vw,76px);padding:7px 0;border:0;border-radius:9px;text-align:center;background:#294157;color:white;font:14px/1.45 sans-serif;text-decoration:none;cursor:pointer}
 #spells58 button[aria-pressed=true]{background:#ace6ff;color:#092439}`
 document.head.append(style)
 const bar=document.createElement('nav');bar.id='spells58'
 for(const [key,name] of Object.entries({r:'冰晶',f:'火环',t:'星链',u:'风暴',i:'陨星',o:'重力'})){
  const b=document.createElement('button');b.dataset.key=key;b.innerHTML=key.toUpperCase()+'<br>'+name
  b.onclick=()=>{enableSound();preview58(key)};bar.append(b)
 }
 bar.insertAdjacentHTML('beforeend','<a href="./index.html">返回<br>村庄</a>')
 bar.lastChild.onclick=ev=>{ev.preventDefault();location.hash="";location.reload()};document.body.append(bar);preview58('r')
}
onkeydown=e=>{
 if(!simReady)return
 if($('gearPanel').open){if(e.key.toLowerCase()==='g'&&!e.repeat)toggleGear();return}
 if(showcase){if(!e.repeat&&!e.ctrlKey&&!e.altKey&&/^[rftuio]$/i.test(e.key)){enableSound();preview58(e.key.toLowerCase())}return}
 if(e.key==='F2'){e.preventDefault();if(!e.repeat)setQuality((quality39+1)%3,true);return}
 if($('settingsPanel').open)return
 if(e.target.tagName==='INPUT'){if(e.key==='Escape')toggle();return}
 enableSound();if(e.repeat||e.ctrlKey&&e.key!=='Control'||e.altKey||e.metaKey)return
 let k=e.key.toLowerCase();if(k==='y'&&battle&&$('chart').hidden){beginDuel();return}if(battle){e.preventDefault();if(!villageRide60&&(k==="j"||k==="l"))keys.add(k);combatKey(k);return}if(k===' '||k==='control')e.preventDefault();if(trailKeys(k))return;keys.add(k)
 if('rftjuiol'.includes(k))cast(k)
}
onkeyup=e=>keys.delete(e.key.toLowerCase());onblur=()=>{cancelCharge();drag=null;keys.clear();rideFX62?.({p,q:null,dt:0})}
onwheel=e=>{if($('gearPanel')?.open||$('settingsPanel').open||battle&&!battle.open||!$('chart').hidden)return;zoom=min(36,max(10,zoom+e.deltaY*.014))}
r.domElement.onpointerdown=e=>{if(isTouch&&e.pointerType!=='mouse')return;drag=[e.clientX,e.clientY];r.domElement.setPointerCapture(e.pointerId)}
onpointermove=e=>{
 if(isTouch&&e.pointerType!=='mouse')return
 if(drag&&!contest&&(!battle||battle.open)){angle-=(e.clientX-drag[0])*.006;pitch=min(1.19,max(.09,pitch+(e.clientY-drag[1])*.004));drag=[e.clientX,e.clientY]}
 else pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
}
onpointerup=e=>{if(e.pointerType==='mouse')drag=null}
function ok(x,z,pad=0){return inWorld(x,z)&&!villagePhysics?.blocks(x,z,pad)&&!blocked42(x,z,pad)&&canCross(x,z)}
function waterDepth(x,z){
 if(nearBridge(x,z)||frozen42(x,z)||riverAt(x,z)>8.2||z< -1510||z>192)return 0
 let bed=height(x,z)-.065-limit((8.2-riverAt(x,z))*.62,0,1.2)
 return max(0,WATER_Y+nature.rise-bed)
}
function waterWalk(x,z){return inWorld(x,z)&&!villagePhysics?.blocks(x,z)&&!blocked42(x,z,0)&&(canCross(x,z)||waterDepth(x,z)>.035)}
const lights=[0,1,2,3,4].map(()=>{let l=new T.PointLight(0xff9f49,0,8,1.6);scene.add(l);return l})
const gem=new T.OctahedronGeometry(1),colors={r:0x55deff,f:0xff5b10,t:0x9c68ff,j:0xe1fbff}
function shot(x,z,q,start,len,small,k){
 let main=group(scene,x,height(x,z),z),color=colors[k],tip=mesh(main,gem,new T.MeshBasicMaterial({color:0xecffff}),0,1,0,.082,.09,.42)
 tip.castShadow=false;tip.rotation.y=q
 let star=glow(main,0,0,0,small?.4:.83,0xffffff,.96)
 tip.userData.star=star
 let flare=glow(main,0,1,0,small?.82:1.34,color,.95)
 let trail=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:14},()=>V())),new T.LineBasicMaterial({color,transparent:true,blending:T.AdditiveBlending}))
 main.add(trail);trail.frustumCulled=false
 pool.push({main,tip,flare,trail,color,x,z,q,start,len,small,k,speed:small?.42:.5,hit:false})
}
function vfx(){
 if(battle){impact(p.action.k);return}
 if(p.action.k==='r'){if(!showcase)nature.spell('r',p.x,p.z,5);iceWave();if(!showcase){riverSpell();hitWild60('r')}}
 if('ftuio'.includes(p.action.k)){unleash(p.action.k);hitWild60(p.action.k);return}
 let origin=V(p.x,0,p.z),q=p.face,k=p.action.k
 for(let i=-3;i<=3;i++){
 let angle=q+i*.32,len=5.9+cos(i*3)*.86
 shot(origin.x,origin.z,angle,now+.025*abs(i),len,false,k)
 }
}
function updateFx(){
 for(let i=pool.length-1;i>=0;i--){
 let o=pool[i],{x,z,q,start,tip,flare,trail,main,small,k,len}=o,u=(now-start)/o.speed
 main.visible=u>=0;if(u<0)continue
 const at=(t,v)=>v.set(sin(q)*t*len,(k==='t'?7*(1-t):1)+sin(t*PI)*(small?.53:1.3),cos(q)*t*len)
 at(min(1,u),tip.position);flare.position.copy(tip.position);tip.userData.star.position.copy(tip.position)
 let attr=trail.geometry.attributes.position
 for(let j=0;j<14;j++){let v=at(min(1,max(0,u-j*.031)),V());attr.setXYZ(j,v.x+(k==='t'?.15*sin(j*57+now*20):0),v.y,v.z)}
 attr.needsUpdate=true
 let X=x+tip.position.x,Z=z+tip.position.z
 for(let b of animals)if(b.hp>0&&b.stun<=0&&hypot(X-b.x,Z-b.z)<(small?.96:1.35)){b.hp=max(0,b.hp-(small?1:2));b.stun=.24;b.flash=.13;b.dead=.43}
 if(u>=1&&!o.hit){
 o.hit=true;flare.scale.setScalar(small?1.22:3.55)
 if(!small)for(let j=0;j<6;j++)shot(X,Z,j*1.047+q,now,1.8+rand()*2.6,true,k)
 }
 if(u>1){tip.userData.star.material.opacity=max(0,1-(u-1)*2)
 if(!small){tip.userData.star.scale.setScalar(1.83);for(let j=0;j<14;j++){let a=j*2.4,rad=(u-1)*6*(.68+.3*cos(j*5))
 attr.setXYZ(j,tip.position.x+sin(a)*rad,tip.position.y+cos(a)*rad,tip.position.z+sin(a*2)*rad*.6)}}
 flare.material.opacity=max(0,1-(u-1)*1.86);tip.visible=false}
 if(u>1.55){scene.remove(main);trail.geometry.dispose();trail.material.dispose();tip.material.dispose();flare.material.dispose();tip.userData.star.material.dispose();pool.splice(i,1)}
 }
 for(let i=0;i<3;i++){
 let l=lights[i],o=pool.filter(o=>!o.small)[i*3]||pool[i*7]
 l.intensity=0
 if(o&&o.main.visible){l.position.copy(o.main.position).add(o.tip.position);l.position.y=max(l.position.y,1.5);l.color.set(o.color);l.intensity=(o.small?8:o.hit?36:19)*o.flare.material.opacity}
 }
}
function step(dt){
 if(!$('chart').hidden||$('settingsPanel').open||$('gearPanel').open||battle?.pause){
  rideFX62({p,q:null,dt:0});return
 }
 combatFeedback(dt)
 if(battle?.end)return
 if(battle?.slow64>0){
  const slow=min(dt,battle.slow64)
  battle.slow64-=slow;dt-=slow*.6
 }
 const stop=battle?battle.freeze:outsideStop
 if(stop>0){
  let gap=min(dt,stop)
  if(battle)battle.freeze-=gap;else outsideStop-=gap
  dt-=gap
  if(dt<.00001)return
 }
 now+=dt;cool-=dt;defenseTick64(dt);track(dt);if(battle)fight(dt)
 else if(!p.action&&keys.has('j')&&cool<=0)cast('j')
 let x=+keys.has('d')-keys.has('a'),z=+keys.has('s')-keys.has('w'),l=(keys.has('shift')?8.2:5.4)/max(1,hypot(x,z)),s=sin(angle),c=cos(angle)
 const walking=!battle&&!contest&&!ride&&!lift&&!villageRide60
 const ground=nature.sample(p.x,p.z)
 if(onSheet(p)||frozen42(p.x,p.z)){ground.ice=.03;ground.depth=0}
 const onFoot=walking&&!showcase
 if(!onFoot&&p.motion)controller61.reset()
 if(onFoot&&!p.motion)controller61.place()
 const footing=traction(p,cat,dt,ground,onFoot&&p.motion.grounded,controller61.footHeight,x*c+z*s,z*c-x*s)
 if(footing.started){toast('脚下一滑！冰面上慢行，缓慢转向');nature.track(p.x,p.z,.43,1)}
 if(footing.fallen){x=z=0;l=0}
 if(lift||ride||contest||villageRide60||battle&&(battle.end||p.down||p.roll)){x=z=0;l=0}let m=p.action
 if(p.block64)l*=.36
 let contact=false
 if(m){l*=m.charging?.18:.32;contact=tickAction(m,dt)}
 if(villageRide60)villageRide60.slash=p.action?.mounted?limit(p.action.age/p.action.duration,.001,1):0
 if(m?.advance&&!villageRide60){
 let t=min(1,m.age/m.hit),dist=m.advance*t*t*(3-2*t),delta=dist-(m.moved||0)
 const bearing=m.side?angle+m.side*PI/2:p.face
 let ax=p.x+sin(bearing)*delta,az=p.z+cos(bearing)*delta;if(battle?.open)movePlayer63(ax-p.x,az-p.z);else if(onFoot?world61.canStand(ax,az,p.motion.y):ok(ax,az)){p.x=ax;p.z=az}m.moved=dist
 }
 if(contact){swordStrike();if(!battle)hitWild60('j',m)}
 const {windX,windZ}=nature.air
 state.windX=windX;state.windZ=windZ
 if(onFoot){
  const wet=waterDepth(p.x,p.z)
  const waterFlow=wet>0?(riverX(p.z+.5)-riverX(p.z-.5))*.42:0
  surfaceMotion(dt)
  const norm=max(1,hypot(x,z))
  controller61.step(dt,{dx:(x*c+z*s)/norm,dz:(z*c-x*s)/norm,side:x,running:keys.has('shift'),
   held:keys.has(' '),actionScale:m ? (m.charging ? .18 : .32) : 1,
   speed:powderSpeed()*(progress.warm>now?.5+.5*footing.speed:footing.speed),grip:footing.grip,
   icy:ground.ice>.01,wood:nearBridge(p.x,p.z),depth:ground.depth,water:wet,
   flowX:waterFlow,flowZ:.42+nature.rise*3,windX,windZ})
 }else if(!villageRide60){
 let grip=(onSheet(p)||frozen42(p.x,p.z))&&!p.air&&!p.roll&&!p.down?(x||z?5.6:2.25):19
 let follow=1-Math.exp(-grip*dt);
 p.vx+=((x*c+z*s)*l-p.vx)*follow;p.vz+=((z*c-x*s)*l-p.vz)*follow
 let wet=waterDepth(p.x,p.z)
 if(wet>0&&!ride&&!lift&&!contest&&!villageRide60){
  // Drag and a weak current along the river tangent.
  let drag=1-Math.exp(-dt*min(5,wet*5)),flow=riverX(p.z+.5)-riverX(p.z-.5)
  p.vx+=(flow*.42-p.vx)*drag;p.vz+=(.42+nature.rise*3-p.vz)*drag
 }
 if(!m&&!p.block64&&(x||z))p.face=atan2(p.vx,p.vz)
 if(battle&&onIce(p)) {p.vx=p.vx*.35+(battle.slideX||0)*.65;p.vz=p.vz*.35+(battle.slideZ||0)*.65}
 if(battle){battle.slideX=p.vx;battle.slideZ=p.vz}
 if(battle?.open)movePlayer63(p.vx*dt,p.vz*dt)
 else{
  if(waterWalk(p.x+p.vx*dt,p.z))p.x+=p.vx*dt
  if(waterWalk(p.x,p.z+p.vz*dt))p.z+=p.vz*dt
 }
 }
 riverWater?.tick(dt,now,p,!ride&&!lift&&!contest&&!villageRide60&&(!p.motion||p.motion.grounded)&&waterDepth(p.x,p.z)>.06,nature.rise)
 if(battle?.open)aimEncounter63(battle,dt)
 else focus.lerp(V(p.x-(contest?1.4:0),(villageRide60?1.85+villageRide60.air*.65:contest?1.05+contest.air*.35:ride?3.7:look?1.6:showcase?1.77:2.8)+state.height(p)-.12,p.z),1-Math.exp(-(contest?18:9)*dt))
 if(battle&&!battle.open)focus.lerp(V((p.x+battle.b.x)*.36,1.15,-64+(p.z+65)*.4+(battle.b.z+65)*.34),1-Math.exp(-6*dt))
 cam.position.copy(focus).add(V(s*cos(pitch),sin(pitch),c*cos(pitch)).multiplyScalar(zoom))
 const cameraTarget61=follow61({dt,p,angle,zoom:zoom+(battle?.pullback||0),pitch,look,active:onFoot||!!villageRide60||!!battle?.open,combat:battle?.open?{y:floorAt(p.x,p.z),grounded:true}:null,ride:villageRide60,shake:shakeLevel})
 worldSky.position.set(cam.position.x,54+height(p.x,p.z),cam.position.z);cam.position.y=max(cam.position.y,height(cam.position.x,cam.position.z)+1.9);cam.lookAt(cameraTarget61);combatCamera(dt);cam.updateMatrixWorld();for(const o of signs){let v=o.getWorldPosition(V()).applyMatrix4(cam.matrixWorldInverse);o.visible=!showcase&&!battle&&!(villageRide60&&o.userData.course)&&-v.z>zoom*(contest?1.6:villageRide60 ? .94 : .71)&&-v.z<60}
 for(let o of models){
 let dx=o.x-p.x,dz=o.z-p.z,d=dx*s+dz*c
 let blocked=(d>0&&abs(dx*c-dz*s)<max(o.w,o.d)*.7&&d<(o.top-1)/Math.tan(pitch)+o.d*.68);if((p.motion?.y??villageRide60?.y)>o.p.position.y+1.85&&abs(dx*cos(o.angle)-dz*sin(o.angle))<o.w*.5+1&&abs(dx*sin(o.angle)+dz*cos(o.angle))<o.d*.5+1)blocked=false
 o.fade+=((blocked?(villageRide60?.025:.105):1)-o.fade)*(1-Math.exp(-18*dt));for(let m of o.p.children){m.material.opacity=o.fade*m.userData.base;m.material.depthWrite=o.fade>.85&&!m.material.map?.isCanvasTexture?true:o.fade>.85&&m.userData.base===1}
 }
 lamps.sort((a,b)=>a.distanceToSquared(focus)-b.distanceToSquared(focus))
 for(let j=0;j<2;j++){lights[j+3].position.copy(lamps[j]);lights[j+3].intensity=(12+19*climate.dark)+sin(now*5+j);lights[j+3].color.set(0xff9e3d)}
 winterTick(dt)
 naturalIce.update(dt,nature,p)
 updateWinterWeather(dt,nature,p.x,p.z,onFoot&&p.motion.grounded?max(hypot(p.vx,p.vz),p.motion.state==='bump'?p.motion.impact:0):0)
 feedback61({dt,p,now,sound:sound35,windX,windZ})
 rideFX62({dt,p,q:villageRide60,sound:document.hasFocus()?sound35:null,windX,windZ})
 villagePhysics.update(dt,nature,p)
 tickDestruction63(dt);lifeTick(dt);tickAtlas(dt);fieldTick60(dt);tickWaves(dt);cat.update(state,now,dt);for(let f of locals)f(now,p)
 updateFx();tickElements(dt);if(battle)paintDuel(dt);mixLamps()
 for(let b of animals){recoilStep(b,dt);b.stun=max(0,b.stun-dt);b.dead=max(0,b.dead-dt);b.flash=max(0,b.flash-dt);b.model.update(b,state,now,dt);b.model.root.visible=!!(b.hp>0||b.dead)}
 
}
/*VALLEY*/
async function init(){
 initSettings()
 initShake()
 await loadWinterArt([art0,art1,art2])
 let [im,road]=await Promise.all([atlas,street].map(async src=>{let i=new Image;i.src=src;await i.decode();return i}))
 ;[wood,slate,rock,lime,oak]=[0,1,2,3,4].map((v)=>mat(im,v%2,(v>>1)%2,im.width/2,[0xd2b596,0xb3c0d3,0xb4b0b2,0xfff3e7,0x896f67][v]))
 slate.map.center.set(.5,.5);slate.map.rotation=A;slate.map.repeat.set(1.32,1.54);paving(road)
 ;[[-9.24,-9.47,.18,6.1,4.7,5.1],[.1,-9,-.055,6.15,4.95,5.2],[9.52,-9.5,-.22,6.2,4.32,5.7],[-11,-.9,1.39,6.2,4.8,5.6],[11.5,-.6,-1.34,6.4,5.28,5.9],[-10,7.8,1.84,5.9,4.8,5.6],[10,8,-1.91,6,4.9,5.4],[26,36,PI,6.6,4.65,5.4],[-10,-17,.06,6.4,5,4.7],[5,-17,.13,6.7,5,5.1]].forEach(([x,z,...v],i)=>house(OX+x,OZ+z,...v,i))
 for(let v of [[-3.2,-5.92,3],[1.8,-5.77,4],[-7.6,1.6,3],[5.5,3.6,4],[-5.8,6.4,6],[3,8.2,4],[10,-4.8,5]])cargo(OX+v[0],OZ+v[1],v[2])
 for(let v of [[-5.2,-2.9],[5.57,-3.8],[-4.35,4.72],[4.86,5.33],[-3.64,-12.8],[12,3.8]])lantern(OX+v[0],OZ+v[1])
 for(let [x,z]of [[-7.45,3.72],[5.9,-5.25],[5.15,7.11],[-3.8,9.2]]){
 x+=OX;z+=OZ;let shelf=group(scene,x,0,z)
 for(let j=0;j<3;j++)for(let k=0;k<5-j;k++){
 let y=.3+j*.33,u=(k+j/2)*.39
 cyl(shelf,wood,u,y,0,.212,1.83).rotation.x=A
 cyl(shelf,0xc79769,u,y,.924,.181,.035).rotation.x=A
 if(j===2)mesh(shelf,ball,snow,u,y+.2,0,.24,.121,.94)
 }
 bake(shelf);walls.push({x:x+.8,z,w:1.25,d:1.14,angle:0,kind:"crate",top:1.09})}
 buildPractice61()
 setupTown()
 cat=hero(scene)
 
 for(let j=0;j<3;j++)animals.push({model:wolf(scene),x:0,z:0,hp:0,face:0,vx:0,vz:0,wind:0,leap:0,flash:0,air:0,dead:0,stun:0})
 guardian=wolf(scene,true);buildRange();villageLife();finishWinter(scene,grove,tint37);initDestruction63();finishTown();relocate(OX-4.5,OZ+8);nav=sites[0];winterInit()
 naturalIce=createNaturalIce(T,scene,riverX,nearBridge,WATER_Y)
 villagePhysics=createVillagePhysics(T,scene,models,lamps,lanterns)
 for(const m of [...buildings42,...models])nature.shelter(m.x,m.z,min(12,m.w+4))
 restoreEnvironment()
 initAdventure60()
 world61=createCollisionWorld({walls,models,buildings:buildings42,grid:grid42,cell:cell42,floorAt,inWorld,villagePhysics,waterDepth})
 controller61=createController({p,world:world61,floorAt})
 follow61=createFollowCamera({cam,focus,world:world61})
 feedback61=createMovementEffects({scene,nature,climate})
 rideFX62=createRideEffects({scene,nature})
 if(isTouch)touchUpdate=initTouch({
  canvas:r.domElement,keys,cancelCharge,
  press:key=>window.dispatchEvent(new KeyboardEvent('keydown',{key,cancelable:true})),
  rotate:(dx,dy)=>{if(!contest&&(!battle||battle.open)){angle-=dx*.008;pitch=limit(pitch+dy*.006,.09,1.19)}},
  pinch:factor=>{if(!contest&&(!battle||battle.open))zoom=limit(zoom*factor,10,36)},
  aim:()=>pointer.set(0,.1)
 })
 function draw(dt){
  step(dt)
  if(touchUpdate)touchUpdate(battle?.end?'end':battle?.pause?'pause':battle&&!villageRide60?'fight':contest?(contest.wild?'wild':'ski'):villageRide60?(villageRide60.air?'boardAir':'board'):ride?'ride':lift?'lift':controller61.hanging()?'hang':p.motion&&!p.motion.grounded?'air':ledgeHint61?'ledge':$('hint').textContent.startsWith('乘 ')?'bus':'walk')
  snowRender.contacts(p,battle,animals,wildFoes60,watchers60,!!(ride||lift),sun.intensity)
  snowRender.update(p.x,p.z);renderAlpine()
 }
 draw(.016)
 prepareSpells()
 simReady=true
 addEventListener('pagehide',saveEnvironment)
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelCharge();rideFX62({p,q:null,dt:0});saveEnvironment()}})
 document.querySelector('#load').remove()
 if(saveWarning)toast(saveWarning)
 window.probe={nature,naturalIce,saveEnvironment,villagePhysics,winterArt,atlas42,shops:atlas42.shops,buildings42,bus,route42,flow42,shopTarget,riverX,riverAt,canCross,waterDepth,waterWalk,riverWater,atmosphere,inn,dispatch,people,banks,height,lines,sectors,journey:()=>({lift,service,choice,leg}),elements,waves,grove,onSheet,wildObjects,duel:()=>battle,animals,board,cat,gates,climate,step,sites,stops,platform,totems,route,draw,p,keys,cast,wolves,log,ok,models,scene,cam,r,game:()=>({ride,station,contest,progress,action,angle,nav}),relocate,orbit:(q,v,h)=>{angle=q;zoom=v;pitch=h}}
 Object.assign(window.probe,{world61,destruction63,controller61,practiceStart61,villageBoard61:()=>villageRide60,ski,gearStats,level60,field60,hunting60,wildFoes60,beginDuel,leaveDuel,riverQuestState,riverQuestTarget,riverQuestSites,frozen42})
 if(showcase){gallery58();draw(.016)}
 else if(practice){
  beginDuel();draw(.016)
 }
 if(!window.capture){let last=performance.now();function frameLoop(t){tunePhone((t-last)/1000);draw(min(.05,max(.001,(t-last)/1000)));last=t;requestAnimationFrame(frameLoop)}requestAnimationFrame(frameLoop)}
}
init().catch(e=>{console.error(e.stack);document.querySelector('#load').textContent=e.message})

