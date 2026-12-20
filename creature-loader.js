import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import creatureURL from './assets/creatures.glb'

export async function loadCreatures(){
  try{
    const gltf=await new GLTFLoader().loadAsync(creatureURL)
    return assemble(gltf)
  }catch(error){
    console.warn('Creature model unavailable',error)
    return null
  }
}

function assemble({scene,animations}){
  const creatures={}
  for(const name of ['Wolf','Golem','Dragon']){
    const model=scene.getObjectByName(name),skin=scene.getObjectByName(name+'_skin'),clips={}
    if(!model||!skin?.getObjectByProperty('isSkinnedMesh',true))throw Error('Missing rig for '+name)
    // The source file presents the three characters side by side.
    model.position.set(0,0,0)
    model.add(skin)
    for(const action of ['idle','run','attack','hurt','dead']){
      const clip=animations.find(c=>c.name===name+'_'+action)
      if(!clip?.tracks.length)throw Error('Missing '+name+' '+action)
      clips[action]=clip
    }
    creatures[name.toLowerCase()]={model,clips}
  }
  return creatures
}
