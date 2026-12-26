import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {water} from './valley.js'
import {river} from './land.js'

function setup(){
  const scene=new T.Scene()
  const surface=water(scene,new T.Texture(),{ice:new T.Texture(),water:new T.Texture()})
  const shader={uniforms:{},vertexShader:'',fragmentShader:''}
  scene.children.at(-1).material.onBeforeCompile(shader)
  return {surface,drops:scene.getObjectByName('River · droplets'),waves:shader.uniforms.wakes.value}
}
const still={speed:0}
const splash={x:-23,z:river(-23),strength:1}

test('river impacts throw droplets that fall under gravity and have a bounded lifetime',()=>{
  const {surface,drops,waves}=setup()
  surface.impact(splash)
  surface.advance(.04,still,'high')
  assert.equal(drops.count,34)
  assert.equal(waves[0].z,.04)
  const y=()=>drops.instanceMatrix.array[13]
  const a=y()
  surface.advance(.04,still,'high')
  const b=y()
  surface.advance(.04,still,'high')
  assert.ok(Math.abs((y()-2*b+a)/.04**2+9.81)<.001)
  for(let i=0;i<250;i++)surface.advance(.016,still,'high')
  assert.equal(drops.count,0)
  assert.ok(waves.every(v=>v.z>3.55))
})

test('ice cracks without a splash and bridge hits leave the water alone',()=>{
  const {surface,drops,waves}=setup()
  surface.impact({x:0,z:river(0)})
  assert.ok(waves.every(v=>v.w===0))
  surface.impact({x:108,z:-86})
  surface.advance(.1,still,'high')
  assert.equal(waves[0].w,1)
  assert.equal(drops.count,0)
})

test('running through shallows emits ripples, travel clears them, low quality caps spray',()=>{
  const {surface,drops,waves}=setup()
  surface.advance(.02,{...splash,speed:8,y:.07,airborne:true},'low')
  assert.equal(drops.count,0)
  surface.advance(.02,{...splash,speed:8,y:.07,airborne:false},'low')
  assert.ok(drops.count>0)
  for(let i=0;i<12;i++)surface.impact(splash)
  surface.advance(.02,still,'low')
  assert.equal(drops.count,42)
  surface.reset()
  surface.advance(.02,still,'high')
  assert.equal(drops.count,0)
  assert.ok(waves.every(v=>!v.w))
})
