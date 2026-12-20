import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {advanceRunPhase,runClipTime} from './hero-motion.js'
import {createHero} from './hero.js'

async function loadRig(){
  const bytes=await readFile(new URL('./assets/warden.glb',import.meta.url))
  return new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
}

test('run phase wraps and remains still at zero speed',()=>{
  assert.equal(advanceRunPhase(.4,0,1),.4)
  assert.ok(Math.abs(advanceRunPhase(.9,8,.1)-.156)<1e-8)
  assert.ok(runClipTime(.25,2)===1.5)
})

test('the authored run contact travels backward relative to the body',async()=>{
  const gltf=await loadRig()
  const root=gltf.scene,mixer=new T.AnimationMixer(root)
  const action=mixer.clipAction(gltf.animations.find(c=>c.name==='run')).play()
  action.paused=true
  const feet=['footL','footR'].map(n=>root.getObjectByName(n))
  let previous=null,slip=0,travel=0
  const speed=8,dt=1/240
  for(let i=0;i<250;i++){
    const phase=advanceRunPhase(0,speed,i*dt)
    action.time=runClipTime(phase,action.getClip().duration)
    mixer.update(0);root.updateMatrixWorld(true)
    const positions=feet.map(b=>b.getWorldPosition(new T.Vector3()))
    if(previous)for(let j=0;j<2;j++){
      if(positions[j].y<.19&&previous[j].y<.19){
        slip+=Math.abs(positions[j].z-previous[j].z-speed*dt)
        travel+=speed*dt
      }
    }
    previous=positions
  }
  assert.ok(travel>2)
  assert.ok(slip/travel<.3,'Contact slip exceeds 30% of travel')
})

test('runtime poses stay finite across slopes, turns, casts and reset',async()=>{
  const hero=createHero(await loadRig(),new T.Group(),(x,z)=>.08*z+.03*x)
  const p={x:0,y:0,z:0,yaw:0,speed:0,action:'idle',phase:0,airborne:false}
  hero.reset(p,0)
  const shoulder=hero.root.getObjectByName('armL')
  let last=null,maxChange=0
  for(let i=0;i<180;i++){
    p.z=-i*.1;p.x=Math.sin(i/20)*.4;p.y=.08*p.z+.03*p.x
    p.yaw=i<45?0:Math.sin(i/25)
    p.speed=i<20?0:8
    p.action=i<70?'idle':i<95?'slash1':i<120?'ice':i<140?'dash':'idle'
    p.phase=p.action==='idle'?0:Math.min(.999,(i-(i<95?70:i<120?95:120))/25)
    hero.root.position.set(p.x,p.y,p.z);hero.root.rotation.y=p.yaw
    hero.update(1/60,i/60,p)
    hero.root.updateMatrixWorld(true)
    hero.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),o.name))
    if(last)maxChange=Math.max(maxChange,last.angleTo(shoulder.quaternion))
    last=shoulder.quaternion.clone()
  }
  assert.ok(maxChange<1.3,'Shoulder rotation jumps during a transition')
  Object.assign(p,{x:0,y:0,z:0,yaw:0,speed:0,action:'idle',phase:0})
  hero.reset(p,0)
  const fresh=createHero(await loadRig(),new T.Group(),(x,z)=>.08*z+.03*x)
  fresh.reset(p,0)
  for(const name of ['spine','armL','thighL','calfL','footL']){
    const angle=hero.root.getObjectByName(name).quaternion.clone().normalize()
      .angleTo(fresh.root.getObjectByName(name).quaternion.clone().normalize())
    assert.ok(angle<1e-5,'Reset '+name+' differs by '+angle)
  }
})
