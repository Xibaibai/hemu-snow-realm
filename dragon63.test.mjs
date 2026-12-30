import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync,existsSync} from 'node:fs'

const file=new URL('./dragon63.js',import.meta.url)
const source=existsSync(file)?readFileSync(file,'utf8'):''
const floorAt=(x,z)=>220+x*.29-z*.12
function simulation({blocked=false,rage=false}={}){
 const p={x:0,z:0},b={x:0,z:-6,face:0,air:0,model:{root:new T.Group()}}
 const g={open:true,zone:3,phase:'hunt',timer:.1,b,rage,guard:3}
 const impacts=[],hits=[],fx=[]
 const api={T,p,floorAt,world61:{canStand:(x,z)=>!blocked||Math.hypot(x,z)>1.5},
   D:(x,z)=>Math.hypot(x-p.x,z-p.z),
   phase34(phase,t){g.phase=phase;g.timer=t;g.warn=null;b.wind=0},
   effect(x,z,duration,fn){
     const o=new T.Group()
     o.position.set(x,floorAt(x,z),z)
     fx.push({o,duration,fn,age:0})
     return o
   },
   hurt(){hits.push(g.phase)},impactTerrain63(...args){impacts.push(args)},burst(){},say34(){}
 }
 const step=Function(...Object.keys(api),'const {PI,sin,cos,hypot,atan2,min,max,abs}=Math;\n'+source+'\nreturn typeof dragonStep63==="function" && dragonStep63')(...Object.values(api))
 assert.ok(step,'missing open-world dragon controller')
 function until(phase,dt=.025){
   for(let i=0;i<600;i++){
     g.timer-=dt
     for(const f of fx)if(f.age<f.duration)f.fn(Math.min(1,(f.age+=dt)/f.duration),dt,f.o)
     step(g,dt)
     assert.ok(Number.isFinite(b.air)&&b.air>=0)
     if(g.phase===phase)return
   }
   assert.fail('never entered '+phase)
 }
 return {until,g,p,b,impacts,hits}
}

test('dragon flies a curved path, breathes frost then lands with a melee opening',()=>{
 const {until,g,b,hits,impacts}=simulation()
 until('orbit')
 assert.ok(b.air>=4)
 const start={...b}
 until('frostAim')
 assert.ok(Math.hypot(b.x-start.x,b.z-start.z)>5)
 assert.ok(g.warn&&g.dragonHint)
 assert.deepEqual(hits,[])
 until('diveAim')
 assert.deepEqual(hits,['breath'])
 until('dazed')
 assert.deepEqual(hits,['breath','dive'])
 assert.equal(impacts.length,1)
 assert.equal(impacts[0][3],'dive')
 assert.ok(!b.air&&b.stun>=2&&g.guard===0)
 until('ascend')
})

test('warnings follow the slope and lock before the player dodges',()=>{
 const {until,g,p,b,hits}=simulation({rage:true})
 for(const phase of ['frostAim','diveAim']){
   until(phase,.033)
   const o=g.warn,vertices=o.children[0].geometry.attributes.position
   for(let i=0;i<vertices.count;i++){
     const v=o.children[0].localToWorld(new T.Vector3().fromBufferAttribute(vertices,i))
     const clearance=v.y-floorAt(v.x,v.z)
     assert.ok(clearance>0&&clearance<.3)
   }
   p.x+=6
 }
 until('dazed',.033)
 assert.deepEqual(hits,[])
 assert.ok(Math.hypot(b.x-6,b.z)<.01)
})

test('dive chooses and respects a nearby unblocked landing point',()=>{
 const {until,g,b}=simulation({blocked:true})
 until('diveAim')
 const {x,z}=g.warn.position
 assert.ok(Math.hypot(x,z)>1.5)
 until('dazed')
 assert.ok(Math.hypot(x-b.x,z-b.z)<.01)
})

test('dragon rig exposes an animated mouth, banks in flight, and folds onto the ground',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>({
   createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
 })})}
 const {makeAnimal60}=await import('./beasts.js')
 delete globalThis.document
 const rig=makeAnimal60(new T.Group(),3,-1)
 const b={x:4,z:3,face:0,hp:1,air:5,flight:'orbit',vx:5,vz:0,flash:0}
 const state={height:a=>floorAt(a.x,a.z)}
 const mouth=rig.root.getObjectByName('frostMouth63')
 assert.ok(mouth)
 rig.update(b,state,1,.016)
 const body=rig.root.children[0]
 assert.ok(Math.abs(body.rotation.z)>.15)
 const mouthY=()=>mouth.getWorldPosition(new T.Vector3()).y
 const y=mouthY()
 b.flight='breath'
 rig.update(b,state,1,.016)
 assert.ok(mouthY()<y)
 b.air=0;b.flight='dazed';b.vx=0
 rig.update(b,state,1,.016)
 assert.ok(body.position.y<-.19)
 const pitch=body.rotation.x
 b.flash=.13
 rig.update(b,state,1,.016)
 assert.ok(body.rotation.x<pitch)
 const idle={...b,flight:undefined,flash:0}
 rig.update(idle,state,1,.016)
 assert.equal(body.rotation.z,0)
 assert.ok(body.position.y>0)
 assert.equal(mouth.children[0].material.opacity,0)
})

test('zero delta cannot corrupt flight velocity or the animation rig',()=>{
 const {until,b}=simulation()
 until('orbit')
 until('orbit',0)
 assert.ok(Number.isFinite(b.vx)&&Number.isFinite(b.vz))
})
