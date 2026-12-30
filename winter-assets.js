import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {detailMaterial} from './atmosphere.js'

// Sample the authored snow lane without importing the demo valley's hills or river.
let laneRows
function readLane(position){
 const rows=new Map()
 for(let i=0;i<position.count;i++){
  const z=position.getZ(i),x=position.getX(i)
  if(Math.abs(z)>33||Math.abs(x)>8)continue
  if(!rows.has(z))rows.set(z,new Map())
  rows.get(z).set(x,position.getY(i))
 }
 laneRows=[...rows].sort(([a],[b])=>a-b).map(([z,row])=>[z,[...row].sort(([a],[b])=>a-b)])
}
function interpolate(rows,t,value){
 let i=1
 while(i<rows.length-1&&rows[i][0]<t)i++
 const [a,u]=rows[i-1],[b,v]=rows[i]
 return T.MathUtils.lerp(value(u),value(v),T.MathUtils.clamp((t-a)/(b-a),0,1))
}
export function laneHeight(x,z){
 return interpolate(laneRows,z,row=>interpolate(row,x,h=>h))
}
// Extract the shop's snow canopy, braces and fascia for the open market.
export function marketRoof(){
 const source=winterArt.get('shop')[0],g=source.index?source.toNonIndexed():source
 const pos=g.attributes.position,keep=[]
 for(let i=0;i<pos.count;i+=3){
  const corners=[i,i+1,i+2]
  const front=corners.every(j=>pos.getZ(j)>4.62&&pos.getY(j)>.39)||
   (corners.every(j=>pos.getZ(j)>3.54&&pos.getY(j)>3.2&&pos.getY(j)<3.71)&&
    corners.some(j=>pos.getZ(j)>5.6))
  if(front)keep.push(i,i+1,i+2)
 }
 const roof=g.clone()
 roof.setIndex(keep)
 roof.translate(0,0,-4.67)
 const mesh=new T.Mesh(roof,material)
 mesh.customDepthMaterial=weatherDepth
 mesh.scale.set(.56,.81,.72)
 mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
export const winterArt=new Map()
// Wind is in world space. The same deformation runs during the shadow pass.
const weather={
 canopyWind:{value:new T.Vector2()},canopyTime:{value:0},
 canopyLoad:{value:new T.Vector3(.13,.05,1)},
 canopyHit:{value:new T.Vector4(0,0,100,0)}
}
const weatherDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
function deform(shader,lit){
 Object.assign(shader.uniforms,weather)
 shader.vertexShader=`
 attribute vec3 snowMask;
 uniform vec2 canopyWind;
 uniform float canopyTime;
 uniform vec3 canopyLoad;
 uniform vec4 canopyHit;
 `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 if(snowMask.x>0.0){
   mat4 basis=modelMatrix;
   #ifdef USE_INSTANCING
    basis=modelMatrix*instanceMatrix;
   #endif
   vec2 root=basis[3].xz;
   float h=max(0.0,position.y);
   float phase=dot(root,vec2(.39,.19));
   float gust=.78+.18*sin(canopyTime*1.75+phase)+.1*sin(canopyTime*3.7+phase*2.4);
   float age=canopyHit.z;
   float impact=distance(root,canopyHit.xy)<.08?canopyHit.w:0.0;
   float shake=impact*exp(-age*3.2)*sin(age*17.0);
   float load=clamp(canopyLoad.y*7.69,0.0,1.0)*(1.-impact*.65*exp(-age*.35));
   vec2 drift=(canopyWind*gust*.00039+vec2(.003,-.0015)*shake)*h*h*snowMask.x;
   transformed.x+=dot(drift,basis[0].xz)/max(.001,dot(basis[0].xz,basis[0].xz));
   transformed.z+=dot(drift,basis[2].xz)/max(.001,dot(basis[2].xz,basis[2].xz));
   transformed.y-=load*min(.28,.056*dot(position.xz,position.xz))*smoothstep(.3,2.,h);
   ${lit?`vColor.rgb=mix(vColor.rgb,vec3(.86,.93,1.),snowMask.y*load);
       if(snowMask.z>0.)vColor.rgb*=mix(vec3(.29,.43,.44),vec3(1.),smoothstep(0.,.6,load));`:''}
 }else{
   transformed.y+=snowMask.y*(canopyLoad.x-.13)+snowMask.z*(1.-canopyLoad.z);
 }`)
}
weatherDepth.onBeforeCompile=s=>deform(s,false)
weatherDepth.customProgramCacheKey=()=> 'winter-weather-depth'
// Half-span at the eaves and eave height after the normalization in loadWinterAssets.
const roofSpecs={cabin:[3.52,3.58],inn:[3.36,4.48],shop:[4.13,3.75]}
const isTree=name=>name.startsWith('birch')||name.startsWith('pine')||name==='snag'
function buildMask(g,name){
 const {position:p,color:c,normal:n}=g.attributes
 const mask=new T.BufferAttribute(new Float32Array(p.count*3),3)
 g.setAttribute('snowMask',mask)
 if(isTree(name)){
  const flex=name==='snag'?.32:name.startsWith('pine')?.67:1
  for(let i=0;i<p.count;i++){
   const upper=T.MathUtils.smoothstep(n.getY(i),.12,.92)
   mask.setXYZ(i,flex,upper*T.MathUtils.smoothstep(p.getY(i),.8,2.3),c.getZ(i)>.85?1:0)
  }
 }else if(roofSpecs[name]){
  // The roof and the vertical snow skirt share positions but not normals.
  // Mark both copies of the rim so the snow shell stays closed as it grows.
  const cap=new Set(),key=i=>p.getX(i)+','+p.getY(i)+','+p.getZ(i)
  const indices=g.index.array
  for(let j=0;j<indices.length;j+=3){
   const a=indices[j],b=indices[j+1],d=indices[j+2]
   if(c.getZ(a)>.99&&Math.abs(n.getY(a))>.45&&Math.abs(n.getY(a))<.999){
    cap.add(key(a));cap.add(key(b));cap.add(key(d))
   }
   if(c.getZ(a)>.84&&c.getZ(a)<.89){
    const base=Math.max(p.getY(a),p.getY(b),p.getY(d))
    for(const i of [a,b,d])mask.setZ(i,base-p.getY(i))
   }
  }
  for(let i=0;i<p.count;i++)if(c.getZ(i)>.94){
   if(cap.has(key(i)))mask.setY(i,1)
   else if(name==='shop'&&p.getZ(i)>3&&Math.abs(p.getY(i)-3.105)<.001)mask.setY(i,.48)
  }
 }
}
const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
detailMaterial(material)
const detail=material.onBeforeCompile
material.onBeforeCompile=s=>{
 detail(s)
 deform(s,true)
 s.vertexShader='attribute float winterGlow; varying float litWindow;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlitWindow=winterGlow;')
 s.fragmentShader='varying float litWindow;\n'+s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,diffuseColor.rgb*1.05,litWindow*.62);\n#include <opaque_fragment>')
}
material.customProgramCacheKey=()=> 'winter-assets-2'
export async function loadWinterAssets(buffers){
 const loader=new GLTFLoader()
 await Promise.all(buffers.map(async (bytes,level)=>{
  const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
  gltf.scene.updateMatrixWorld(true)
  for(const node of gltf.scene.children){
   const name=node.name.replace(/_L\d$/,'')
   if(name==='valley'&&level===0)node.traverse(o=>{if(o.isMesh)readLane(o.geometry.clone().applyMatrix4(o.matrixWorld).attributes.position)})
   if(name==='valley'||name==='stream')continue
   const parts=[]
   node.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
    for(const key of Object.keys(g.attributes))if(!['position','normal','color'].includes(key))g.deleteAttribute(key)
    const glow=new Float32Array(g.attributes.position.count)
    if(o.material.name==='Light')glow.fill(1)
    g.setAttribute('winterGlow',new T.BufferAttribute(glow,1))
    parts.push(g)
   })
   const geo=mergeGeometries(parts,false)
   if(!geo)throw Error('无法合并美术模型 '+name)
   buildMask(geo,name)
   // Match the existing building footprint and height conventions.
   const dims={cabin:[6.2,8,5.2],inn:[9,8,9.1],shop:[10,6,5.8]}[name]
   if(dims){
    const [w,d,h]=dims
    geo.scale(6/w,6.9/h,7/d)
   }
   geo.computeBoundingSphere()
   if(isTree(name)||dims)geo.boundingSphere.radius+=.8
   if(!winterArt.has(name))winterArt.set(name,[])
   winterArt.get(name)[level]=geo
  }
 }))
}
export function winterMesh(name,level,count){
 const mesh=new T.InstancedMesh(winterArt.get(name)[level],material,count)
 if(isTree(name)||roofSpecs[name])mesh.customDepthMaterial=weatherDepth
 if(roofSpecs[name])roofs.push({name,mesh})
 mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
export function winterObject(name,level=0){
 const mesh=new T.Mesh(winterArt.get(name)[level],material)
 if(roofSpecs[name]){mesh.customDepthMaterial=weatherDepth;roofs.push({name,mesh})}
 mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
export function setWinterLevel(mesh,name,level){
 const g=winterArt.get(name)[level]
 if(mesh.geometry!==g){mesh.geometry=g;mesh.boundingSphere=null}
}
const batches=new Map(),tiles=[],roofs=[],treeCells=new Map()
export function scatterWinter(name,x,y,z,angle,sx=1,sy=sx,sz=sx){
 const key=name+':'+Math.floor(x/36)+':'+Math.floor(z/36)
 if(!batches.has(key))batches.set(key,{name,items:[],x:(Math.floor(x/36)+.5)*36,z:(Math.floor(z/36)+.5)*36})
 const m=new T.Object3D()
 m.position.set(x,y,z);m.rotation.y=angle;m.scale.set(sx,sy,sz);m.updateMatrix()
 batches.get(key).items.push({matrix:m.matrix.clone(),x,z})
}
export function finishWinter(scene,grove,color){
 initFlurries(scene)
 for(const tile of batches.values()){
  const o=winterMesh(tile.name,1,tile.items.length)
  tile.items.forEach((it,j)=>{
   o.setMatrixAt(j,it.matrix)
   if(tile.name.startsWith('birch')||tile.name.startsWith('pine')){
    o.setColorAt(j,color);grove.push({x:it.x,z:it.z,tree:o,j,item:it})
    const key=Math.floor(it.x/8)+Math.floor(it.z/8)*1024
    if(!treeCells.has(key))treeCells.set(key,[])
    treeCells.get(key).push(it)
   }
  })
  o.computeBoundingSphere();scene.add(o);tiles.push({...tile,mesh:o,level:1})
 }
 batches.clear()
}
export function tickWinter(x,z,low=false){
 for(const tile of tiles){
  const d=Math.hypot(x-tile.x,z-tile.z),level=d<(low?23:35)?0:d<(low?58:83)?1:2
  tile.mesh.visible=d<(low?138:205)
  tile.mesh.castShadow=d<(low?46:85)
  if(level!==tile.level){setWinterLevel(tile.mesh,tile.name,level);tile.level=level}
 }
}

// Local shedding only needs one draw call. Integration uses metres and real seconds,
// independent of the weather clock and any time skips in the village.
let flakes,active=0,lastRoof,icicle=.72
const fragments=Array.from({length:192},()=>({})),flake=new T.Object3D()
function initFlurries(scene){
 flakes=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({color:0xeff8ff}),fragments.length)
 flakes.instanceMatrix.setUsage(T.DynamicDrawUsage)
 flakes.frustumCulled=false;flakes.visible=false
 scene.add(flakes)
}
function burst(px,py,pz,ground,vx,vz,n){
 for(let i=0;i<n&&active<fragments.length;i++){
  const a=i*2.39996,r=.13+.41*(i%7)/6
  Object.assign(fragments[active++],{x:px+r*Math.cos(a),z:pz+r*Math.sin(a),y:py+.12*Math.sin(a*3),
   vx:vx+Math.cos(a)*.81,vy:.39*Math.sin(3*a),vz:vz+Math.sin(a)*.81,ground,size:.025+.08*(i%5)/4})
 }
}
function fall(dt,air){
 if(!flakes||!active)return
 for(let i=0;i<active;i++){
  const f=fragments[i]
  f.vx+=(air.windX-f.vx)*dt*.29;f.vz+=(air.windZ-f.vz)*dt*.29
  f.x+=f.vx*dt;f.z+=f.vz*dt;f.y+=f.vy*dt-4.905*dt*dt;f.vy-=9.81*dt
  if(f.y<f.ground){
   fragments[i]=fragments[--active];fragments[active]=f;i--;continue
  }
  flake.position.set(f.x,f.y,f.z);flake.rotation.set(f.vy*.32,f.vx,f.vz)
  flake.scale.set(f.size*1.25,f.size,f.size);flake.updateMatrix();flakes.setMatrixAt(i,flake.matrix)
 }
 flakes.visible=active>0;flakes.count=active;flakes.instanceMatrix.needsUpdate=true
}
function shedRoofs(world,x,z,lost){
 const matrix=new T.Matrix4(),edge=new T.Vector3()
 for(const {mesh,name} of roofs){
  if(!mesh.visible)continue
  mesh.updateWorldMatrix(true,false)
  for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
   if(mesh.isInstancedMesh){mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld)}
   else matrix.copy(mesh.matrixWorld)
   const [cx,cy,cz]=matrix.elements.slice(12,15)
   if((cx-x)**2+(cz-z)**2>32*32||matrix.elements[5]===0)continue
   const [span,h]=roofSpecs[name]
   for(const s of [-1,1]){
    if(name==='shop')edge.set(0,h,s*span)
    else edge.set(s*span,h,0)
    edge.applyMatrix4(matrix)
    const d=Math.hypot(edge.x-cx,edge.z-cz)||1
    const vx=(edge.x-cx)/d,vz=(edge.z-cz)/d
    burst(edge.x,edge.y,edge.z,cy,vx,vz,9)
    world.deposit(edge.x+vx,edge.z+vz,lost*.65,1.45)
   }
  }
 }
}
function bumpTree(world,x,z,speed){
 const hit=weather.canopyHit.value
 if(speed<1.25||hit.z<.7)return
 for(let i=Math.floor((x-.9)/8);i<=Math.floor((x+.9)/8);i++)
 for(let j=Math.floor((z-.9)/8);j<=Math.floor((z+.9)/8);j++){
  const trees=treeCells.get(i+j*1024)
  if(!trees)continue
  for(const t of trees){
   if(t.broken||(t.x-x)**2+(t.z-z)**2>.85**2||world.time<(t.nextHit??0))continue
   t.nextHit=world.time+4
   hit.set(t.x,t.z,0,Math.min(1,speed/6))
   // A depleted crown cannot shed the same load again. Only fresh snow replenishes it.
   const available=Math.min(world.air.branches,t.reserve===undefined?world.air.branches:t.reserve+snowGain-t.lastGain)
   if(available>.006){
    const ground=t.matrix.elements[13]
    burst(t.x,ground+3.2*t.matrix.elements[5],t.z,ground,0,0,22)
    world.deposit(t.x,t.z,available*.16,1.1)
    t.reserve=available*.36;t.lastGain=snowGain
   }
   return
  }
 }
}
let snowGain=0,previousBranches
export function updateWinterWeather(dt,world,x,z,speed){
 const air=world.air
 snowGain+=Math.max(0,air.branches-(previousBranches??air.branches))
 previousBranches=air.branches
 weather.canopyTime.value+=dt
 weather.canopyWind.value.set(air.windX,air.windZ).clampLength(0,12)
 weather.canopyHit.value.z+=dt
 // Existing icicles extend only when meltwater can refreeze beneath cold eaves.
 const rate=air.temp>0?-.008*air.temp:air.temp> -5&&air.roof>.025?.005:0
 icicle=T.MathUtils.clamp(icicle+rate*dt,0,1.4)
 weather.canopyLoad.value.set(air.roof,air.branches,icicle)
 if(lastRoof-air.roof>.018)shedRoofs(world,x,z,lastRoof-air.roof)
 lastRoof=air.roof
 bumpTree(world,x,z,speed)
 fall(dt,air)
}
