import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {height} from './land.js'
import {canDamageSnow,createTerrainDestruction} from './terrain-destruction.js'
import {createAdventure} from './adventure.js'

test('snow damage excludes water, bridges, houses and out-of-bounds positions',()=>{
  assert.equal(canDamageSnow(0,40),true)
  for(const [x,z] of [[0,5],[-10,44],[65,5],[108,-86],[500,0],[NaN,0]]){
    assert.equal(canDamageSnow(x,z),false)
  }
})

test('impacts deform the shared height field and persist until reset',()=>{
  const scene=new T.Scene(),damage=createTerrainDestruction(scene)
  assert.equal(damage.offset(0,40),0)
  assert.equal(damage.impact({kind:'fire',x:0,z:40}),true)
  assert.ok(damage.offset(0,40)<-.35)
  assert.ok(Math.abs(damage.sampleHeight(0,40)-height(0,40)-damage.offset(0,40))<1e-8)
  const center=damage.offset(0,40)
  damage.update(1/60)
  assert.ok(scene.children[0].count>0)
  for(let i=0;i<100;i++)damage.update(1/60)
  assert.equal(scene.children[0].count,0)
  assert.equal(damage.offset(0,40),center)
  assert.equal(damage.impact({kind:'fire',x:0,z:5}),false)
  assert.equal(damage.impact({kind:'unknown',x:0,z:40}),false)
  damage.reset()
  assert.equal(damage.offset(0,40),0)
  assert.equal(scene.children[0].count,0)
  damage.dispose()
  assert.equal(scene.children.length,0)
})

test('snow shader retains its original hook and gains displacement and cracks',()=>{
  const damage=createTerrainDestruction(new T.Scene())
  const material=new T.MeshStandardMaterial()
  let called=false
  material.onBeforeCompile=()=>{called=true}
  damage.attach(material)
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',
    fragmentShader:'#include <color_fragment>\n#include <normal_fragment_maps>'}
  material.onBeforeCompile(shader)
  assert.ok(called&&shader.uniforms.damageField.value.isDataTexture)
  assert.match(shader.vertexShader,/transformed.y\+=/)
  assert.match(shader.fragmentShader,/scar.b/)
  assert.match(shader.fragmentShader,/normal=normalize/)
  damage.dispose()
})

test('combat impacts change the ground followed by the player',()=>{
  const damage=createTerrainDestruction(new T.Scene())
  const game=createAdventure((type,data)=>{
    if(type==='terrainImpact')damage.impact(data)
  },null,damage.sampleHeight)
  const step=(n,z=0)=>{
    for(let i=0;i<n;i++)game.step(1/60,{x:0,z,yaw:0,attack:false})
  }
  game.cast('fire');step(65)
  assert.ok(damage.offset(0,46)<-.25)
  step(60,-1)
  const p=game.player
  assert.ok(Math.abs(p.y-damage.sampleHeight(p.x,p.z))<1e-6)
  assert.ok(p.y<height(p.x,p.z)-.2)
  damage.dispose()
})

test('fracture meshes are bounded, grounded and reset with saturating impacts',()=>{
  const scene=new T.Scene(),damage=createTerrainDestruction(scene)
  damage.impact({kind:'fire',x:0,z:40})
  const first=damage.offset(0,40)
  for(let i=0;i<12;i++)damage.impact({kind:'fire',x:0,z:40})
  assert.ok(damage.offset(0,40)<first)
  assert.ok(damage.offset(0,40)>=-.55)
  assert.equal(scene.children.length,2,'Repeated strikes share a fracture mesh')
  const mesh=scene.children[1],pos=mesh.geometry.getAttribute('position')
  assert.ok(pos.count>100)
  for(let i=0;i<pos.count;i++){
    assert.ok(Number.isFinite(pos.getY(i)))
  }
  for(let i=0;i<30;i++)damage.impact({kind:'wolf',x:-90+i*6,z:70})
  assert.ok(scene.children.length<=19,'Fracture meshes have a fixed upper bound')
  damage.reset()
  assert.equal(scene.children.length,1)
  damage.dispose()
  assert.equal(scene.children.length,0)
})
