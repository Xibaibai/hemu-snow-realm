import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {startTrick,updateTrick,poseTrick,finishTrick} from './freeride-tricks.js'

const rider=()=>({air:.1,style:10,grab:0,speed:10,vx:-6,vz:8,edge:0,heading:.7})

test('tricks require airtime and cannot replace an active trick',()=>{
 const q=rider()
 assert.equal(startTrick({...q,air:0},'grab'),false)
 assert.equal(startTrick(q,'unknown'),false)
 assert.equal(startTrick(q,'front'),true)
 assert.equal(startTrick(q,'720'),false)
 assert.equal(q.trick.label,'前空翻')
})

for(const [kind,turns] of [['front',1],['back',-1],['360',1],['720',2],['grab',0]]){
 test(kind+' rotates around the rider, then scores once at touchdown',()=>{
  const q=rider(),board=new Group()
  board.position.set(2,5,-3)
  board.rotation.set(-.21,q.heading,.06,'YXZ')
  const base=board.quaternion.clone(),origin=board.position.clone()
  const pivot=()=>board.localToWorld(new Vector3(0,.8,0))
  const center=pivot(),last=base.clone()
  assert.ok(startTrick(q,kind))
  let rotation=0,reach=0
  // A full jump allows ~1.53 seconds, including 0.25s to press a key.
  for(let i=0;i<75;i++){
   updateTrick(q,1/60)
   board.position.copy(origin)
   board.quaternion.copy(base)
   poseTrick(board,q)
   assert.ok(pivot().distanceTo(center)<1e-8)
   const delta=last.clone().invert().multiply(board.quaternion)
   rotation+=2*Math.atan((kind==='360'||kind==='720'?delta.y:delta.x)/delta.w)
   last.copy(board.quaternion)
   reach=Math.max(reach,q.grab)
  }
  assert.ok(Math.abs(rotation-turns*2*Math.PI)<1e-6)
  if(kind==='grab')assert.ok(reach>.95)
  assert.equal(q.grab,0)
  assert.equal(finishTrick(q),'')
  assert.deepEqual([q.heading,q.vx,q.vz,q.style],[.7,-6,8,10])
  q.air=0
  assert.match(finishTrick(q),/落地.*\+\d+/)
  const score=q.style
  assert.ok(score>10)
  assert.equal(finishTrick(q),'')
  assert.equal(q.style,score)
  assert.ok(!q.trick)
 })
}

test('short airtime or excessive edging costs speed without changing travel direction',()=>{
 for(const [seconds,edge] of [[.3,0],[1.5,-1],[1.5,1]]){
  const q=rider()
  startTrick(q,'720')
  updateTrick(q,seconds)
  q.air=0
  q.edge=edge
  assert.match(finishTrick(q),/失衡/)
  assert.equal(q.style,10)
  assert.ok(q.speed>0&&q.speed<10)
  assert.ok(Math.abs(q.vx+.6*q.speed)<1e-8&&Math.abs(q.vz-.8*q.speed)<1e-8)
  assert.equal(q.grab,0)
  assert.ok(!q.trick)
 }
})
