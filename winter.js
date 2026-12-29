// Each keyframe sets direct light, skylight, haze and the mountain panorama.
const cycle=[
 [0,0x8abfff,.49,0x729bfc,.75,0x243d74,0x384c85,1],
 [6,0xffbe98,.5,0x9daded,1,0x9988ab,0xd18f99,.65],
 [8,0xffba74,2.35,0x9dbbfc,1.18,0xf8bfa0,0xffd095,.08],
 [13,0xffebcf,2.04,0xb5d5ff,1.38,0xb6d3ed,0xffffff,0],
 [17,0xffae68,2.45,0xa0bafa,1.1,0xe59c8b,0xffbc93,.18],
 [18.8,0xa3bfff,.85,0x879ff2,1.05,0x546caa,0x816fbe,.9],
 [21,0x83b8ff,.46,0x6b95f6,.68,0x203766,0x34467b,1],
 [24,0x8abfff,.49,0x729bfc,.75,0x243d74,0x384c85,1]]
const climate={hour:8.1,dark:.9,snow:.25,cover:.08,mode:0,rate:1/24,prints:0}
const uCover={value:0},uNight={value:0},uTime={value:0},uSnow={value:0}
const seasons=[8,13,17,18.8,22],forecast=['自动','晴','小雪','大雪','风雪']
function skipWeather(target,nextDay=false){
 if(climate.mode)climate.snow=[0,0,.28,.7,1][climate.mode]
 let hours=nextDay?24-climate.hour+target:(target-climate.hour+24)%24||24
 while(hours>1e-7){
  const h=min(.25,hours)
  climate.hour=(climate.hour+h)%24
  nature.advance(h,climate.hour,climate.snow)
  naturalIce.update(0,nature,p)
  hours-=h
 }
 climate.hour=target
}
function advance(){skipWeather(seasons.find(x=>x>climate.hour+.08)??8)}
const environmentKey='hemu.nature.1'
function saveEnvironment(){
 if(!simReady||practice)return
 try{localStorage.setItem(environmentKey,JSON.stringify({state:nature.save(),river:naturalIce.save(),hour:climate.hour,mode:climate.mode}))}
 catch{if(!saveWarning){saveWarning='环境痕迹无法保存';toast(saveWarning)}}
}
function restoreEnvironment(){
 try{
  const data=JSON.parse(localStorage.getItem(environmentKey)||'null')
  if(!data)return
  if(!Number.isFinite(data.hour)||data.hour<0||data.hour>=24||!Number.isInteger(data.mode)||data.mode<0||data.mode>4||!nature.restore(data.state))throw Error()
  climate.hour=lastHour=data.hour;climate.mode=data.mode;climate.snow=nature.air.snow
  if(!naturalIce.restore(data.river))throw Error()
 }catch{saveWarning='部分环境记录损坏，已使用默认值'}
}
function weatherChange(){climate.mode=(climate.mode+1)%5}
function winterPaving(mat){
 mat.onBeforeCompile=sh=>{
 sh.uniforms.cover=uCover
 sh.fragmentShader='uniform float cover;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 float amount=smoothstep(.04,1.04,cover+.27*sin(vMapUv.x*23.)*sin(vMapUv.y*31.)+.16*diffuseColor.g);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77,.87,1.),amount*.89);`)
 }}
