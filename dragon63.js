// Ground decals use local vertices so both the filled area and its rim hug the slope.
function dragonWarning63(g,t,duration,dive){
 const o=g.warn=effect(t.x,t.z,duration+.1,u=>{
   o.children[0].material.opacity=.21+.18*u+.08*sin(u*PI*6)
 })
 for(const rim of [false,true]){
   const geo=new T.RingGeometry(rim?t.r-.13:0,t.r,48,rim?1:5).rotateX(-PI/2)
   const pos=geo.attributes.position
   for(let i=0;i<pos.count;i++){
     pos.setY(i,floorAt(t.x+pos.getX(i),t.z+pos.getZ(i))-o.position.y+(rim?.105:.085))
   }
   const m=new T.Mesh(geo,new T.MeshBasicMaterial({
     color:rim?0xffef91:dive?0xff3431:0xff6040,transparent:true,opacity:rim?.96:.25,
     side:T.DoubleSide,depthWrite:false
   }))
   m.userData.dispose=true
   o.add(m)
 }
}

function dragonBreath63(b,t,duration){
 const jaw=b.model.root.getObjectByName('frostMouth63')
 const tip=new T.Vector3(),axis=new T.Vector3(0,1,0)
 const o=effect(t.x,t.z,duration,(u,dt,o)=>{
   if(jaw)jaw.getWorldPosition(tip)
   else tip.set(b.x,floorAt(b.x,b.z)+b.air+2,b.z)
   tip.sub(o.position)
   const length=tip.length()
   plume.position.copy(tip).multiplyScalar(.5)
   plume.quaternion.setFromUnitVectors(axis,tip.normalize())
   plume.scale.set(1,length,1)
   const pulse=min(1,u*8,(1-u)*8)
   core.material.opacity=.56*pulse
   mist.material.opacity=.27*pulse
   shards.rotation.y=u*6
   for(let i=0;i<chips.length;i++){
     const f=(u*2+i*.618)%1,r=(.15+f*1.95)*(1+i%4)/4
     chips[i].position.set(sin(i*2.4)*r,.5-f,cos(i*2.4)*r)
   }
 })
 const plume=new T.Group(),shards=new T.Group(),chips=[]
 o.add(plume);plume.add(shards)
 function stream(geo,color,parent){
   const m=new T.Mesh(geo,new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
   m.userData.dispose=true;parent.add(m);return m
 }
 const core=stream(new T.CylinderGeometry(.09,.73,1,9,1,true),0xcaffff,plume)
 const mist=stream(new T.CylinderGeometry(.19,t.r*.86,1,12,1,true),0x43caff,plume)
 for(let i=0;i<20;i++){
   const chip=stream(new T.OctahedronGeometry(),0xb0faff,shards)
   chip.scale.set(.08,.034,.08)
   chips.push(chip)
 }
}

function dragonLanding63(b){
 for(let j=0;j<49;j++){
   const a=j*2.4,r=.65*Math.sqrt(j),x=p.x+r*sin(a),z=p.z+r*cos(a)
   if(world61.canStand(x,z,floorAt(x,z),.95))return {x,z,r:3.55}
 }
 return {x:b.takeoffX,z:b.takeoffZ,r:3.55}
}

function dragonStep63(g,dt){
 const b=g.b,pace=g.rage?.8:1
 function enter(phase,duration,hint){
   phase34(phase,duration)
   b.flight=phase
   g.flightTime=duration
   g.dragonHint=hint
 }
 const u=1-max(0,g.timer)/(g.flightTime||1),ease=u*u*(3-2*u)
 const expired=g.timer<=0
 b.vx=b.vz=0
 if(g.phase==='hunt'||g.phase==='dazed'){
   b.air=0
   if(!expired)return
   b.stun=0;b.recoil=null
   b.takeoffX=b.x;b.takeoffZ=b.z
   g.orbitX=p.x;g.orbitZ=p.z
   g.orbitAngle=atan2(b.x-p.x,b.z-p.z)
   g.orbitRadius=D(b.x,b.z)
   enter('ascend',1.15*pace,'霜龙升空 · 用远程法术追击')
 }else if(g.phase==='ascend'||g.phase==='orbit'){
   const rising=g.phase==='ascend'
   const a=g.orbitAngle+(rising?0:PI*1.19*ease)
   const r=rising?g.orbitRadius+(7.5-g.orbitRadius)*ease:7.5
   const x=g.orbitX+r*sin(a),z=g.orbitZ+r*cos(a)
   if(dt>0){b.vx=(x-b.x)/dt;b.vz=(z-b.z)/dt}
   b.x=x;b.z=z
   b.face=rising?a+PI:a+PI/2
   b.air=rising?5.4*ease:5.4+1.1*sin(PI*u)
   if(!expired)return
   if(rising)enter('orbit',3.3*pace,'高空盘旋 · 留意脚下')
   else{
     g.dragonTarget={x:p.x,z:p.z,r:2.85}
     enter('frostAim',1.25*pace,'冰霜吐息 · 移出红圈')
     dragonWarning63(g,g.dragonTarget,g.timer,false)
   }
 }else{
   const t=g.dragonTarget
   b.face=atan2(t.x-b.x,t.z-b.z)
   if(g.phase==='frostAim'){
     b.wind=min(.78,max(.001,g.timer))
     if(!expired)return
     enter('breath',1.05,'冰霜喷吐 · 远离冰雾')
     dragonBreath63(b,t,g.timer)
     burst(t.x,t.z,0x79eaff,t.r)
     g.hit=false
   }else if(g.phase==='breath'){
     if(!g.hit&&D(t.x,t.z)<t.r){hurt(18,b);g.hit=true}
     if(!expired)return
     g.dragonTarget=dragonLanding63(b)
     enter('diveAim',1.1*pace,'俯冲锁定 · 滚出红圈')
     dragonWarning63(g,g.dragonTarget,g.timer,true)
   }else if(g.phase==='diveAim'){
     b.air=5.4+1.35*ease
     if(!expired)return
     g.diveStart={x:b.x,z:b.z,y:floorAt(b.x,b.z)+b.air}
     enter('dive',.68*pace,'俯冲 · 准备反击')
     dragonWarning63(g,t,g.timer,true)
   }else if(g.phase==='dive'){
     const s=g.diveStart,f=u*u
     b.x=s.x+(t.x-s.x)*f;b.z=s.z+(t.z-s.z)*f
     const ground=floorAt(b.x,b.z)
     b.air=max(2*(1-f),s.y+(floorAt(t.x,t.z)-s.y)*f-ground)
     if(!expired)return
     b.air=0;b.x=t.x;b.z=t.z
     burst(t.x,t.z,0xc3ffff,t.r)
     impactTerrain63(t.x,t.z,t.r,'dive')
     if(D(t.x,t.z)<t.r)hurt(25,b,true)
     enter('dazed',3.6,'霜龙落地 · 近战伤害提高 55%')
     b.stun=g.timer;g.guard=0
   }
 }
}
