let tires=[],busPanels=[],doors42=[],busGlow=[],boardChoice=-1,travelLegs=[]
let coachSpeed=0,wheelSnow
function makeWheelSnow(){
 // Fixed-size spray pool. Stamping is independent of visibility and rendering.
 const count=88,points=new Float32Array(count*3),velocity=new Float32Array(count*3)
 const geometry=new T.BufferGeometry(),attr=new T.BufferAttribute(points,3)
 geometry.setAttribute('position',attr)
 const powder=new T.Points(geometry,new T.PointsMaterial({color:0xeaf5ff,size:.072,opacity:.65,transparent:true,depthWrite:false}))
 powder.frustumCulled=false;scene.add(powder)
 let active=0,emission=0
 return function(dt,depth){
  for(let i=active-1;i>=0;i--){
   const j=i*3
   velocity[j+1]-=9.81*dt
   for(let k of [0,2])velocity[j+k]+=(.45*(k?nature.air.windZ:nature.air.windX)-velocity[j+k])*dt
   for(let k=0;k<3;k++)points[j+k]+=velocity[j+k]*dt
   if(points[j+1]<.07){
    active--
    points.copyWithin(j,active*3,active*3+3)
    velocity.copyWithin(j,active*3,active*3+3)
   }
  }
  if(depth>.006&&coachSpeed>2&&D(bus.position.x,bus.position.z)<48){
   emission+=dt*min(135,coachSpeed*depth*130)
   const s=sin(bus.rotation.y),c=cos(bus.rotation.y)
   while(emission>=1){
    emission--
    if(active===count)continue
    const j=3*active++,side=Math.random()<.5?-1:1
    const outward=side*(.6+Math.random()*1.6),rear=-coachSpeed*(.04+.15*Math.random())
    points[j]=bus.position.x+c*side*1.34-s*3
    points[j+1]=.17;points[j+2]=bus.position.z-s*side*1.34-c*3
    velocity[j]=c*outward+s*rear;velocity[j+2]=c*rear-s*outward
    velocity[j+1]=.55+Math.random()*min(2.3,coachSpeed*.2)
   }
  }
  powder.visible=active>0
  if(active){geometry.setDrawRange(0,active);attr.needsUpdate=true}
 }
}
function busBoard(text,size){
 let canvas=document.createElement('canvas');canvas.width=512;canvas.height=80
 let ctx=canvas.getContext('2d');ctx.fillStyle='#091e26';ctx.fillRect(0,0,512,80)
 ctx.font='bold 52px Microsoft YaHei,sans-serif';ctx.textAlign='center';ctx.fillStyle='#ffe691';ctx.fillText(text,256,60,486)
 let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 return mesh(bus,new T.PlaneGeometry(size,size/6.4),new T.MeshBasicMaterial({map}),0,3.18,4.42)
}
function coachGlazing(){
 let glass=document.createElement('canvas');glass.width=512;glass.height=512
 let g=glass.getContext('2d'),sky=g.createLinearGradient(0,0,0,512)
 sky.addColorStop(0,'#264655');sky.addColorStop(.47,'#578095');sky.addColorStop(.51,'#42667a');sky.addColorStop(1,'#183443')
 g.fillStyle=sky;g.fillRect(0,0,512,512)
 // Reflected peaks and pine silhouettes behind the vertical window frames.
 g.fillStyle='#2d5365';g.beginPath();g.moveTo(0,220)
 for(let j=0;j<=32;j++)g.lineTo(16*j,213+44*sin(j*.52)+15*sin(j*3.27))
 g.lineTo(512,460);g.lineTo(0,460);g.fill()
 for(let i=0;i<11;i++){
 let x=i*51,h=110+112*sin(2.45*i)**2
 g.fillStyle='#244053';g.beginPath();g.moveTo(x-65,435);g.lineTo(x,435-h);g.lineTo(x+65,435);g.fill()
 }
 for(let x of [130,178,370]){g.fillStyle='#c9f5ff30';g.beginPath();g.moveTo(x,0);g.lineTo(x+32,0);g.lineTo(x-98,512);g.lineTo(x-130,512);g.fill()}
 let tex=new T.CanvasTexture(glass);tex.colorSpace=T.SRGBColorSpace
 let pane=new T.MeshBasicMaterial({map:tex})
 for(let s of [-1,1]){
 for(let i=-3;i<=3;i++){
 let window=mesh(bus,new T.PlaneGeometry(1,.82),pane,s*1.408,2.48,i*1.19);window.rotation.y=s*A
 }
 for(let k of [-1,1])mesh(bus,new T.PlaneGeometry(1.18,1.21),pane,k*.637,2.34,s*4.412).rotation.y=s===1?0:PI
 let banner=document.createElement('canvas');banner.width=768;banner.height=100;let ctx=banner.getContext('2d')
 ctx.fillStyle='#f6e3bc';ctx.fillRect(0,0,768,100);ctx.fillStyle='#176269';ctx.font='bold 72px Microsoft YaHei';ctx.textAlign='center';ctx.fillText('禾 木  ·  雪 境 巴 士',384,77)
 let paint=new T.CanvasTexture(banner);paint.colorSpace=T.SRGBColorSpace
 mesh(bus,new T.PlaneGeometry(3,.39),new T.MeshBasicMaterial({map:paint}),1.401*s,1.44,-1.86).rotation.y=s*A
 }
}
function buildTransit(){
 wheelSnow=makeWheelSnow()
 let coach=new Form,lights=new Form
 for(let [j,[x,z,name]]of stops.entries()){
 let leg=atlas42.paths.flat().find(a=>a[0][0]===x&&a[0][1]===z),[u,v]=leg?.[1]||[x+1,z],a=atan2(u-x,v-z)
 let sx=x+4*cos(a),sz=z-4*sin(a)
 platforms.push([sx,sz])
 let hut=group(scene,sx,0,sz);hut.rotation.y=a-A
 let f=new Form
 for(let d of [-1,1]){
 f.box(d*1.72,1.37,-.94,.17,2.84,.17,0x613524).box(d*1.74,2.74,0,.16,.16,2.1,0x683928)
 f.box(d*1.8,2.15,-.92,.3,.56,.3,0xffbc56)
 }
 for(let k=0;k<3;k++)f.box(0,.53+k*.25,-1,3.5,.2,.12,0x925539)
 f.box(0,.58,-.7,3.52,.13,.65,0xb67643).box(0,2.86,0,4,.18,2.2,0x196258).box(0,3,0,4.08,.14,2.27,snow)
 f.mesh(hut)
 marker(scene,linesAt(j).map(i=>i+1).join('/')+' 路 · '+name,sx,3.78,sz,4.6)
 }
 bus=group(scene)
 coach.box(0,1.73,0,2.65,2.52,8.62,0x126d72).box(0,2.53,0,2.72,1.58,8.56,0x143948)
 coach.box(0,3.39,0,2.77,.22,8.76,0xf0e4c6).box(0,3.55,0,2.83,.19,8.8,snow)
 coach.box(0,3.75,-.25,1.94,.3,3.2,0xc3d7db).box(0,3.93,-.25,2,.12,3.29,snow)
 for(let j=-3;j<=3;j++)coach.box(0,3.89,j*.37,1.66,.08,.07,0x657581)
 for(let s of [-1,1]){
 coach.box(0,2.34,s*4.34,2.51,1.31,.12,0x214157)
 coach.box(0,2.34,s*4.411,.055,1.34,.035,0x0d252e)
 coach.box(0,1.07,s*4.35,2.68,.97,.18,0x197674)
 coach.box(0,.55,s*4.4,2.78,.25,.19,0x283c47)
 for(let i=0;i<4;i++)coach.box(0,.85+i*.095,s*4.46,1.22,.051,.06,0x172f39)
 coach.box(0,.57,s*4.514,.59,.19,.04,0xffc748)
 coach.box(s*1.356,1.44,0,.062,.44,8.61,0xf3e7c9).box(s*1.369,1.08,0,.045,.09,8.61,0xe59439)
 for(let j=-3;j<=3;j++){
 lights.box(s*1.37,3.26,j*1.22,.08,.06,.11,0xffbe59)
 let z=j*1.19;coach.box(s*1.378,2.43,z,.05,1.16,1.07,0x315769)
 coach.box(s*1.41,2.93,z,.025,.062,1.05,0x6893a2)
 coach.box(s*1.41,2.02,z,.023,.041,1.03,0x72959e)
 coach.box(s*1.421,2.65,z+.43,.025,.52,.08,0xe3b97e)
 }
 {
 coach.box(s*1.025,1.13,4.49,.46,.32,.11,0x203748)
 lights.box(s*1.025,1.165,4.56,.37,.15,.04,0xfff2b5).box(s*1.04,1.05,-4.47,.24,.52,.04,0xff4929)
 coach.stick([s*.83,1.78,4.45],[s*.28,2.29,4.45],.025,0x132029)
 }
 coach.box(s*1.24,1.72,4.472,.17,.11,.025,0xffae37)
 for(let j=0;j<4;j++)coach.box(s*1.38,.82-j*.071,-3.81,.069,.035,.62,0x1d4751)
 coach.stick([s*1.26,3.15,4.24],[s*1.74,3.18,4.52],.052,0x19282d)
 coach.box(s*1.74,2.86,4.51,.25,.64,.21,0x152a35).box(s*1.74,2.86,4.38,.21,.5,.08,0x93b7c0)
 busGlow.push(glow(bus,s*1.015,1.18,4.62,1.9,0xffdd8b,.61))
 for(let z of [-2.66,2.71]){
 let wheel=group(bus,s*1.34,.62,z),g=new Form
 g.cone(0,0,0,.62,.34,0x17222a,24,1,[0,0,A]).cone(s*.19,0,0,.41,.035,0x79919a,20,1,[0,0,A])
 g.cone(s*.215,0,0,.17,.09,0xc4cdd0,14,1,[0,0,A])
 for(let j=0;j<8;j++)g.cone(s*.22,sin(j*PI/4)*.31,cos(j*PI/4)*.31,.055,.04,0x293944,8,1,[0,0,A])
 g.mesh(wheel);tires.push(wheel)
 }
 let door=group(bus,1.43,0,1.22+s*.345),f=new Form
 f.box(0,1.9,0,.085,2.83,.68,0x172e37).box(.05,2.29,0,.038,1.65,.55,0x355b66).box(.07,1.04,0,.03,.51,.53,0x3d777d)
 f.mesh(door);doors42.push({door,s})
 }
 coach.mesh(bus);coachGlazing();lights.mesh(bus,'glow')
 for(let k=0;k<3;k++)busPanels.push(busBoard(['1  禾木山庄 · 桥头','2  新村 · 友谊峰','3  白桦林 · 雪场'][k],2.47))
 stain(bus,0x1f2637,1,.69).scale.set(4.35,1,11)
 travelLegs=atlas42.paths.map(line=>line.map(points=>{
 let s=[0];for(let j=1;j<points.length;j++)s.push(s.at(-1)+hypot(points[j][0]-points[j-1][0],points[j][1]-points[j-1][1]))
 return {s,points,len:s.at(-1)}
 }))
}
function busPoint(route,t){
 let {s,points,len}=route;t=limit(t,0,len)
 let i=1;while(i<s.length-1&&s[i]<t)i++
 let u=(t-s[i-1])/(s[i]-s[i-1]||1)
 return points[i-1].map((x,k)=>x+(points[i][k]-x)*u)
}
function rideLine(dt){
 let way=travelLegs[service][leg],len=way.len
 let moved=0,depth=0
 if(rest>0){
 coachSpeed=0
 if(ride&&queued&&now-aboardAt>1.55)disembark()
 rest-=dt
 }else{
 // Brake earlier on ice using the remaining stopping distance v²/(2a).
 const road=nature.sample(bus.position.x,bus.position.z)
 depth=road.depth
 const slick=limit(road.ice/.018+road.water*9+depth*1.3,0,1)
 const brake=3.6-2*slick,accel=2.65-1.05*slick
 const target=min(19-2*slick,Math.sqrt(2*brake*max(0,len-travel)))
 const speed=coachSpeed+limit(target-coachSpeed,-brake*dt,accel*dt)
 let dx=min(len-travel,(coachSpeed+speed)*.5*dt);travel+=dx
 coachSpeed=speed;moved=dx
 for(let tire of tires)tire.rotation.x+=dx/.62
 if(travel>=len-.001){
 leg=(leg+1)%lines[service].length;station=lines[service][leg];travel=0;rest=2.6;coachSpeed=0
 if(ride&&((station===15&&boardChoice<0)||station===boardChoice))queued=true
 way=travelLegs[service][leg]
 }}
 let [x,z]=busPoint(way,travel),[a,b]=busPoint(way,travel-2),[u,v]=busPoint(way,travel+2)
 bus.position.set(x,.065+(nearBridge(x,z)?0:limit(nature.sample(x,z).depth-.025,0,.13)),z)
 let dir=atan2(u-a,v-b)
 bus.rotation.y+=atan2(sin(dir-bus.rotation.y),cos(dir-bus.rotation.y))*min(1,dt*10)
 // Keep a remote bus from evicting the player's local footprints.
 if(moved>0&&depth>.001&&(ride||D(x,z)<135)){
  const s=sin(bus.rotation.y),c=cos(bus.rotation.y),n=Math.ceil(moved/.24)
  for(let j=0;j<n;j++)for(let side of [-1,1]){
   const back=2.66+j*moved/n
   const tx=x+c*side*1.34-s*back,tz=z-s*side*1.34-c*back
   if(!nearBridge(tx,tz))nature.track(tx,tz,.22,.86)
  }
 }
 wheelSnow(dt,depth)
 if(ride){p.x=x;p.z=z;p.vx=p.vz=0}
}
function updateBus(dt){
 bus.visible=D(bus.position.x,bus.position.z)<180
 for(let [i,o] of busPanels.entries())o.visible=service===i
 for(let {door,s}of doors42)door.position.z+=(1.22+s*(rest>.45?.96:.345)-door.position.z)*min(1,dt*8)
 for(let gl of busGlow)gl.material.opacity=.4+.44*climate.dark
}