const homes=[],lanterns=[],wr=rng(184),C=x=>new T.Color(x)
let prevX=0,prevZ=2,printIndex=0
const fill=new T.PointLight(0xffddad,9,6,1.6)
const stamps=[[...sites[3].slice(0,2),'晨光观景台',()=>climate.hour>=6&&climate.hour<10],[...sites[5].slice(0,2),'蓝调禾木桥',()=>climate.hour>=18&&climate.hour<20],[...sites[8].slice(0,2),'雪落河西',()=>climate.snow>.56]]
function stamp(){
 let idx=stamps.findIndex(([x,z])=>D(x,z)<7)
 if(idx<0){toast('按 M 看冬日手帐 · 点击未完成的地点导航');return}
 let [, ,name,valid]=stamps[idx]
 if(progress.visits.includes(idx)){toast(name+' · 已收录');return}
 if(!valid()){toast(['清晨 6 至 10 时再来 · N 调时','蓝调 18 至 20 时再来 · N 调时','等大雪飘起 · C 换天气'][idx]);return}
 progress.visits.push(idx);progress.money+=6;save();toast(name+' · 手帐 '+progress.visits.length+'/3 · 获得 6 雪币')
}
function stampsUI(){
 let el=document.createElement('div')
 el.innerHTML='冬日手帐 · 到达后按 P　'
 stamps.forEach(([x,z,n],i)=>{let b=document.createElement('button');b.style.padding='2px 8px';b.textContent=(progress.visits.includes(i)?'✓ ':'◇ ')+n;b.onclick=()=>{nav=[x,z,n];toggle()};el.append(b)})
 $('help').prepend(el)
}
function winterInit(){
 scene.add(fill)
 $('hour').onclick=advance;$('weather').onclick=weatherChange
 worldSky.material.onBeforeCompile=sh=>{
 Object.assign(sh.uniforms,{night:uNight,clockTime:uTime,storm:uSnow})
 sh.fragmentShader='uniform float night,clockTime,storm;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 vec2 st=vMapUv;
 float wave=.57+.042*sin(st.x*31.+clockTime*.23)+.016*cos(st.x*78.+clockTime*.34);
 float y=st.y-wave;
 float veil=smoothstep(-.06,.04,y)*exp(-max(0.,y)*9.)*(.52+.28*sin(189.*st.x+y*3.+clockTime)+.2*sin(st.x*800.+clockTime*.7));
 vec2 k=st*vec2(950.,160.);
 float star=step(.979,fract(sin(dot(floor(k),vec2(42.7,87.3)))*15432.))*(1.-smoothstep(.02,.23,length(fract(k)-.5)))*smoothstep(.55,.69,st.y);
 diffuseColor.rgb+=pow(night,4.)*(1.-storm)*(veil*mix(vec3(.03,.59,.51),vec3(.41,.1,.7),smoothstep(.03,.21,y))+star);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.4,.53),storm*.58);`)
 }
 for(let o of models){
 let {p:b,w,d,top}=o
 const pane=b.children.find(m=>m.material.isMeshBasicMaterial&&!m.material.map)
 let source=b.localToWorld(V(-.215*w,top+.42,-.16*d))
 let smoke=Array.from({length:7},()=>{let s=new T.Sprite(new T.SpriteMaterial({map:haze,transparent:true,depthWrite:false}));scene.add(s);return s})
 let halo=[]
 for(let sign of [-1,1]){
 for(let j of [-1,1]){
 let pt=b.localToWorld(V(j*w*.324,1.9,sign*(d/2+.31)))
 halo.push(glow(scene,...pt.toArray(),3.65,0xff8625,.38))}
 let pt=b.localToWorld(V(0,.18,sign*(d/2+1.2)))
 let patch=stain(scene,0xff902c,6,.34,true);patch.position.copy(pt);halo.push(patch)}
 homes.push({o,pane,source,smoke,halo,seed:wr()})
 }
 // Garland above the shop front
 for(let i=0;i<=36;i++){
 let x=OX-7+i*14/36,y=4.65-.66*abs(sin(i*PI/12)),z=OZ-2.66
 if(i)beam(scene,metal,V(x-14/36,4.65-.66*abs(sin((i-1)*PI/12)),z),V(x,y,z),.028,.028)
 let bulb=mesh(scene,ball,new T.MeshBasicMaterial(),x,y-.08,z,.074,.097,.074)
 lanterns.push([bulb,glow(scene,x,y-.08,z,1.05,0xff942e,.5)])
 }
 for(let x of [-7,7])box(scene,oak,OX+x,2.36,OZ-2.66,.1,4.72,.1)
 for(let [i,[x,z,a,b]] of [[-3,11,-3,0],[2,1,2,18],[-38,.8,-65,.8],[-66,53,-37,53],[27,-45,45,-45],[54,-31,54,-47],[-64,-1,-103,-1]].entries()){
 const length=hypot(a-x,b-z),speed=1.7+i%3*.23
 let n={id:['kitty','puppy','fox','bunny'][i%4],h:1.64,phase:i,stride:0,walk(t,n){
 let u=(t*speed+length*(i*.34+.6))%(2*length+8),back=u>length+4,v=u-(back?length+4:0)
 let f=limit(v/length,0,1);if(back)f=1-f
 n.x=x+(a-x)*f;n.z=z+(b-z)*f;n.y=floorAt(n.x,n.z)
 n.speed=v<length?speed:0;n.dir=atan2(a-x,b-z)+(back?PI:0);n.stride=8*min(length,v)/speed
 }}
 locals.push(villager(scene,n))
 }
 spindrift.material.onBeforeCompile=sh=>{
 sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float t=length(gl_PointCoord-vec2(.5));
 diffuseColor.a*=1.-smoothstep(.08,.49,t);`)
 sh.vertexShader=sh.vertexShader.replace('#include <logdepthbuf_vertex>','gl_PointSize=clamp(gl_PointSize,2.0,10.0);\n#include <logdepthbuf_vertex>')
 }
 spindrift.frustumCulled=false;spindrift.material.depthWrite=false;spindrift.material.fog=false
}
function winterTick(dt){
 fill.position.set(p.x+1.8*sin(angle+.62),height(p.x,p.z)+2.74,p.z+1.8*cos(angle+.62))
 fill.intensity=ride?0:5+climate.dark*7
 let c=climate,h=c.hour=(c.hour+dt*c.rate)%24
 let i=cycle.findIndex(k=>k[0]>h),a=cycle[i-1],b=cycle[i],f=(h-a[0])/(b[0]-a[0])
 const mix=j=>a[j]+f*(b[j]-a[j]),tint=j=>C(a[j]).lerp(C(b[j]),f)
 let power=[.37+.36*sin(now*.053),0,.28,.7,1][c.mode]
 c.snow+=(power-c.snow)*(1-Math.exp(-dt*1.35))
 nature.tick(dt,c)
 const {windX:wind,windZ,temp}=nature.air
 let s=c.snow,dark=c.dark=mix(7)
 if(now-lastSave>45){lastSave=now;saveEnvironment()}
 const local=nature.sample(p.x,p.z)
 $('conditions').textContent=temp.toFixed(1)+'°C · 积雪 '+Math.round(local.depth*100)+' cm · 风 '+hypot(wind,windZ).toFixed(1)+' m/s'+(local.ice>.005&&local.depth<.04?' · 路滑':'')
 // A continuous 3.5 cm blanket hides the substrate. Track depth stays local.
 c.cover=limit(nature.baseDepth/.035,0,1)
 uCover.value=limit((nature.baseDepth-.025)/.12,0,1);uTime.value=now;uNight.value=dark;uSnow.value=s
 let mins=Math.floor(h*60),time=String(Math.floor(mins/60)).padStart(2,'0')+'∶'+String(mins%60).padStart(2,'0')
 $('hour').textContent=time+'  '+(h<5||h>20?'星夜':h<9?'晨曦':h<16?'白昼':h<18?'夕照':'蓝调')+(isTouch?'':'  N')
 $('weather').textContent=(c.mode?forecast[c.mode]:'自动 · '+(s<.1?'晴':s<.45?'小雪':'大雪'))+(isTouch?'':'  C')
 ambient.color.copy(tint(3));ambient.intensity=mix(4)+.32*s
 ambient.groundColor.copy(tint(3)).multiplyScalar(.48)
 sun.color.copy(tint(1));sun.intensity=mix(2)*(1-.8*s)
 sun.position.set(p.x+24*sin((h-13)*.29),height(p.x,p.z)+13+16*max(0,cos((h-13)*.45)),p.z+14)
 scene.background.copy(tint(5));scene.fog.color.copy(tint(5));scene.fog.density=p.x>66&&abs(p.z+40)<13?.00285+.012*s*s:.0049+.017*s*s
 worldSky.material.color.copy(tint(6))
 tickAtmosphere(now,sun,climate)
 for(let {o,pane,source,smoke,halo,seed} of homes){
 let warm=limit((dark-seed*.45)*2.4,0,1),near=D(o.x,o.z)<42
 if(pane)pane.material.color.set(0x865e46).lerp(C(0xffdf87),.22+.78*warm)
 for(let el of halo){el.visible=near&&warm>.02;el.material.opacity=warm*o.fade*.42}
 for(let j=0;j<7;j++){
 let el=smoke[j];el.visible=near&&o.fade>.5;if(!el.visible)continue
 let u=(now*.224+j/7+seed)%1
 el.position.copy(source).add(V(u*(wind*2+sin(now+seed*17+u*4)),u*5,u*windZ*2+.44*sin(now+u*5)))
 el.scale.setScalar(1+4*u);el.material.color.set(0xa0afca).lerp(C(0xffdbbc),1-dark)
 el.material.opacity=.28*(1-u)*min(1,u*9)
 }}
 for(let [b,g] of lanterns){b.material.color.set(0x946342).lerp(C(0xffedb0),dark);g.material.opacity=dark*.86}
 let v=spindrift.geometry.attributes.position,count=Math.floor(v.count*s)
 spindrift.geometry.setDrawRange(0,count);spindrift.material.size=.23+s*.106
 spindrift.userData.dx=limit(spindrift.position.x-p.x,-28,28)
 spindrift.userData.dz=limit(spindrift.position.z-p.z,-28,28)
 spindrift.position.set(p.x,height(p.x,p.z),p.z)
 let oldCount=spindrift.userData.active||0
 for(let j=0;j<count;j++){
 if(j>=oldCount){v.setXYZ(j,rand()*56-28,rand()*30-5,rand()*56-28);continue}
 let x=v.getX(j)+spindrift.userData.dx+dt*(wind+.61*sin(now+j)),y=v.getY(j)-dt*(1.4+j%5*.49+s),z=v.getZ(j)+spindrift.userData.dz+dt*windZ
 v.setXYZ(j,x>28?x-56:x< -28?x+56:x,y< -5?25:y,(z>28?z-56:z< -28?z+56:z)+dt*.21*cos(now+j))}
 spindrift.userData.active=count;if(count)v.needsUpdate=true
 for(const person of people){
  if(!Number.isFinite(person.x)||D(person.x,person.z)>32)continue
  if(person.printX===undefined||hypot(person.x-person.printX,person.z-person.printZ)>.47){
   person.printX=person.x;person.printZ=person.z
   if(person.speed>.1&&nature.sample(person.x,person.z).depth>.006)nature.track(person.x,person.z,.13,.64)
  }
 }
 let dx=p.x-prevX,dz=p.z-prevZ,l=hypot(dx,dz)
 if(l>(.48)){
 if(l<2&&!ride&&!contest&&!villageRide60&&riverAt(p.x,p.z)>7){
 let q=atan2(dx,dz),offset=++printIndex%2?.145:-.145
 let x=p.x+offset*cos(q),z=p.z-offset*sin(q)
 if(!lift&&!p.air&&!p.fallen&&nature.sample(x,z).depth>.004){
  nature.track(x,z,.155,.92);nature.track(x+.1*sin(q),z+.1*cos(q),.115,.84);c.prints++
 }
 }
 prevX=p.x;prevZ=p.z}

}
