import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Object3D} from 'three'
import {createSecondaryMotion} from './secondary-motion.js'
function run(hz,windX,attack){
 const parts=n=>Array.from({length:n},()=>new Object3D())
 const rig={scarf:parts(11),tail:parts(11),cloak:new Object3D(),hat:new Object3D(),ears:parts(2),blade:{pivot:new Object3D()}}
 const update=createSecondaryMotion(rig)
 for(let i=0;i<2*hz;i++){
  for(const obj of [...rig.scarf,...rig.tail,...rig.ears,rig.cloak,rig.blade.pivot])obj.rotation.set(0,0,0)
  rig.scarf[0].rotation.y=-.68;rig.tail[0].rotation.y=.6
  update({p:{action:attack},t:i/hz,dt:1/hz,yaw:0,turn:.4,moving:i<hz?8:0,windX,windZ:-7})
 }
 return rig
}
test('wind bends the cloth across frame rates, without changing the attacking blade',()=>{
 const a=run(30,9,true),b=run(120,9,true),c=run(60,-9,false)
 assert(Math.abs(a.scarf[0].rotation.y-b.scarf[0].rotation.y)<.05)
 assert(a.scarf[0].rotation.y<c.scarf[0].rotation.y-.25)
 assert.equal(a.blade.pivot.rotation.z,0)
 assert.notEqual(c.blade.pivot.rotation.z,0)
 assert(a.cloak.rotation.x>=.28&&a.tail[0].rotation.y>0)
})
