import {test} from 'node:test'
import assert from 'node:assert/strict'
import {traction} from './traction.js'

const flat=()=>0, ice={ice:.025}
const runner=()=>({x:0,z:0,vx:0,vz:7.9,face:0})
function step(p,surface,dt=.02,z=-1){
 return traction(p,null,dt,surface,true,flat,0,z)
}
test('loose snow resists movement, compacted tracks ease travel, powder hides ice',()=>{
 const p=runner()
 assert.ok(step(p,{depth:.32}).speed<step(p,{depth:.32,track:1}).speed)
 assert.ok(step(p,{depth:.32,...ice}).grip>step(p,ice).grip)
})
test('fast reversal and braking on ice trigger a deterministic fall with a finite recovery',()=>{
 for(const dt of [1/30,1/60,1/120])for(const z of [-1,0]){
  const p=runner()
  let started=0,down=0
  for(let i=0;i<2/dt;i++){
   const result=step(p,ice,dt,z)
   if(result.started)started++
   if(result.fallen){
    assert.equal(result.speed,0)
    down+=dt
   }
  }
  assert.equal(started,1)
  assert.ok(down>1&&down<1.5)
  assert.equal(p.fallen,false)
 }
})
test('normal walking, running straight, and turns on dry snow stay stable',()=>{
 for(const [surface,speed,z] of [[ice,5.4,-1],[ice,8.2,1],[{depth:.16},7.8,-1]]){
  const p=runner();p.vz=speed
  for(let j=0;j<100;j++)assert.equal(step(p,surface,.03,z).fallen,false)
 }
})
test('leaving exploration resets the pose and traction',()=>{
 const p=runner()
 for(let j=0;j<10;j++)step(p,ice)
 assert.ok(p.fallen)
 const result=traction(p,null,.02,ice,false,flat)
 assert.equal(result.fallen,false)
 assert.equal(result.grip,19)
 assert.equal(p.footing,null)
})
test('a full speed reversal slips consistently under the walking velocity integrator',()=>{
 for(const dt of [1/20,1/30,1/60,1/120]){
  const p=runner()
  p.vz=8.2*.93
  for(let i=0;i<.2/dt&&!p.fallen;i++){
   const {grip,speed}=step(p,ice,dt)
   p.vz+=(-8.2*speed-p.vz)*(1-Math.exp(-grip*dt))
  }
  assert.ok(p.fallen,'slip at '+Math.round(1/dt)+' Hz')
 }
})
