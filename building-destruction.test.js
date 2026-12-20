import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createBuildingDestruction} from './building-destruction.js'

const v=(x,y,z)=>new T.Vector3(x,y,z)
function fixture(shield=false){
  const scene=new T.Scene(),houses=[{x:0,y:0,z:0,yaw:0,scale:1}]
  const box=(a,b)=>{
    const localBounds=new T.Box3(v(...a),v(...b))
    return {center:localBounds.getCenter(v()),size:localBounds.getSize(v()),localBounds,inverseCabinMatrix:new T.Matrix4()}
  }
  const pieces=[box([-2,-.5,-2],[2,2,2]),shield?box([-2,-.5,-6],[2,2,-4]):box([-2,2,-2],[2,4,2])]
  const poses=[],activations=[]
  let resets=0
  const renderer={getChunks:()=>pieces,activate:i=>activations.push(i),setChunk:(...args)=>poses.push(args),reset:()=>resets++}
  const damage=createBuildingDestruction(scene,houses,()=>0)
  damage.setRenderer(renderer)
  return {scene,damage,poses,activations,get resets(){return resets}}
}

test('ray casts against the closest oriented cabin cell and ignores distant rays',()=>{
  const {damage}=fixture()
  const hit=damage.raycast(v(0,1,8),v(0,0,-1),20)
  assert.equal(hit.chunkIndex,0);assert.equal(hit.distance,6)
  assert.deepEqual(hit.normal.toArray(),[0,0,1])
  assert.equal(damage.raycast(v(9,1,8),v(0,0,-1),20),null)
  assert.equal(damage.raycast(v(0,1,8),v(0,0,-1),5),null)
  damage.dispose()
})

test('local damage accumulates and loss of the foundation releases supported pieces',()=>{
  const {damage,poses,activations}=fixture()
  const p=v(0,1,2),d=v(0,0,-1)
  assert.equal(damage.hit(p,d,.4,'slash'),true)
  assert.equal(damage.hit(p,d,.4,'slash'),true)
  damage.update(.1);assert.equal(poses.length,0)
  assert.equal(damage.hit(p,d,.4,'slash'),true)
  damage.update(.1)
  assert.deepEqual(activations,[0])
  assert.deepEqual(poses.map(p=>p[1]).sort(),[0,1])
  for(let i=0;i<160;i++)damage.update(.1)
  assert.ok(poses.at(-1)[2].y<2)
  damage.dispose()
})

test('splash is occluded by front cells and reset restores collision and renderer',()=>{
  const f=fixture(true),{damage}=f
  assert.equal(damage.wall(0,1,0),true)
  assert.equal(damage.areaImpact(v(0,1,5),10,.6,'fire',v(0,1,5)),1)
  damage.reset();assert.equal(f.resets,1)
  assert.equal(damage.wall(0,1,0),true)
  assert.equal(damage.hit(v(0,1,2),v(0,0,-1),.4,'slash'),true)
  damage.dispose()
})

test('rotated intact footprint resolves movement without activating the cabin',()=>{
  const {damage,activations}=fixture()
  const p=damage.resolve(0,0,.4)
  assert.ok(Math.abs(p.z)>3.92||Math.abs(p.x)>4.72)
  assert.equal(damage.wall(0,1,0),true)
  assert.equal(damage.wall(0,8,0),false)
  assert.equal(activations.length,0)
  damage.dispose()
})
