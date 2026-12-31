import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as sword from './sword.js'

test('six chained sword poses have distinct timings and one contact even on slow frames',()=>{
 const moves=Array.from({length:6},(_,i)=>sword.swordAction(i))
 assert.deepEqual(moves.map(m=>m.move),['slash','backhand','spin','thrust','leap','whirl'])
 for(const m of moves){
  assert.ok(m.hit<m.duration)
  let hits=0
  for(let i=0;i<24;i++)hits+=Number(sword.advanceSword(m,.05,false)==='contact')
  assert.equal(hits,1)
 }
 const [,,,thrust,leap,whirl]=moves
 assert.ok(sword.swordContact(thrust,4,0,true,false))
 assert.equal(sword.swordContact(thrust,2,Math.PI/2,true,false),null)
 assert.ok(sword.swordContact(whirl,2,Math.PI,false,false))
 assert.ok(sword.swordContact(leap,2,0,true,false).damage>14)
})
test('movement chooses opening attacks and the held combo can continue during movement',()=>{
 const pick=(keys,combo=0,air=false,counter=false,heavy=false)=>sword.selectSword64(combo,new Set(keys),air,counter,heavy)
 assert.equal(pick(['w']).move,'forward')
 assert.equal(pick(['a']).side,-1)
 assert.equal(pick(['d']).move,'side')
 assert.equal(pick(['shift','w']).move,'dash')
 assert.equal(pick(['w'],1).move,'backhand')
 assert.ok(pick(['s']).advance<0)
 assert.equal(pick(['w'],0,true).move,'air')
 assert.equal(pick(['w'],0,false,true).move,'counter')
 const plunge=pick([],0,true,false,true)
 assert.equal(plunge.move,'plunge')
 assert.ok(!plunge.charging&&sword.swordContact(plunge,2,0,true,false).damage>=20)
 assert.equal(pick([],0,false,false,true).move,'heavy')
})
test('blade defense distinguishes timing, facing, prior invulnerability and roll start',()=>{
 const check=values=>sword.defense64({block:true,angle:0,age:.1,roll:0,inv:false,...values})
 assert.equal(check({}),'parry')
 assert.equal(check({age:.3}),'block')
 assert.equal(check({angle:Math.PI}),'hurt')
 assert.equal(check({block:false}),'hurt')
 assert.equal(check({roll:.34,inv:true}),'perfect')
 assert.equal(check({roll:.14,inv:true}),'immune')
 assert.equal(check({inv:true}),'immune')
})
test('a landing on the player preserves direction from either side',()=>{
 for(const sign of [-1,1]){
  const a={x:3,z:4,face:0},p={x:3,z:4}
  const incoming=sword.incomingAngle64(p,a,{x:3,z:4+sign*5})
  assert.equal(Math.sign(Math.cos(incoming)),sign)
 }
})
test('execution only opens at close range during a single grounded stagger',()=>{
 const g={phase:'dazed',timer:1,b:{air:0,hp:12}}
 assert.ok(sword.canExecute64(g,3))
 assert.ok(!sword.canExecute64(g,6))
 assert.ok(!sword.canExecute64({...g,executed64:true},2))
 assert.ok(!sword.canExecute64({...g,phase:'hunt'},2))
 assert.ok(!sword.canExecute64({...g,b:{air:2,hp:12}},2))
})
