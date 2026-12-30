// Trees and boulders keep the same wall object used by both collision indices.
const destruction63={
 targets:[],broken:{tree:0,rock:0,ice:0},slides:[],particles:[],iceZ:null,cool:0,
 stamp:new T.Object3D(),color:new T.Color(),hidden:new T.Matrix4().makeScale(0,0,0)
}
function initDestruction63(){
 const d=destruction63,trees=new Map(grove.map(t=>[t.x,t]))
 const register=(wall,mesh,index,item)=>{
  const {x,z,kind}=wall
  d.targets.push({x,z,kind,wall,mesh,index,item,hp:kind==='rock'?4:2})
 }
 // Reserve a clear approach through the middle and keep the ski runs open.
 const stones=new T.IcosahedronGeometry(1,1),pos=stones.attributes.position,colors=[]
 for(let i=0;i<pos.count;i++){
  const c=d.color.setHex(pos.getY(i)>.38?0xecf5ff:pos.getY(i)>.08?0x58758e:0x394e64)
  colors.push(c.r,c.g,c.b)
 }
 stones.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const stoneMat=new T.MeshLambertMaterial({vertexColors:true})
 for(const [i,[cx,cz]] of hunting60.entries()){
  const x0=i===1?riverX(cz)-14:cx
  const batch={tree:winterMesh(i===0?'birch01':'pine01',1,2),rock:new T.InstancedMesh(stones,stoneMat,2)}
  for(const mesh of Object.values(batch)){mesh.count=0;mesh.castShadow=mesh.receiveShadow=true}
  for(const [dx,dz,kind] of [[-6,-4,'rock'],[7,-6,'tree'],[-9,4,'tree'],[8,3,'rock']]){
   const x=x0+(i===1?-Math.abs(dx):dx),z=cz+dz*(i===2?3:i===3?5:1)
   const tree=kind==='tree',w=tree?.32:1.07,y=height(x,z)
   if(riverAt(x,z)<9||!clearSite(x,z,w+.6)||walls.some(o=>Math.hypot(o.x-x,o.z-z)<Math.hypot(o.w,o.d)+w+.75))continue
   const wall={x,z,w,d:w,kind,angle:0,top:y+(tree?6:1.58)},mesh=batch[kind]
   walls.push(wall)
   const obj=d.stamp
   obj.position.set(x,y+(tree?-.1:.48),z)
   obj.rotation.set(0,dx,0)
   if(tree)obj.scale.setScalar(.84)
   else obj.scale.set(1.15,1.15,1.09)
   obj.updateMatrix()
   mesh.setMatrixAt(mesh.count,obj.matrix)
   register(wall,mesh,mesh.count++)
  }
  for(const mesh of Object.values(batch))if(mesh.count)scene.add(mesh)
 }
 for(const w of walls){
  const t=trees.get(w.x)
  if(w.kind==='tree'&&t&&t.z===w.z)register(w,t.tree,t.j,t.item)
 }
 d.debris=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshLambertMaterial(),isTouch?64:144)
 d.debris.count=0;d.debris.visible=false;d.debris.frustumCulled=false
 d.debris.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(d.debris)
}
function syncReach63(){
 const d=destruction63
 if(!battle?.open||battle.zone!==1){
  d.iceZ=null;d.fight=null
 }else if(d.fight!==battle){
  d.fight=battle
  d.iceZ=battle.b.z
  naturalIce.freezeReach(d.iceZ)
  routeCache=null
 }
}
function scatter63(x,y,z,color,n,size,vy){
 const d=destruction63,floor=height(x,z)
 for(let i=0;i<n&&d.particles.length<d.debris.instanceMatrix.count;i++){
  const a=i*2.4+y,s=1+i%5
  d.particles.push({x,y,z,vx:s*Math.cos(a),vz:s*Math.sin(a),vy:vy+i%3,
   floor,color,size:size*(.55+.12*s),life:1.5})
 }
}
function impactTerrain63(x,z,r,kind){
 const d=destruction63
 const power={sword:1,heavy:3,fire:2,ice:1,thunder:3,meteor:6,quake:6,charge:4,dive:5}[kind]
 if(!power||!(r>0))return
 const giant=power>=5
 if(battle&&!battle.open)return
 for(const t of d.targets){
  if(t.wall.broken||Math.abs(t.x-x)>r+5)continue
  const distance=Math.hypot(t.x-x,t.z-z),tree=t.kind==='tree'
  if(distance>r+t.wall.w){
   if(giant&&tree&&distance<r+5&&nature.time>=(t.shedAfter??0)&&nature.air.branches>.003){
    scatter63(t.x,height(t.x,t.z)+3.6,t.z,0xecf6ff,8,.14,.25)
    nature.deposit(t.x,t.z,nature.air.branches*.6,1.25)
    t.shedAfter=nature.time+12
   }
   continue
  }
  const y=height(t.x,t.z)
  t.hp=Math.max(0,t.hp-power)
  scatter63(t.x,y+.9,t.z,tree?0xb08052:0x597187,t.hp?3:10,t.hp?.09:.24,3)
  if(t.hp)continue
  t.wall.broken=true
  if(t.item)t.item.broken=true
  t.mesh.setMatrixAt(t.index,d.hidden);t.mesh.instanceMatrix.needsUpdate=true
  d.broken[t.kind]++;routeCache=null
  scatter63(t.x,y+(tree?3.2:1.5),t.z,0xedf7ff,12,.18,1)
  nature.deposit(t.x,t.z,tree?.09:.04,1.5)
 }
 if(power>=2){
  const radius=Math.min(4.8,Math.max(2.5,r*.48))
  let u=x
  if(battle?.zone===1&&kind==='quake'){
   syncReach63()
   // A shock from the bank crosses the ice towards the middle of the river.
   if(riverAt(x,z)<25)u=riverX(z)
  }else if(riverAt(x,z)<r+6){
   u=riverX(z)+Math.max(-6,Math.min(6,x-riverX(z)))
  }
  if(naturalIce.fracture(u,z,radius)){
   d.broken.ice++;routeCache=null
   scatter63(u,.4,z,0x83d9fb,18,.26,4)
  }
 }
 if(!giant||d.cool>0||d.slides.length>=2)return
 d.cool=.65
 const dx=height(x-1,z)-height(x+1,z),dz=height(x,z-1)-height(x,z+1),l=Math.hypot(dx,dz)
 const a=Math.atan2(x-p.x,z-p.z)
 d.slides.push({x,z,dx:l>.02?dx/l:Math.sin(a),dz:l>.02?dz/l:Math.cos(a),age:0,next:0})
 scatter63(x,height(x,z)+2.8,z,0xf4faff,22,.19,1)
}
function tickDestruction63(dt){
 const d=destruction63
 syncReach63()
 d.cool=Math.max(0,d.cool-dt)
 for(let i=d.slides.length-1;i>=0;i--){
  const s=d.slides[i]
  s.age+=dt
  const step=dt*(2+4*s.age)
  s.x+=s.dx*step;s.z+=s.dz*step
  if(s.age>=s.next){
   s.next=s.age+.11
   scatter63(s.x,height(s.x,s.z)+.48,s.z,0xe0f2ff,6,.47,1)
   nature.deposit(s.x,s.z,.045,1.6)
  }
  if(s.age>=1.55)d.slides.splice(i,1)
 }
 if(!d.particles.length&&!d.debris.visible)return
 const mesh=d.debris,obj=d.stamp
 for(let i=d.particles.length-1;i>=0;i--){
  const f=d.particles[i]
  f.life-=dt;f.vy-=12*dt;f.x+=f.vx*dt;f.z+=f.vz*dt;f.y+=f.vy*dt
  if(f.life<=0||f.y<f.floor){d.particles.splice(i,1);continue}
 }
 mesh.count=d.particles.length;mesh.visible=mesh.count>0
 for(let i=0;i<mesh.count;i++){
  const f=d.particles[i]
  obj.position.set(f.x,f.y,f.z)
  obj.rotation.set(f.vy,f.life*3,f.vz)
  obj.scale.setScalar(f.size*Math.min(1,f.life*3));obj.updateMatrix()
  mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,d.color.setHex(f.color))
 }
 if(mesh.count)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
}
