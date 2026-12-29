import test from 'node:test'
import assert from 'node:assert/strict'
import {rideMotion,startMotion} from './board-motion.js'

function simulate(hz,opts={},duration=2){
 const q=startMotion(0,0,0)
 for(let i=0;i<hz*duration;i++)rideMotion(q,1/hz,{push:true,...opts})
 return q
}
test('flat streets support pushing, coasting, braking and turning',()=>{
 const q=simulate(60)
 assert(q.speed>9)
 rideMotion(q,.05,{})
 assert(q.speed>8)
 for(let i=0;i<30;i++)rideMotion(q,.05,{brake:true})
 assert.equal(q.speed,0)
 assert(simulate(60,{turn:1}).heading>2)
})
test('slope, powder, upgrades and wind change the glide',()=>{
 const v=simulate(60).speed
 assert(simulate(60,{slope:.5}).speed<v)
 assert(simulate(60,{powder:1}).speed<v)
 assert(simulate(60,{speed:1.25}).speed>v)
 assert(simulate(60,{wind:true}).speed>v)
})
test('jumps leave the ground, land and repeat with consistent frame rates',()=>{
 for(const hz of [20,60,120]){
  const q=simulate(hz,{charge:true},1)
  for(let i=0;i<hz*.4;i++)rideMotion(q,1/hz,{jump:1.15})
  assert(q.air>1)
  for(let i=0;i<hz*2;i++)rideMotion(q,1/hz,{})
  assert.equal(q.air,0)
  assert(Math.abs(simulate(hz).speed-simulate(120).speed)<.1)
 }
})
