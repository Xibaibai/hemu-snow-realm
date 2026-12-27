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
 mesh.scale.set(.56,.81,.72)
 mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
export const winterArt=new Map()
const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
detailMaterial(material)
const detail=material.onBeforeCompile
material.onBeforeCompile=s=>{
 detail(s)
 s.vertexShader='attribute float winterGlow; varying float litWindow;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlitWindow=winterGlow;')
 s.fragmentShader='varying float litWindow;\n'+s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,diffuseColor.rgb*1.05,litWindow*.62);\n#include <opaque_fragment>')
}
material.customProgramCacheKey=()=> 'winter-assets-1'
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
   // Match the existing building footprint and height conventions.
   const dims={cabin:[6.2,8,5.2],inn:[9,8,9.1],shop:[10,6,5.8]}[name]
   if(dims){
    const [w,d,h]=dims
    geo.scale(6/w,6.9/h,7/d)
   }
   geo.computeBoundingSphere()
   if(!winterArt.has(name))winterArt.set(name,[])
   winterArt.get(name)[level]=geo
  }
 }))
}
export function winterMesh(name,level,count){
 const mesh=new T.InstancedMesh(winterArt.get(name)[level],material,count)
 mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
export function winterObject(name,level=0){
 const mesh=new T.Mesh(winterArt.get(name)[level],material)
 mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
export function setWinterLevel(mesh,name,level){
 const g=winterArt.get(name)[level]
 if(mesh.geometry!==g){mesh.geometry=g;mesh.boundingSphere=null}
}
const batches=new Map(),tiles=[]
export function scatterWinter(name,x,y,z,angle,sx=1,sy=sx,sz=sx){
 const key=name+':'+Math.floor(x/36)+':'+Math.floor(z/36)
 if(!batches.has(key))batches.set(key,{name,items:[],x:(Math.floor(x/36)+.5)*36,z:(Math.floor(z/36)+.5)*36})
 const m=new T.Object3D()
 m.position.set(x,y,z);m.rotation.y=angle;m.scale.set(sx,sy,sz);m.updateMatrix()
 batches.get(key).items.push({matrix:m.matrix.clone(),x,z})
}
export function finishWinter(scene,grove,color){
 for(const tile of batches.values()){
  const o=winterMesh(tile.name,1,tile.items.length)
  tile.items.forEach((it,j)=>{
   o.setMatrixAt(j,it.matrix)
   if(tile.name.startsWith('birch')||tile.name.startsWith('pine')){
    o.setColorAt(j,color);grove.push({x:it.x,z:it.z,tree:o,j})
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
