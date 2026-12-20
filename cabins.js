import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import cabinURL from './assets/cabin.glb'
import forestURL from './assets/forest.glb'
import swordURL from './assets/sword.glb'
import armorURL from './assets/dragon-armor.glb'
import propsURL from './assets/village-props.glb'
import crystalURL from './assets/crystals.glb'
import boulderURL from './assets/boulders.glb'

export async function loadCabins(){
  const gltf=await new GLTFLoader().loadAsync(cabinURL)
  gltf.scene.updateMatrixWorld(true)
  const parts=[]
  gltf.scene.traverse(o=>{
    if(o.isMesh) parts.push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone()})
  })
  if(!parts.length)throw Error('Empty cabin model')
  return parts
}
export async function loadDragonArmor(){
  const gltf=await new GLTFLoader().loadAsync(armorURL)
  const carapace=gltf.scene.getObjectByName('Carapace'),crown=gltf.scene.getObjectByName('Crown')
  const wolf=gltf.scene.getObjectByName('WolfArmor'),golem=gltf.scene.getObjectByName('GolemArmor')
  const pauldron=gltf.scene.getObjectByName('HeroPauldron')
  if(!carapace||!crown||!wolf||!golem||!pauldron)throw Error('Incomplete armor')
  return {carapace,crown,wolf,golem,pauldron}
}
export async function loadBoulders(){
  const gltf=await new GLTFLoader().loadAsync(boulderURL)
  gltf.scene.updateMatrixWorld(true)
  return [0,1,2].map(i=>{
    const root=gltf.scene.getObjectByName('Boulder'+i),parts=[]
    if(!root)throw Error('Missing boulder '+i)
    root.traverse(o=>{
      if(o.isMesh)parts.push({geometry:o.geometry.clone().applyMatrix4(o.matrixWorld),material:o.material})
    })
    return parts
  })
}
export async function loadCrystal(){
  const gltf=await new GLTFLoader().loadAsync(crystalURL)
  gltf.scene.updateMatrixWorld(true)
  const parts=[]
  gltf.scene.traverse(o=>{
    if(o.isMesh)parts.push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone()})
  })
  if(!parts.length)throw Error('Empty crystal model')
  return parts
}
export async function loadProps(){
  const gltf=await new GLTFLoader().loadAsync(propsURL)
  gltf.scene.updateMatrixWorld(true)
  const collect=name=>{
    const root=gltf.scene.getObjectByName(name),parts=[]
    if(!root)throw Error('Missing village prop '+name)
    root.traverse(o=>{if(o.isMesh)parts.push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone()})})
    return parts
  }
  return {bridge:collect('Bridge'),lantern:collect('Lantern')}
}
export function placeProps(scene,props,bridges,lanterns,terrain){
  const dummy=new T.Object3D(),matrix=new T.Matrix4()
  function place(parts,instances){
    for(const {geometry,material,matrix:local} of parts){
      const mesh=new T.InstancedMesh(geometry,material,instances.length)
      instances.forEach(({x,y,z,yaw=0,sx=1,sz=1},i)=>{
        dummy.position.set(x,y,z)
        dummy.rotation.set(0,yaw,0)
        dummy.scale.set(sx,1,sz)
        dummy.updateMatrix()
        mesh.setMatrixAt(i,matrix.multiplyMatrices(dummy.matrix,local))
      })
      mesh.castShadow=mesh.receiveShadow=true
      mesh.computeBoundingSphere()
      scene.add(mesh)
    }
  }
  place(props.bridge,bridges.map(b=>({...b,sx:b.width/5.4,sz:b.length/21})))
  place(props.lantern,lanterns.map(([x,z])=>({x,z,y:terrain(x,z),yaw:x>0?Math.PI:0})))
}
export async function loadSword(){
  const gltf=await new GLTFLoader().loadAsync(swordURL)
  gltf.scene.traverse(o=>{if(o.isMesh)o.castShadow=true})
  return gltf.scene
}
export async function loadForest(){
  const gltf=await new GLTFLoader().loadAsync(forestURL)
  gltf.scene.updateMatrixWorld(true)
  const trees={}
  gltf.scene.traverse(o=>{
    if(o.isMesh){
      const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
      g.deleteAttribute('uv')
      trees[o.name.toLowerCase()]=g
    }
  })
  if(!trees.spruce||!trees.birch)throw Error('Incomplete forest model')
  return [trees.spruce,trees.birch]
}
export function placeCabins(scene,parts,houses,terrain){
  const dummy=new T.Object3D(),matrix=new T.Matrix4()
  for(const {geometry,material,matrix:local} of parts){
    const mesh=new T.InstancedMesh(geometry,material,houses.length)
    houses.forEach(({x,z,yaw,scale},i)=>{
      dummy.position.set(x,terrain(x,z),z)
      dummy.rotation.y=yaw
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i,matrix.multiplyMatrices(dummy.matrix,local))
      if(material.name.includes('cedar')){
        const tones=[[.48,.78,.83],[.88,.57,.32],[.68,.48,.39],[.75,.78,.58]]
        mesh.setColorAt(i,new T.Color().setRGB(...tones[(i*7+1)%tones.length]))
      }else if(material.name.includes('pine')){
        const shade=.83+.17*((i*37%17)/16)
        mesh.setColorAt(i,new T.Color().setRGB(shade,shade*.98,shade*.96))
      }
    })
    mesh.castShadow=!material.emissiveIntensity||!material.name.includes('windows')
    mesh.receiveShadow=true
    mesh.computeBoundingSphere()
    scene.add(mesh)
  }
}

