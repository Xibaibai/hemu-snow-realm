import {test} from 'node:test'
import assert from 'node:assert/strict'
import {swordAction,advanceSword,swordContact} from './sword.js'

test('each swing crosses its contact frame once even at low frame rates',()=>{
 for(const fps of [20,30,60,120])for(let combo=0;combo<3;combo++){
  const m=swordAction(combo)
  let hits=0
  for(let i=0;i<fps;i++)if(advanceSword(m,1/fps,false)==='contact')hits++
  assert.equal(hits,1)
  assert.equal(swordContact(m,4,0,true,false),null)
  assert.equal(swordContact(m,1,Math.PI,false,false),null)
 }
})
test('a held heavy cannot hit, release breaks guard only with enough charge',()=>{
 const m=swordAction(2,true)
 for(let i=0;i<60;i++)assert.equal(advanceSword(m,1/30,true),'hold')
 assert.equal(m.charge,1)
 assert.equal(advanceSword(m,.01,false),'release')
 assert.equal(advanceSword(m,.155,false),'contact')
 const hit=swordContact(m,3.9,0,true,true)
 assert.ok(hit.breaks&&hit.damage===43&&hit.stop===.11)
 assert.equal(swordContact({...m,charge:.2},3.9,0,true,true),null)
 assert.ok(swordContact({...m,charge:.2},3,0,true,true).blocked)
})
