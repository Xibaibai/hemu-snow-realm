import test from 'node:test'
import assert from 'node:assert/strict'
import {heroPose64} from './hero-poses64.js'

const moves='slash backhand spin thrust leap whirl forward side retreat dash air plunge counter heavy execute'.split(' ')
const spells=[...'rftuio']
function sample(move,age=.2,extra={}){
 const k=spells.includes(move)?move:'j'
 return heroPose64({action:{k,move,hit:.2,duration:.6,age,...extra}})
}
test('all attacks have unique contact poses and smoothly settle into the same stance',()=>{
 const contacts=new Set()
 for(const move of [...moves,...spells]){
  const start=sample(move,0),hit=sample(move),end=sample(move,.6)
  assert.deepEqual([...start],[...end])
  assert.equal(end.weight,0)
  assert.equal(hit.weight,1)
  contacts.add(hit.slice(0,13).join())
  for(let frame=0;frame<=60;frame++){
   const pose=sample(move,frame/100)
   assert.equal(pose.length,20)
   assert.ok(Object.values(pose).every(Number.isFinite),move)
  }
  assert.notDeepEqual(hit.slice(13),start.slice(13))
  assert.notDeepEqual(hit.slice(5,13),sample(move,.3).slice(5,13))
 }
 assert.equal(contacts.size,moves.length+spells.length)
})
test('spin attacks finish full turns, side movement shifts weight and thrust points forward',()=>{
 for(const move of ['spin','whirl','air','f','u']){
  assert.ok(Math.abs(sample(move,.6).spin)>=2*Math.PI)
  assert.ok(Math.abs(Math.sin(sample(move,.6).spin))<1e-6)
 }
 assert.ok(sample('side',.2,{side:-1})[19]<0&&sample('side',.2,{side:1})[19]>0)
 assert.ok(Math.abs(sample('thrust')[11])+Math.abs(sample('thrust')[12])<.1)
 assert.ok(sample('leap',.1).lift>.2)
})
test('charge and release share a pose and the contact remains locked to hit time',()=>{
 for(const charge of [.2,.6,1]){
  assert.deepEqual(sample('heavy',0,{charging:true,charge}),sample('heavy',0,{charge}))
  assert.deepEqual(sample('heavy',.35,{hit:.35,charge}),sample('heavy',.2,{charge}))
 }
})
test('spell gestures include ice plunge, raised lightning rod, levitation, and fist',()=>{
 assert.ok(sample('r')[12]<-1.2)
 assert.ok(sample('t')[12]>1.3)
 assert.ok(sample('i').lift>.25)
 assert.equal(sample('o').fist,1)
})
test('guard, deflection, and directional flinches respond to player state',()=>{
 assert.equal(heroPose64({}),null)
 assert.equal(heroPose64({action:{k:'j',combo:2}}),null)
 assert.notDeepEqual(heroPose64({block64:true}),heroPose64({block64:true,parry64:1}))
 const hurt=hurtDir64=>heroPose64({hurt64:1,hurtDir64})
 assert.ok(hurt(0)[1]<0&&hurt(Math.PI)[1]>0)
 assert.ok(hurt(Math.PI/2)[19]<0&&hurt(-Math.PI/2)[19]>0)
})
