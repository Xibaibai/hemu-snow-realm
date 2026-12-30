import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const src=new URL('tactics63.js',import.meta.url)
const actor=(x,z,index=0)=>({x,z,index,hp:20,delay:0,stun:0,air:0})
function arena(opts={}){
 const p=actor(0,0),g={zone:0,b:actor(-8,0),phase:'hunt',open:true,ice:[]}
 const hits=[],fx=[]
 const ctx={g,p,hits,fx,now:0,animals:[],D:(x,z)=>Math.hypot(x-p.x,z-p.z),
  floorAt:()=>0,waterDepth:()=>0,frozen42:()=>false,onIce:()=>false,
  world61:{canStand:()=>true},hurt:n=>hits.push(n),
  effect:(x,z,time,fn)=>{fx.push(fn);return {}},danger60(){},groundWarning63(){},mesh(){return {position:{set(){}}}},
  T:{MeshBasicMaterial:class{}},zoneTint60:[],gem:{},...opts}
 vm.runInNewContext(readFileSync(src,'utf8'),ctx)
 assert.equal(typeof ctx.advanceFoe63,'function')
 return ctx
}
test('movement stops before a thin wall, a cliff or deep water',()=>{
 for(const opts of [{world61:{canStand:(x,z,y,r)=>Math.abs(x-2)>r}},
  {floorAt:x=>x>=2?3:0},{waterDepth:x=>x>=2?1:0}]){
  const c=arena(opts),a=actor(0,0)
  assert.ok(c.advanceFoe63(a,5,0))
  assert.ok(a.x>0&&a.x<2)
  assert.equal(c.advanceFoe63(a,0,0),false)
 }
})
test('nearby open ground and detour around a tree',()=>{
 const canStand=(x,z,y,r)=>Math.hypot(x+4,z)>1+r
 const c=arena({world61:{canStand}}),b=c.g.b
 const [x,z]=c.seekOpen63(-4,0,.8)
 assert.ok(canStand(x,z,0,.8))
 for(let i=0;i<240;i++){
  c.huntBoss63(c.g,1/60)
  assert.ok(canStand(b.x,b.z,0,.5))
 }
 assert.ok(c.D(b.x,b.z)<3.2)
})
test('boss hunts only while active, wolf closes faster and ice changes pace',()=>{
 function run(zone,ice=false,phase='hunt',stun=0){
  const c=arena({frozen42:()=>ice}),b=c.g.b
  Object.assign(c.g,{zone,phase});b.stun=stun
  c.huntBoss63(c.g,.1)
  return b.x+8
 }
 assert.equal(run(0,false,'charge'),0)
 assert.equal(run(0,false,'hunt',1),0)
 assert.ok(run(0)>run(1))
 assert.ok(run(0,true)<run(0))
})
test('minions split left and right, dodge a charge, and retreat after striking',()=>{
 const c=arena(),a=actor(-6,0),b=actor(-6,0,1)
 c.animals.push(a,b)
 for(const m of c.animals)c.minion63(c.g,m,.1)
 assert.ok(a.z*b.z<0)
 Object.assign(a,actor(-2.5,0));c.p.action={charging:true}
 c.minion63(c.g,a,.1)
 assert.ok(Math.abs(a.z)>.1)
 const m=actor(-1.3,0)
 c.p.action=null
 c.minion63(c.g,m,.1)
 c.minion63(c.g,m,.1)
 assert.deepEqual(c.hits,[6])
 assert.ok(m.x< -1.3)
})
test('stunned minions cannot strike and terrain blocks melee',()=>{
 for(const stun of [1,0]){
  const c=arena({floorAt:x=>!stun&&x<0?3:0}),a=actor(-1,0)
  a.stun=stun
  c.minion63(c.g,a,.1)
  assert.deepEqual(c.hits,[])
 }
})
test('ranged attack locks ground position and allows escape',()=>{
 for(const move of [0,4]){
  const c=arena(),m=actor(-5,0,1)
  c.g.zone=1;c.minion63(c.g,m,.1)
  assert.equal(c.fx.length,1)
  c.p.x=move;c.fx[0](1,.1,{})
  assert.deepEqual(c.hits,move?[]:[8])
 }
})
test('a heavy boss can pass a centered trunk without a flanking bias',()=>{
 const c=arena({world61:{canStand:(x,z,y,r)=>Math.hypot(x+4,z)>1+r}})
 c.g.zone=2
 for(let i=0;i<300;i++)c.huntBoss63(c.g,1/60)
 assert.ok(c.D(c.g.b.x,c.g.b.z)<3.2)
})
test('ranged minions back away when cornered and place a warning on terrain before firing',()=>{
 let warnings=0
 const c=arena({groundWarning63:()=>warnings++}),m=actor(-2,0,1)
 c.g.zone=3
 c.minion63(c.g,m,.1)
 assert.ok(m.x< -2)
 assert.equal(c.fx.length,0)
 m.x=-5
 c.minion63(c.g,m,.1)
 assert.equal(warnings,1)
})
