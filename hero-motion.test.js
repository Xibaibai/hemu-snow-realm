import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {advanceRunPhase,runClipTime,createFootLock,clearFootLock,lockFoot} from './hero-motion.js'
import {createHero} from './hero.js'

async function loadRig(){
  const bytes=await readFile(new URL('./assets/warden.glb',import.meta.url))
  return new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
}

test('guard covers the chest and riposte cuts upward through the forward axis',async()=>{
  const hero=createHero(await loadRig(),new T.Group())
  const p={x:0,y:0,z:0,yaw:0,speed:0,action:'idle',phase:0,airborne:false}
  const idleTip=hero.blade.tip.clone()
  for(const [name,duration] of [['guard',.56],['riposte',.64]]){
    p.action=name
    for(let i=0;i<=200;i++){
      p.phase=i/200
      hero.update(duration/200,duration*p.phase,p)
      const {base,tip}=hero.blade
      assert.ok(tip.y>.12,name+' tip buried at '+p.phase)
      if(name==='guard'&&p.phase*duration>=.09&&p.phase*duration<=.32){
        assert.ok(base.x>.1&&base.z<-.3&&base.y>1.1,'guard hand in front of chest')
        assert.ok(tip.x<-.7&&tip.y>base.y&&tip.z<-.3,'guard across body')
      }
      if(name==='riposte'){
        if(i===38)assert.ok(tip.x<-.7&&tip.y<.9,'load on the left')
        if(i===72)assert.ok(Math.abs(tip.x)<.09&&tip.z<-1.8&&tip.y>base.y,'hit on phase .36')
        if(i===108)assert.ok(tip.x>.8&&tip.y>2,'finish high on the right')
      }
    }
    assert.ok(hero.blade.tip.distanceTo(idleTip)<.02,name+' returns to stance')
  }
})

test('run phase wraps and remains still at zero speed',()=>{
  assert.equal(advanceRunPhase(.4,0,1),.4)
  assert.ok(Math.abs(advanceRunPhase(.9,8,.1)-.156)<1e-8)
  assert.ok(runClipTime(.25,2)===1.5)
})

test('foot lock releases on lift, excessive reach and reset',()=>{
  const lock=createFootLock(),height=()=>0
  lockFoot(lock,new T.Vector3(0,.12,0),0,.1,true,height)
  assert.ok(lock.planted && lock.weight>.9)
  lockFoot(lock,new T.Vector3(.5,.12,0),0,.1,true,height)
  assert.ok(!lock.planted && lock.blocked)
  lockFoot(lock,new T.Vector3(.6,.3,0),0,.2,true,height)
  assert.ok(!lock.blocked && lock.weight<.02)
  clearFootLock(lock)
  assert.deepEqual(lock, {x:0,z:0,weight:0,planted:false,blocked:false})
})

test('world-space planting reduces contact slip on the actual rig',async()=>{
  async function measure(terrain){
    const hero=createHero(await loadRig(),new T.Group(),terrain)
    const p={x:0,y:0,z:0,yaw:0,speed:8,action:'idle',phase:0,airborne:false}
    const feet=['footL','footR'].map(n=>hero.root.getObjectByName(n))
    let previous=null,slip=0,travel=0
    const dt=1/120
    for(let i=0;i<360;i++){
      p.z-=8*dt
      hero.root.position.set(0,0,p.z);hero.update(dt,i*dt,p);hero.root.updateMatrixWorld(true)
      const positions=feet.map(b=>b.getWorldPosition(new T.Vector3()))
      if(i>100&&previous)for(let j=0;j<2;j++){
        if(positions[j].y<.18&&previous[j].y<.18){
          slip+=Math.abs(positions[j].z-previous[j].z);travel+=8*dt
        }
      }
      previous=positions
    }
    assert.ok(travel>2)
    return slip/travel
  }
  const authored=await measure(null),planted=await measure(()=>0)
  assert.ok(planted<authored*.6,'Planting should reduce contact slip')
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
