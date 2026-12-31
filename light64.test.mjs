import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import * as light from './light64.js'

test('sunrise and sunset share a warm rim, with cool midday and moonlit nights',()=>{
 const sample=(h,s=0)=>light.lightPhase(h,s,new T.Vector4())
 assert.ok(sample(8).x>.85 && sample(17).x>.85)
 assert.equal(sample(13).x,0)
 assert.equal(sample(13).y,0)
 assert.equal(sample(22).y,1)
 assert.deepEqual(sample(0),sample(24))
 assert.equal(sample(8,1).x,0)
 assert.equal(sample(22,1).z,0)
 for(let i=0;i<240;i++){
  const a=sample(i/10),b=sample(i/10+.001)
  assert.ok(a.toArray().every(v=>v>=0 && v<=1))
  assert.ok(a.sub(b).length()<.01)
 }
})

test('mountain sky preserves the water panorama and follows live lighting uniforms',()=>{
 const mat=new T.MeshBasicMaterial({map:new T.Texture()})
 const map=mat.map,phase=new T.Vector4(),fog=new T.Color(),atmosphere={time:{value:0},sun:{value:new T.Vector3()},snow:{value:0}}
 light.installMountainSky(mat,phase,fog,atmosphere)
 const sh={...T.ShaderLib.basic,uniforms:{}}
 mat.onBeforeCompile(sh)
 assert.equal(mat.map,map)
 assert.equal(sh.uniforms.skyPhase.value,phase)
 assert.equal(sh.uniforms.skyFog.value,fog)
 assert.equal(sh.uniforms.skySun,atmosphere.sun)
 assert.ok(sh.fragmentShader.includes('skyPhase') && !sh.fragmentShader.includes('#include <map_fragment>'))
})
