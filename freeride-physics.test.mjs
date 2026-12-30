import test from 'node:test'
import assert from 'node:assert/strict'
import {advanceBoard} from './freeride-physics.js'

function simulate(seconds,input={},state={},hz=120){
 const q={heading:0,vx:0,vz:0,...state}
 for(let i=0;i<seconds*hz;i++)advanceBoard(q,1/hz,input)
 assert.equal(q.speed,Math.hypot(q.vx,q.vz))
 return q
}

test('push across flat streets and small rises, then coast',()=>{
 const flat=simulate(4,{push:true})
 assert(flat.speed>10)
 assert(simulate(4,{push:true,gz:.3,surface:'deep'}).vz>3)
 const coast=simulate(1,{},flat)
 assert(coast.vz>flat.vz*.65&&coast.vz<flat.vz)
 assert.equal(simulate(25,{},coast).speed,0)
})

test('gravity follows terrain in either axis without steering the board',()=>{
 const east=simulate(3,{gx:-.5},{heading:Math.PI/2})
 const south=simulate(3,{gz:-.5})
 assert(south.vz>7)
 assert(Math.abs(east.vx-south.vz)<1e-8)
 assert.equal(east.heading,Math.PI/2)
 assert(simulate(1,{gz:.5},{vz:8}).vz<4)
 assert(simulate(3,{gz:.5},{vz:8}).vz<0)
})

test('traverse a hillside on edge with more downhill slip on ice',()=>{
 const traverse=(surface,grip)=>simulate(1,{surface,grip,gx:.6},{vz:10})
 const hard=traverse('hard'),ice=traverse('ice')
 assert(hard.vz>7&&hard.vx<0&&hard.vx>-.7)
 assert(ice.vx<hard.vx*3)
 assert(traverse('ice',1.25).vx>ice.vx)
})

test('smooth turns carve in both directions, ice retains momentum',()=>{
 const turn=(turn,surface)=>simulate(.5,{turn,surface},{vz:10})
 const left=turn(1),right=turn(-1),ice=turn(1,'ice')
 assert(left.heading>.55&&left.vx>4)
 assert.equal(right.vx,-left.vx)
 assert(ice.vx>0&&ice.vx<left.vx)
 const q=simulate(1/120,{turn:-1,push:true},{brake:1})
 assert(q.edge<0&&q.edge>-1&&q.tuck>0&&q.tuck<1&&q.brake>0&&q.brake<1)
})

test('braking stops and holds even on steep ice against wind and push',()=>{
 for(const surface of ['hard','ice','powder','deep','wood']){
  const input={surface,gz:-1,grip:.92,brake:true,wind:true,push:true}
  const stopped=simulate(5,input,{vx:4,vz:20})
  assert.equal(stopped.speed,0,surface)
  assert.equal(simulate(1,input,stopped).speed,0)
 }
})

test('snow depth, equipment and wind affect speed',()=>{
 const cruise=options=>simulate(6,{push:true,...options}).speed
 const hard=cruise({})
 assert(cruise({surface:'deep'})<cruise({surface:'powder'}))
 assert(cruise({surface:'powder'})<hard)
 assert(cruise({speed:1.16})>hard)
 assert(cruise({wind:true})>hard)
})

test('airborne turns leave momentum, coordinates and vertical motion alone',()=>{
 const state={x:1,y:2,z:3,vy:7,up:8,air:2,vx:3,vz:4}
 const q=simulate(.5,{airborne:true,gz:-1,push:true,brake:true,wind:true,turn:1},state)
 assert(q.heading>0)
 for(const key of Object.keys(state))assert.equal(q[key],state[key])
})

test('smaller substeps preserve the same carving line',()=>{
 const input={push:true,turn:.4,gx:-.3,gz:-.5}
 const a=simulate(2,input),b=simulate(2,input,{},240)
 assert(Math.hypot(a.vx-b.vx,a.vz-b.vz)<.15)
 assert(Math.abs(a.heading-b.heading)<.02)
})
