// Porch gate dimensions follow the Blender cabin's two front posts, in metres.
export function createVillagePhysics(T,scene,models,lamps,lanterns=[]){
 let revision=0
 const gates=[],signs=[],bulbs=lanterns.map(([bulb,halo])=>({bulb,halo,origin:bulb.position.clone()}))
 const box=new T.BoxGeometry(),material=new T.MeshLambertMaterial()
 const dummy=new T.Object3D(),tint=new T.Color()
 for(const house of models){
  if(house.name!=='cabin')continue
  const {x,z,w,d,angle}=house,c=Math.cos(angle),s=Math.sin(angle)
  const half=1.1*w/6.2,front=d*5.31/8,span=2*half
  const hinge=new T.InstancedMesh(box,material,14)
  hinge.castShadow=hinge.receiveShadow=true
  hinge.position.set(x+s*front-c*half,house.p.position.y+.46*house.top/5.2,z+c*front+s*half)
  hinge.rotation.y=angle
  let index=0
  function board(x,y,z,w,h,d,color,tilt=0){
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.z=tilt;dummy.updateMatrix()
   hinge.setMatrixAt(index,dummy.matrix);hinge.setColorAt(index++,tint.setHex(color))
  }
  for(let j=0;j<8;j++)board(span*(j+.5)/8,.43,0,span*.104,.84+.025*Math.cos(3*j),.08,j%2?0x884c2d:0x985c38)
  for(const y of [.15,.73])board(half,y,.057,span,.13,.065,0x5b3629)
  board(half,.44,.059,Math.hypot(span-.14,.55),.085,.065,0x623927,Math.atan2(.55,span-.14))
  for(const y of [.15,.73])board(.13,y,.104,.34,.073,.031,0x272e34)
  board(span-.16,.71,.126,.18,.078,.075,0xc08b48)
  scene.add(hinge)
  gates.push({house,hinge,span,c,s,front,half,x:x+s*front,z:z+c*front,open:false,angle:0,speed:0,top:hinge.position.y+.89})
 }
 // Only swing the three suspended market signs, leaving navigation markers fixed.
 scene.traverse(o=>{
  if(o.isSprite&&o.position.y===3.34&&o.scale.x===2.45)signs.push({o,origin:o.position.clone()})
 })
 function nearest(p){
  let best,range=2.25
  for(const g of gates){
   const dx=p.x-g.x,dz=p.z-g.z,d=Math.hypot(dx,dz)
   if(d<range&&dx*g.s+dz*g.c>-.46){best=g;range=d}
  }
  return best
 }
 function overlaps(g,x,z,pad,angle){
  const dx=x-g.hinge.position.x,dz=z-g.hinge.position.z
  const s=Math.sin(g.house.angle-angle),c=Math.cos(g.house.angle-angle)
  const u=dx*c-dz*s,v=dx*s+dz*c
  return Math.hypot(v,u-Math.max(0,Math.min(g.span,u)))<.23+pad
 }
 function blocks(x,z,pad=0){
  return gates.some(g=>Math.abs(x-g.x)<3.5+pad&&Math.abs(z-g.z)<3.5+pad&&overlaps(g,x,z,pad,g.angle))
 }
 function gateAt(x,z,radius=0){
  // The old navigation footprint has a .23 m margin. Capsule tests add
  // their own radius to the .06 m physical half-width of the gate.
  for(const g of gates)if(Math.abs(x-g.x)<3.5+radius&&Math.abs(z-g.z)<3.5+radius&&overlaps(g,x,z,radius-.17,g.angle))return g
  return null
 }
 function prompt(p){
  const gate=nearest(p)
  return gate?(gate.open?'E 关院门':'E 开院门'):''
 }
 function interact(p){
  const gate=nearest(p)
  if(!gate)return false
  gate.open=!gate.open;revision++
  return true
 }
 let time=0,swayX=0,swayZ=0,rateX=0,rateZ=0
 function update(dt,nature,p){
  const {windX,windZ}=nature.air
  time+=dt
  for(const g of gates){
   g.hinge.visible=g.house.fade>.72&&Math.hypot(g.x-p.x,g.z-p.z)<90
   if(!g.open&&!g.angle&&!g.speed)continue
   // A latched gate stays shut. The open position yields slightly to gusts.
   const wind=windX*g.s+windZ*g.c
   const target=g.open?1.48+Math.tanh(wind*.14)*.095:0
   g.speed+=((target-g.angle)*42-g.speed*10)*dt
   let next=Math.max(0,Math.min(1.59,g.angle+g.speed*dt))
   if(overlaps(g,p.x,p.z,0,next)){g.speed=0;continue}
   if(!g.open&&next<.002){next=0;g.speed=0}
   if((g.angle>.8)!==(next>.8))revision++
   g.angle=next;g.hinge.rotation.y=g.house.angle-next
  }
  // Damped pendulum with a small turbulent component shared by the garland.
  const gust=1+.14*Math.sin(time*3.17)+.09*Math.cos(time*4.83)
  rateX+=(Math.tanh(windX*.11)*gust-swayX-rateX*.17)*dt*32
  rateZ+=(Math.tanh(windZ*.11)*gust-swayZ-rateZ*.17)*dt*32
  swayX+=rateX*dt;swayZ+=rateZ*dt
  for(const {o,origin} of signs){
   o.material.rotation=swayX*.08
   o.position.set(origin.x+swayX*.04,origin.y+swayX*swayX*.01,origin.z+swayZ*.08)
  }
  for(const {bulb,halo,origin} of bulbs){
   const a=swayX*.47,b=swayZ*.47
   bulb.rotation.set(-b,0,a)
   bulb.position.set(origin.x+.08*Math.sin(a),origin.y+.08*(1-Math.cos(a)*Math.cos(b)),origin.z+.08*Math.sin(b))
   halo.position.copy(bulb.position)
  }
 }
 return {get revision(){return revision},update,interact,prompt,blocks,gateAt}
}
