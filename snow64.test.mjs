import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createSnowRenderer} from './snow-render.js'
import {createNature} from './nature.js'

function prepare(touch=false){
 const world=createNature()
 const snow=createSnowRenderer(T,world,touch)
 const mat=snow.surface(new T.MeshStandardMaterial(),'ground')
 const shader={...T.ShaderLib.standard,uniforms:{}}
 mat.onBeforeCompile(shader)
 return {world,snow,shader,u:shader.uniforms}
}
test('moving and jumping update contacts independently of snow texture ticks',()=>{
 const {snow,u}=prepare()
 const p={x:7,z:1},b={x:12,z:0,hp:5}
 snow.contacts(p,{b},[],[],[],false,2)
 assert.equal(u.snowContactCount.value,2)
 const [hero,boss]=u.snowContacts.value
 assert.ok(boss.z<hero.z)
 const strength=hero.w
 p.carve={air:1.5}
 p.x=8
 snow.contacts(p,{b},[],[],[],false,0)
 assert.equal(hero.x,8)
 assert.ok(hero.w<strength)
 assert.equal(u.snowSun.value,0)
})
test('contacts skip hidden rigs and do not double count borrowed battle models',()=>{
 const {snow,u}=prepare(true)
 const p={x:0,z:0},b={x:1,z:1,hp:1},hidden={...b,model:{root:{visible:false}}}
 snow.contacts(p,null,[],[b,hidden],[{...b,x:100}],true,2)
 assert.equal(u.snowContactCount.value,1)
 snow.contacts(p,{b},[{...b,hp:0}], [b],[b],false,2)
 assert.equal(u.snowContactCount.value,2)
 snow.contacts(p,null,[],Array(14).fill(b),[],false,2)
 assert.equal(u.snowContactCount.value,5)
})
test('weather and track data drive the terrain shader on both quality settings',()=>{
 for(const touch of [true,false]){
  const {world,snow,u,shader}=prepare(touch)
  world.track(0,0)
  snow.update(0,0)
  assert.ok(u.snowField.value.image.data[3]>180)
  assert.match(shader.fragmentShader,/snowContacts\[i\]/)
  assert.match(shader.fragmentShader,/snowGlint/)
  assert.match(shader.fragmentShader,/powderRim/)
  assert.match(shader.vertexShader,/snowAtWorld/)
 }
})
test('roads and plaza share contacts and preserve existing material hooks',()=>{
 const {snow,u}=prepare()
 for(const road of [true,false]){
  const mat=road?new T.MeshLambertMaterial():new T.MeshStandardMaterial()
  const shader={...(road?T.ShaderLib.lambert:T.ShaderLib.standard),uniforms:{}}
  mat.onBeforeCompile=s=>{s.uniforms.cover={value:1}}
  const receiver=snow.surface(mat,road?'road':'plaza')
  assert.equal(receiver===mat,!road)
  receiver.onBeforeCompile(shader)
  assert.equal(shader.uniforms.cover.value,1)
  assert.equal(shader.uniforms.snowContacts,u.snowContacts)
  const source=shader.fragmentShader
  assert.ok(source.indexOf('vec3 outgoingLight')<source.indexOf('float occlusion64'))
  assert.ok(source.indexOf('float occlusion64')<source.indexOf('#include <opaque_fragment>'))
  assert.doesNotMatch(source,/driftNoise/)
 }
})
