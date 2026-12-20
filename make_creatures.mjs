// Run `node make_creatures.mjs` after rebuilding dragon-armor.glb.
import * as T from 'three'
import {readFile,writeFile} from 'node:fs/promises'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {createBeast} from './beasts.js'

// GLTFExporter's binary writer expects a browser FileReader for Blob data.
globalThis.FileReader??=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
const bytes=await readFile(new URL('./assets/dragon-armor.glb',import.meta.url))
const {scene:plates}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
const armor={}
for(const [key,name] of Object.entries({carapace:'Carapace',crown:'Crown',wolf:'WolfArmor',golem:'GolemArmor'})){
  armor[key]=plates.getObjectByName(name)
  if(!armor[key])throw Error('Missing '+name)
}

// Bind the rigid pieces in their rest pose. One skin and one primitive per
// material keep the number of draws independent of the number of moving bones.
function bind(name,rig){
  const model=new T.Group(),joints=new Map(),parts=new Map()
  model.name=name
  const size=rig.scale.x
  rig.scale.setScalar(1)
  rig.updateMatrixWorld(true)
  rig.traverse(node=>{
    if(node===rig)return
    const parent=joints.get(node.parent)
    if(node.isGroup&&(parent||node.name==='body')){
      if(!node.name||['WolfArmor','GolemArmor','Carapace','Crown'].includes(node.name))return
      const bone=new T.Bone()
      bone.name=name+'_'+node.name
      bone.position.copy(node.position)
      const attachment=parent??model
      attachment.add(bone)
      joints.set(node,bone)
    }
    if(!node.isMesh)return
    let joint=node.parent
    while(joint&&!joints.has(joint))joint=joint.parent
    if(!joint)throw Error('Unbound '+node.name)
    const index=[...joints.keys()].indexOf(joint),mat=node.material
    if(!mat.name)mat.name=mat.isMeshBasicMaterial?'Inlay':'Hide'
    if(!parts.has(mat))parts.set(mat,[])
    parts.get(mat).push({node,index})
  })
  const geometry=new T.BufferGeometry(),position=[],normal=[],color=[],skinIndex=[],weights=[]
  const v=new T.Vector3(),n=new T.Vector3(),c=new T.Color()
  const materials=[]
  for(const [mat,list] of parts){
    const start=position.length/3
    for(const {node,index} of list){
      const g=node.geometry,attr=g.attributes
      const transform=new T.Matrix3().getNormalMatrix(node.matrixWorld)
      for(let j=0;j<(g.index?.count??attr.position.count);j++){
        const i=g.index?g.index.getX(j):j
        v.fromBufferAttribute(attr.position,i).applyMatrix4(node.matrixWorld)
        n.fromBufferAttribute(attr.normal,i).applyNormalMatrix(transform)
        if(attr.color)c.fromBufferAttribute(attr.color,i)
        else c.set(0xffffff)
        position.push(v.x,v.y,v.z)
        normal.push(n.x,n.y,n.z)
        color.push(Math.min(1,c.r),Math.min(1,c.g),Math.min(1,c.b))
        skinIndex.push(index,0,0,0)
        weights.push(1,0,0,0)
      }
    }
    geometry.addGroup(start,position.length/3-start,materials.length)
    materials.push(mat)
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
  geometry.setAttribute('skinIndex',new T.Uint8BufferAttribute(skinIndex,4))
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  const skin=new T.SkinnedMesh(mergeVertices(geometry,1e-5),materials)
  skin.name=name+'_skin'
  model.updateMatrixWorld(true)
  skin.bind(new T.Skeleton([...joints.values()]))
  model.scale.setScalar(size)
  return {model,joints,skin}
}

function bake(source,model,joints,action,duration,speed=0){
  const frames=Math.ceil(duration*36),times=[]
  const channels=[]
  const record=(node,target,prop)=>channels.push({value:node[prop],bind:target[prop],key:target.name+'.'+prop,samples:[]})
  for(const [node,bone] of joints){
    record(node,bone,'position')
    record(node,bone,'quaternion')
  }
  if(action==='dead')record(source.root.children[0],model,'scale')
  for(let i=0;i<=frames;i++){
    const phase=i/frames,t=duration*phase
    source.update(i?duration/frames:0,t,{phase,speed,action:action==='run'?'idle':action})
    // A zero scale makes the inverse bind transform singular on the last frame.
    source.root.children[0].scale.clampScalar(.00001,3)
    times.push(t)
    for(const ch of channels)ch.samples.push(ch.value.clone())
  }
  const tracks=[]
  for(const {samples,bind,key} of channels){
    if(samples.every(v=>v.equals(bind)))continue
    if(action==='idle'||action==='run'){
      // Close the loop on secondary motion (jaw, head and tail).
      for(let i=frames-5;i<=frames;i++){
        const t=T.MathUtils.smoothstep(i,frames-5,frames)
        if(bind.isQuaternion)samples[i].slerp(samples[0],t)
        else samples[i].lerp(samples[0],t)
      }
    }
    const Track=bind.isQuaternion?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack
    tracks.push(new Track(key,times,samples.flatMap(v=>v.toArray())).optimize())
  }
  return new T.AnimationClip(model.name+'_'+action,duration,tracks)
}

const scene=new T.Scene(),animations=[]
for(const [name,speed,x] of [['Wolf',5.4,-5],['Golem',3.3,-1.8],['Dragon',4.4,6]]){
  const source=createBeast(name.toLowerCase(),armor)
  const {model,joints,skin}=bind(name,source.root.children[0])
  const stride=2*Math.PI/((name==='Golem'?2:4)*Math.sqrt(speed))
  animations.push(bake(source,model,joints,'idle',2*Math.PI/2.6),
    bake(source,model,joints,'run',stride,speed),bake(source,model,joints,'attack',.96),
    bake(source,model,joints,'hurt',.31),bake(source,model,joints,'dead',.85))
  model.position.x=x
  // glTF evaluates skinned vertices in world space. Only the joint hierarchy
  // gets the display transform, the mesh itself stays at the scene root.
  scene.add(model,skin)
  console.log(name,joints.size+' bones',skin.geometry.index.count/3+' faces')
}
const result=await new GLTFExporter().parseAsync(scene,{binary:true,animations,trs:true})
await writeFile(new URL('./assets/creatures.glb',import.meta.url),new Uint8Array(result))
console.log('Generated',animations.length,'clips in',result.byteLength,'bytes')
