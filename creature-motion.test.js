import test from 'node:test'
import assert from 'node:assert/strict'
import {gaitWeights,stepPhase,createBeast} from './beasts.js'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

test('gait blends continuously and distinguishes heavy creatures',()=>{
  assert.deepEqual(gaitWeights(0),[1,0])
  const [idle,run]=gaitWeights(1.5)
  assert.ok(Math.abs(idle+run-1)<1e-8 && idle>0 && run>0)
  assert.ok(stepPhase(0,.1,4,'wolf')>stepPhase(0,.1,4,'golem'))
})
test('gait wraps and stays still at zero speed',()=>{
  assert.equal(stepPhase(.4,.2,0,'wolf'),.4)
  const phase=stepPhase(.99,.2,5,'wolf')
  assert.ok(phase>=0 && phase<1)
})

async function loadRigs(){
  const bytes=await readFile(new URL('./assets/creatures.glb',import.meta.url))
  const gltf=await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
  const rigs={}
  for(const name of ['Wolf','Golem','Dragon']){
    const model=gltf.scene.getObjectByName(name),skin=gltf.scene.getObjectByName(name+'_skin')
    model.position.set(0,0,0);model.add(skin)
    const clips=Object.fromEntries(['idle','run','attack','hurt','dead'].map(action=>
      [action,gltf.animations.find(c=>c.name===name+'_'+action)]))
    rigs[name.toLowerCase()]={model,clips}
  }
  return rigs
}

test('authored creature rigs survive movement, freezing, attacks and reset',async()=>{
  const rigs=await loadRigs()
  for(const name of ['Wolf','Golem','Dragon']){
    const beast=createBeast(name.toLowerCase(),null,rigs)
    const bones=[]
    beast.root.traverse(o=>{if(o.isBone)bones.push(o)})
    assert.ok(bones.length>=4)
    const body=bones.find(b=>b.name===name+'_body')
    assert.ok(body)
    beast.update(1/60,0,{action:'idle'})
    const rest=body.quaternion.clone().normalize()
    // Repeated sampling at the same clock must not accumulate additive rotations.
    for(let i=0;i<10;i++)beast.update(0,0,{action:'idle'})
    assert.ok(rest.angleTo(body.quaternion.clone().normalize())<1e-6)
    let biggestStep=0,prior=body.quaternion.clone().normalize()
    for(let i=0;i<90;i++){
      const action=i<20?'idle':i<45?'idle':i<65?'attack':i<75?'hurt':'dead'
      const phase=action==='attack'?(i-45)/20:action==='hurt'?(i-65)/10:action==='dead'?(i-75)/15:0
      beast.update(1/60,i/60,{speed:i<20?0:4,action,phase})
      beast.root.updateMatrixWorld(true)
      for(const bone of bones)assert.ok(bone.matrixWorld.elements.every(Number.isFinite))
      const current=body.quaternion.clone().normalize()
      biggestStep=Math.max(biggestStep,prior.angleTo(current))
      prior=current
      if(i===35){
        const before=body.quaternion.clone().normalize()
        beast.update(1/60,i/60,{frozen:true})
        assert.ok(before.angleTo(body.quaternion.clone().normalize())<1e-6)
      }
    }
    assert.ok(biggestStep<1.1,name+' body jumps between poses: '+biggestStep)
    beast.update(1/60,0,{action:'idle'})
    beast.root.updateMatrixWorld(true)
    for(const bone of bones)assert.ok(bone.matrixWorld.elements.every(Number.isFinite))
    beast.dispose()
  }
})

test('impacts follow world direction and strength on both versions of each rig',async()=>{
  for(const rigs of [null,await loadRigs()])for(const kind of ['wolf','golem','dragon']){
    const beast=createBeast(kind,null,rigs)
    const body=beast.root.children[0].children.find(o=>o.name.endsWith('body'))
    const hit={action:'hurt',phase:.24,recoilAge:.075,recoilX:1,recoilZ:0,recoilPower:1.45,stun:.45}
    beast.update(.1,1,hit)
    assert.ok(body.rotation.z<-.05,kind+' must lean toward +X')
    const strong=body.rotation.z,position=body.position.clone()
    for(let i=0;i<20;i++)beast.update(0,1,hit)
    assert.ok(Math.abs(body.rotation.z-strong)<1e-6 && position.distanceTo(body.position)<1e-6)
    beast.update(.1,1,{...hit,recoilPower:.5})
    assert.ok(Math.abs(body.rotation.z)<Math.abs(strong)*.6)
    beast.root.rotation.y=Math.PI
    beast.update(.1,1,hit)
    assert.ok(body.rotation.z>.05,kind+' must reverse local lean after turning')
    beast.update(.1,1,{...hit,phase:1,recoilAge:.65,stun:.3})
    const sag=body.rotation.x
    beast.update(.1,1,{...hit,phase:1,recoilAge:.95,stun:0})
    assert.ok(sag<body.rotation.x-.045,kind+' straightens when stun ends')
    beast.update(.1,1,{...hit,action:'dead',phase:.68,recoilAge:.58})
    assert.ok(body.rotation.z>.2)
    beast.root.rotation.y=0
    beast.update(.1,1,{...hit,action:'dead',phase:.68,recoilAge:.58})
    assert.ok(body.rotation.z<-.2,kind+' must collapse toward impact')
    beast.update(.1,0,{action:'idle'})
    assert.ok(Math.abs(body.rotation.z)<1e-5 && Math.abs(body.position.x)<1e-5)
    beast.dispose()
  }
})
