import test from 'node:test'
import assert from 'node:assert/strict'
import {createCollisionWorld} from './collision-world.js'
import {createVillagePhysics} from './village-physics.js'
import * as T from 'three'

const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`)
const make=(walls,extras={})=>createCollisionWorld({
 walls,models:[],buildings:[],floorAt:()=>0,inWorld:(x,z)=>Math.abs(x)<100&&Math.abs(z)<100,...extras
})
const crate={x:0,z:0,w:1,d:1,angle:0,kind:'crate',top:1.2}
test('destroyed props release the same collision, camera and ledge queries',()=>{
 const block={...crate},w=make([block])
 assert.equal(w.canStand(0,0,0),false)
 assert.ok(w.ledge(0,-2,0,0,1))
 block.broken=true
 assert.equal(w.canStand(0,0,0),true)
 assert.equal(w.intersects(0,0,.5),false)
 assert.equal(w.sample(0,0).kind,'ground')
 assert.equal(w.ledge(0,-2,0,0,1),null)
})
test('capsule clears a rounded corner and keeps support until its last point leaves',()=>{
 const w=make([crate])
 assert.equal(w.canStand(1.2,1.2,0),true)
 assert.equal(w.canStand(1.16,1.16,0),false)
 assert.equal(w.canStand(0,0,1.17),true)
 assert.equal(w.canStand(0,0,1.15),false)
 assert.equal(w.canStand(-101,0,0),false)
 assert.equal(w.support(1.2,0,1.2,.24).object,crate)
 assert.equal(w.support(1.25,0,1.2,.24).kind,'ground')
 assert.equal(w.canStand(1.25,0,.98),true)
})
test('a rotated fence returns a ledge on the correct outward plane',()=>{
 const fence={...crate,x:12,z:-12,angle:Math.PI/4,d:.08,kind:'fence'}
 const w=make([fence])
 const a=Math.SQRT1_2
 const edge=w.ledge(12+a,-12+a,0,-a,-a)
 approx(edge.x,12+.08*a);approx(edge.z,-12+.08*a)
 approx(edge.nx,a);approx(edge.nz,a)
 assert.equal(edge.kind,'fence')
 assert.equal(w.ledge(12+a,-12+a,0,a,a),null)
 assert.equal(w.ledge(12+a,-12+a,0,-a,-a,.5),null)
})
test('roof underside allows sheltered walking, crest and eaves have different heights',()=>{
 const house={name:'cabin',x:0,z:0,w:6.2,d:8,angle:0,top:5.2,p:{position:{y:1.1}}}
 const w=make([{x:0,z:0,w:3.39,d:4.39,angle:0}],{models:[house]})
 const ridge=w.sample(0,0),rim=w.sample(3.55,0)
 assert.equal(ridge.kind,'roof')
 assert.ok(ridge.y-rim.y>2)
 assert.equal(w.support(3.55,0,1.1,.24).kind,'ground')
 assert.equal(w.canStand(3.55,0,1.1),true)
 assert.equal(w.canStand(3.55,0,rim.y-1),false)
 assert.equal(w.canStand(3.55,0,rim.y),true)
 assert.equal(w.canStand(3.2,0,1.1),false)
 const edge=w.ledge(4,0,1,-1,0)
 approx(edge.x,3.64);approx(edge.nx,1)
 assert.equal(w.intersects(3.55,0,rim.y-.15,.05),true)
 assert.equal(w.intersects(3.55,0,2,.05),false)
})
test('concave landmark footprint keeps courtyard empty',()=>{
 const b={x:0,z:0,angle:0,w:2.14,d:2.14,info:{name:'禾木山庄餐厅'},outline:[[-2,-2],[2,-2],[2,0],[0,0],[0,2],[-2,2]]}
 const w=make([b],{buildings:[b]})
 assert.equal(w.obstacle(1,1),null)
 assert.equal(w.sample(-1,1).kind,'roof')
 assert.equal(w.canStand(.15,1,0),false)
 const edge=w.ledge(1,1,2,-1,0)
 approx(edge.x,0);approx(edge.nx,1)
})
test('crate rows follow individual stacks, not the highest barrel',()=>{
 const w=make([{x:.94,z:0,w:1.63,d:.72,angle:0,cargo:4}])
 assert.ok(w.sample(0,0).y>2.2)
 assert.ok(w.sample(1.02,0).y<1.2)
 assert.equal(w.sample(2.04,0).kind,'crate')
})
test('moving gate changes contact, leaving free space above it',()=>{
 let closed=true
 const villagePhysics={gateAt:()=>closed?{top:1.4}:null}
 const w=make([],{villagePhysics})
 assert.equal(w.canStand(0,0,0),false)
 assert.equal(w.canStand(0,0,1.42),true)
 assert.equal(w.support(0,0,1.42).kind,'fence')
 closed=false
 assert.equal(w.canStand(0,0,0),true)
})
test('the gate probe follows the current hinge rather than the open/closed target',()=>{
 const house={name:'cabin',x:0,z:0,w:6.2,d:8,angle:0,top:5.2,p:{position:{y:0}},fade:1}
 const scene=new T.Scene()
 const gates=createVillagePhysics(T,scene,[house],[])
 const w=make([],{villagePhysics:gates})
 assert.equal(w.canStand(0,5.31,0),false)
 // Open from the side, out of the swing arc.
 const p={x:1.78,z:5.8}
 assert.ok(gates.interact(p))
 assert.equal(w.canStand(0,5.31,0),false)
 for(let i=0;i<180;i++)gates.update(1/60,{air:{windX:0,windZ:0}},p)
 assert.equal(w.canStand(0,5.31,0),true)
 assert.equal(w.canStand(-1.02,6.4,0),false)
})
test('market practice lane has a reachable inn eave, traversable pitched roof and next cabin',()=>{
 const inn={name:'inn',x:-10,z:7.8,angle:1.84,w:5.9,d:5.6,top:4.8+5.9*.32,p:{position:{y:0}}}
 const cabin={name:'cabin',x:-11,z:-.9,angle:1.39,w:6.2,d:5.6,top:4.8+6.2*.32,p:{position:{y:0}}}
 const models=[inn,cabin]
 const stack={...crate,x:-10,z:13.16,w:.83,d:.73,top:2.24}
 const walls=[stack,...models.map(({x,z})=>({x,z}))]
 const w=make(walls,{models,grid:new Map([[8,walls]]),cell:()=>8})
 const edge=w.ledge(-10,12.35,4,0,-1)
 assert.equal(edge.object,inn)
 assert.ok(edge.y>4.6&&edge.y<4.8)
 assert.ok(edge.nz>.9)
 const top=w.sample(-10,7.8)
 assert.ok(top.y>edge.y+2)
 let y=edge.y
 for(let z=11.22;z>4.4;z-=.05){
  const floor=w.support(-10,z,y+.23,.24)
  assert.equal(floor.object,inn)
  assert.ok(w.canStand(-10,z,floor.y,.24))
  y=floor.y
 }
 assert.equal(w.sample(-10,-.9).object,cabin)
})
test('ridge orientation follows the transverse shop roof and instances retain their terrain origin',()=>{
 const b={x:-20,z:0,w:4.14,d:3.14,h:1,kind:3,angle:0,matrix:new T.Matrix4().makeTranslation(-20,3,0)}
 const w=make([b],{buildings:[b]})
 const ridge=w.sample(-20,0)
 assert.ok(ridge.y>9)
 approx(ridge.y,w.sample(-17,0).y)
 assert.ok(ridge.y-w.sample(-20,2.9).y>2)
})
