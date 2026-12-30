// River-aligned thermal grid. Water moves in +Z; the banks retain less
// advected heat. Time is in simulated hours, ice thickness in metres.
const start=-1510,end=192,step=2,half=7.5,cols=16,rows=1+(end-start)/step
const size=rows*cols,minimum=.042
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const lerp=(a,b,t)=>a+(b-a)*t
export function createNaturalIce(T,scene,riverX,nearBridge,WATER_Y){
 const ice=new Float32Array(size),flow=new Float32Array(size),stress=new Map()
 const center=new Float64Array(rows)
 let revision=0,rise=0,previousHours=0,dirty=true,lastRow=-1,refresh=0
 for(let j=0;j<rows;j++){
  let z=start+j*step
  center[j]=riverX(z)
  for(let i=0;i<cols;i++){
   const u=(i-half)/half,eddy=.86+.09*Math.sin(z*.051)+.05*Math.cos(z*.23+i)
   flow[j*cols+i]=Math.max(0,(1-u*u)*eddy)
  }
 }
 function thickness(x,z){
  if(z<start||z>=end)return 0
  const u=x-riverX(z)+half
  if(u<0||u>=cols-1)return 0
  const v=(z-start)/step,i=Math.floor(u),j=Math.floor(v),a=j*cols+i
  return lerp(lerp(ice[a],ice[a+1],u-i),lerp(ice[a+cols],ice[a+cols+1],u-i),v-j)
 }
 const solid=(x,z)=>thickness(x,z)>=minimum&&!nearBridge(x,z)
 const top=h=>WATER_Y+rise+.055+h*.09
 const surfaceY=(x,z)=>top(thickness(x,z))
 function heat(x,z,radius,metres){
  if(!(radius>0&&metres>0))return
  revision++
  for(let j=Math.max(0,Math.ceil((z-radius-start)/step));j<rows&&start+j*step<=z+radius;j++){
   for(let i=0;i<cols;i++){
    const d=Math.hypot(center[j]+i-half-x,start+j*step-z)
    if(d>=radius)continue
    const k=j*cols+i
    ice[k]=Math.max(0,ice[k]-metres*(1-d*d/(radius*radius)))
    if(ice[k]<.008)stress.delete(k)
   }
  }
  dirty=true
 }
 // The ice beast seals just its reach. Subsequent weather and impacts
 // operate on these same cells, including after a save and restore.
 function freezeReach(z){
  for(let j=Math.max(0,Math.ceil((z-12-start)/step));j<rows&&start+j*step<=z+12;j++){
   for(let k=j*cols;k<(j+1)*cols;k++)ice[k]=Math.max(.14,ice[k])
  }
  revision++;dirty=true;refresh=0
 }
 function advance(world,p){
  const clock=world.elapsedHours
  if(!Number.isFinite(clock))return
  if(clock<previousHours)previousHours=clock
  const hours=clock-previousHours
  if(hours<.04)return
  previousHours=clock
  const air=world.air,wind=Math.hypot(air.windX,air.windZ)
  const runoff=clamp((world.runoff||0)*80,0,1)
  let changed=false
  for(let j=0;j<rows;j++){
   const z=start+j*step,near=Math.abs(z-p.z)<45&&Math.abs(center[j]-p.x)<56
   const background=near?null:world.sample(center[j],z)
   for(let i=0;i<cols;i++){
    const k=j*cols+i,h=ice[k],current=flow[k]
    const local=near?world.sample(center[j]+i-half,z):background
    const temp=lerp(air.temp,local.temp,.45)
    // Stefan-style growth: heat conduction falls as the ice thickens.
    // A fast channel stays open until sustained severe cold.
    const cold=-temp-(14+runoff*4)*current*current-.4
    if(cold>0){
     const growth=.000039*cold*hours*(1+.025*Math.min(12,wind))/(1+air.snow*.35)
     ice[k]=Math.min(.48,Math.sqrt((h+.012)**2+growth)-.012)
    }else if(h>0){
     ice[k]=Math.max(0,h+hours*cold*.0019)
    }
    if((h>=minimum)!==(ice[k]>=minimum)||(h>.125)!==(ice[k]>.125))changed=true
   }
  }
  if(changed)revision++
  for(const [k,s] of stress){
   s.damage-=hours*.22
   if(s.damage<=0||ice[k]<.008)stress.delete(k)
  }
  dirty=true
 }
 // Stream the visible reach into fixed buffers instead of adding a mesh per cell.
 const visibleRows=137,vertices=visibleRows*cols
 const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(vertices*3),3)
 const tint=new T.BufferAttribute(new Float32Array(vertices*4),4),normals=new T.BufferAttribute(new Float32Array(vertices*3),3)
 const faces=[]
 for(let j=0;j<visibleRows;j++)for(let i=0;i<cols;i++){
  const k=j*cols+i
  normals.setXYZ(k,0,1,0)
  if(j<visibleRows-1&&i<cols-1)faces.push(k,k+cols,k+1,k+1,k+cols,k+cols+1)
 }
 geo.setIndex(faces);geo.setAttribute('position',pos);geo.setAttribute('normal',normals);geo.setAttribute('color',tint)
 const sheet=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:.38,alphaTest:.035}))
 sheet.frustumCulled=false;sheet.receiveShadow=true;sheet.renderOrder=1
 const lines=new T.BufferGeometry(),segments=new T.BufferAttribute(new Float32Array(64*12*6),3)
 lines.setAttribute('position',segments)
 const cracks=new T.LineSegments(lines,new T.LineBasicMaterial({color:0xe5ffff,transparent:true,opacity:.88,depthWrite:false}))
 cracks.renderOrder=2;cracks.frustumCulled=false
 const root=new T.Group();root.name='River ice and drift';root.add(sheet,cracks);scene.add(root)
 function redraw(row){
  let any=false,count=0
  for(let j=0;j<visibleRows;j++)for(let i=0;i<cols;i++){
   const k=j*cols+i,a=(j+row)*cols+i,z=start+(row+j)*step,x=center[row+j]+i-half
   const h=ice[a],f=clamp(h/.15,0,1),grain=.035*Math.cos(a*134.51)
   const opacity=clamp((h-.003)*18,0,.55)+.39*f
   if(opacity>.035)any=true
   pos.setXYZ(k,x,top(h),z)
   tint.setXYZW(k,.22+.47*f+grain,.55+.27*f+grain,.71+.24*f,opacity)
  }
  for(const [a,s] of stress){
   if(s.damage<.1||count+24>segments.count||s.z<start+row*step||s.z>start+(row+visibleRows-1)*step)continue
   const y=surfaceY(s.x,s.z)+.012
   for(let i=0;i<6;i++){
    const angle=i*1.047+a*.31,length=(.46+.21*Math.sin(a+i*4))*(.65+s.damage)
    const dx=length*Math.cos(angle),dz=length*Math.sin(angle),x=s.x+dx*.5+dz*.13,z=s.z+dz*.5-dx*.13
    segments.setXYZ(count++,s.x,y,s.z);segments.setXYZ(count++,x,y,z)
    segments.setXYZ(count++,x,y,z);segments.setXYZ(count++,s.x+dx,y,s.z+dz)
   }
  }
  lines.setDrawRange(0,count);segments.needsUpdate=true;cracks.visible=count>0
  pos.needsUpdate=tint.needsUpdate=true;sheet.visible=any
  lastRow=row;dirty=false;refresh=.18
 }
 const chips=new T.InstancedMesh(new T.CylinderGeometry(.44,.36,.12,5),new T.MeshStandardMaterial({color:0xafd9e8,roughness:.32}),48)
 const wood=new T.InstancedMesh(new T.CylinderGeometry(.037,.065,.94,6),new T.MeshLambertMaterial({color:0x765138}),12)
 const dummy=new T.Object3D(),pieces=[]
 chips.frustumCulled=wood.frustumCulled=false
 chips.count=wood.count=0;root.add(chips,wood);root.visible=false
 function load(dt,p){
  const h=thickness(p.x,p.z)
  if(h<minimum||h>.125||p.air||nearBridge(p.x,p.z))return
  const i=Math.round(p.x-riverX(p.z)+half),j=Math.round((p.z-start)/step),a=j*cols+i
  const speed=Math.hypot(p.vx||0,p.vz||0)
  const overload=(.074/h)**2*(1+.14*speed)-1
  if(overload<=0)return
  const s=stress.get(a)||{damage:0,x:p.x,z:p.z}
  s.damage+=dt*overload*.95
  stress.set(a,s);dirty=true
  if(s.damage<1)return
  fracture(p.x,p.z,2.25)
 }
 function fracture(x,z,radius){
  if(!solid(x,z))return false
  heat(x,z,Math.max(2.25,radius),.85)
  for(let n=0;n<8;n++){
   const angle=n*2.4
   pieces.push({x:x+.52*Math.sin(angle),z:z+.52*Math.cos(angle),angle,r:.52+.27*Math.cos(n*5),life:18+n})
  }
  if(pieces.length>48)pieces.splice(0,pieces.length-48)
  refresh=0
  return true
 }
 function drift(dt,world,p){
  const {windX,windZ,temp}=world.air,t=world.time
  const speed=.42+.24*clamp((world.runoff||0)*80,0,1)
  for(let i=pieces.length-1;i>=0;i--){
   const b=pieces[i],u=b.x-riverX(b.z)
   b.z+=dt*(speed+.01*windZ);b.x=riverX(b.z)+u*(1-dt*.15)+windX*.012*dt
   b.angle+=dt*.43;b.life-=dt*(1+.18*Math.max(0,temp))
   if(b.life<=0||Math.abs(b.z-p.z)>144||thickness(b.x,b.z)>.032)pieces.splice(i,1)
  }
  chips.count=pieces.length
  for(const [i,b] of pieces.entries()){
   dummy.position.set(b.x,WATER_Y+rise+.026+.017*Math.sin(t*3+i),b.z)
   dummy.rotation.set(.11*Math.sin(i+t),b.angle,0)
   dummy.scale.setScalar(b.r*Math.min(1,b.life/3));dummy.updateMatrix();chips.setMatrixAt(i,dummy.matrix)
  }
  chips.instanceMatrix.needsUpdate=true
  wood.count=0
  // Evaluate debris in stream coordinates so crossing a tile never resets it.
  const travel=t*.42,base=Math.floor((p.z-travel)/17)
  for(let i=base-6;i<base+6;i++){
   const z=17*i+travel+2*Math.sin(i*31),x=riverX(z)+4.1*Math.sin(i*114+t*.074)+windX*.04
   if(z<start||z>end||thickness(x,z)>.009)continue
   dummy.position.set(x,WATER_Y+rise+.019+.021*Math.sin(t*2+i),z)
   dummy.rotation.set(.08*Math.sin(t+i),i*13+.31*Math.sin(t*.8+i),Math.PI/2)
   dummy.scale.setScalar(.75+.25*Math.sin(i*4));dummy.updateMatrix();wood.setMatrixAt(wood.count++,dummy.matrix)
  }
  wood.instanceMatrix.needsUpdate=true
 }
 function update(dt,world,p){
  rise=world.rise||0
  advance(world,p)
  root.visible=Math.abs(p.x-riverX(p.z))<175&&p.z>start-80&&p.z<end+80
  if(!root.visible){pieces.length=0;return}
  if(dt>0)load(dt,p)
  drift(dt,world,p)
  const row=clamp(Math.floor((p.z-start)/step)-68,0,rows-visibleRows)
  refresh-=dt
  if(Math.abs(row-lastRow)>10||lastRow<0||(dirty&&refresh<=0))redraw(row)
 }
 // Two hexadecimal digits per sample at 2 mm resolution.
 function save(){
  let grid=''
  for(const h of ice)grid+=Math.round(h*500).toString(16).padStart(2,'0')
  return {grid,hours:previousHours}
 }
 function restore(data){
  if(typeof data?.grid!=='string'||data.grid.length!==size*2||!/^[a-f0-9]+$/.test(data.grid)||!Number.isFinite(data.hours)||data.hours<0)return false
  for(let i=0;i<size;i++)ice[i]=Math.min(.48,parseInt(data.grid.slice(i*2,i*2+2),16)/500)
  previousHours=data.hours;stress.clear();pieces.length=0;dirty=true;refresh=0
  return true
 }
 return {get revision(){return revision},update,solid,save,restore,thickness,surfaceY,heat,freezeReach,fracture}
}
