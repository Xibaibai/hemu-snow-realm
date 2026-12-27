import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {detailMaterial} from './atmosphere.js'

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
   if(['valley','stream'].includes(name))continue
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
export function tickWinter(x,z){
 for(const tile of tiles){
  const d=Math.hypot(x-tile.x,z-tile.z),level=d<35?0:d<83?1:2
  tile.mesh.visible=d<205
  if(level!==tile.level){setWinterLevel(tile.mesh,tile.name,level);tile.level=level}
 }
}
