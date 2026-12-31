import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'

// Textures are irrelevant to joint transforms. Only stub the radial shadow canvas.
globalThis.document={createElement:()=>({getContext:()=>({
 createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
})})}
const {makeAnimal60}=await import('./beasts.js')
delete globalThis.document

const attacks=[
 'claw bite sidestep tail charge leap howl frenzy',
 'tusk trunk stomp slam charge bash quake rock',
 'horn head claw slam spin rush fissure frenzy',
 'claw bite tail wing frost takeoff breath dive ice grab storm'
]
const state={height:()=>0}
function sample(rig,move64,progress64,side64=1,flight=''){
 const a={move64,progress64,hit64:.6,side64,flight,hp:1,x:0,z:0,vx:0,vz:0,air:0,wind:0,leap:0,face:0,flash:0}
 rig.update(a,state,0,0)
 const out=[]
 rig.root.traverse(o=>{
   if(o.isGroup)out.push(...o.position.toArray(),...o.quaternion.toArray())
 })
 assert.ok(out.every(Number.isFinite))
 return out
}
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
for(const [zone,list] of attacks.entries()){
 test('boss '+zone+' has distinct anticipation, strike and recovery poses and resets when reused',()=>{
   const rig=makeAnimal60(new Group(),zone,-1)
   const neutral=sample(rig,'',0),hits=[]
   for(const move of list.split(' ')){
     const start=sample(rig,move,0),ready=sample(rig,move,.39),hit=sample(rig,move,.6),follow=sample(rig,move,.74)
     assert.ok(distance(start,neutral)<1e-6,move+' entry')
     assert.ok(distance(start,ready)>.22,move+' anticipation')
     assert.ok(distance(ready,hit)>.35,move+' strike')
     assert.ok(distance(hit,follow)>.12,move+' follow-through')
     for(const prev of hits)assert.ok(distance(prev,hit)>.25,move+' duplicates another strike')
     hits.push(hit)
     assert.ok(distance(sample(rig,move,1),neutral)<1e-6,move+' recovery')
     sample(rig,move,.6,-1)
     assert.ok(distance(sample(rig,'',0),neutral)<1e-6,move+' leaked into training')
   }
 })
}
test('claws mirror, dragon keeps its breath anchor and can switch back to legacy flight',()=>{
 const rig=makeAnimal60(new Group(),3,-1)
 const orbit=sample(rig,'',0,1,'orbit')
 assert.ok(distance(sample(rig,'claw',.6),sample(rig,'claw',.6,-1))>1)
 const mouth=rig.root.getObjectByName('frostMouth63')
 assert.ok(mouth)
 sample(rig,'breath',.6,1,'breath')
 assert.ok(distance(orbit,sample(rig,'',0,1,'orbit'))<1e-6)
})
test('rig reset preserves air height for mammoth jumps and dragon flight',()=>{
 for(const zone of [1,3]){
  const rig=makeAnimal60(new Group(),zone,-1)
  const a={hp:1,x:0,z:0,face:0,vx:0,vz:0,flash:0,air:0,flight:zone===3?'orbit':''}
  const y=()=>{
   rig.update(a,state,0,0)
   return rig.root.children[0].position.y*rig.root.scale.y
  }
  const ground=y()
  a.air=5
  assert.ok(Math.abs(y()-ground-5)<1e-6)
 }
})
test('ground shadow fades on snow and disappears on steep slopes',()=>{
 const rig=makeAnimal60(new Group(),1,-1)
 const a={hp:1,x:0,z:0,face:0,vx:0,vz:0,flash:0,air:0}
 function shade(surface,height){
  rig.update(a,{surface:()=>surface,height},0,0)
  const mesh=rig.root.children.find(o=>o.isMesh)
  return mesh.visible?mesh.material.opacity:0
 }
 assert.equal(shade('',()=>0),.14)
 assert.equal(shade('ice',()=>0),.56)
 assert.equal(shade('',a=>a.z),0)
})
