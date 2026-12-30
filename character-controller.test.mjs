import assert from 'node:assert/strict'
import test from 'node:test'
import {createController} from './character-controller.js'
function setup(h=0,kind='crate'){
 const player={x:0,z:0,face:0,vx:0,vz:0}
 const object={kind}
 const sample=(x,z,r=0)=>z+r>=1&&z-r<=3&&h?{y:h,kind,object}:{y:0,kind:'ground',object:null}
 const world={sample,canStand(x,z,y,r=.24){return sample(x,z,r).y<=y+.04},
  support(x,z,y,r=0){const a=sample(x,z,r);return a.y<=y+.04?a:sample(x,0)},
  ledge(x,z,y,dx,dz,range){return h&&dz>.9&&z<1&&z+range>=1?{x,z:1,nx:0,nz:-1,y:h,kind,object}:null}}
 const actor=createController({p:player,world,floorAt:()=>0})
 const input={dx:0,dz:0,running:false,held:false,grip:19,speed:1,depth:0,water:0,icy:false}
 const tick=(n,hz=60)=>{for(let i=0;i<n;i++)actor.step(1/hz,input)}
 tick(1)
 return {actor,p:player,tick,input}
}
test('held jump rises higher, preserves momentum and lands consistently',()=>{
 const heights=[]
 for(const held of [false,true])for(const hz of [20,60,120]){
  const {actor,tick,p,input}=setup()
  input.dz=1;input.running=true;tick(hz)
  input.held=held;actor.press(' ');let peak=0
  for(let f=0;f<hz*2;f++){tick(1,hz);peak=Math.max(peak,p.motion.y)}
  heights.push(peak)
  assert(p.motion.grounded&&p.z>12)
 }
 assert(heights[0]>.79&&heights[3]>1.93)
 assert(heights[3]>heights[0]+.7)
 assert(Math.abs(heights[3]-heights[5])<.035)
})
test('wall stops a sprint, roll cannot tunnel through it',()=>{
 const {actor,p,input,tick}=setup(8,'wall')
 input.dz=1;input.running=true;tick(45)
 assert(p.z<=.8)
 actor.press('control');tick(40)
 assert(p.z<1&&p.motion.y===0)
})
test('hang, shimmy, pull up, cross roof and absorb a fall',()=>{
 const {actor,p,input,tick}=setup(3.6,'roof')
 input.held=true;actor.press(' ');tick(22)
 assert(actor.interact());tick(10)
 assert.equal(p.motion.state,'hang')
 input.side=1;tick(12);assert(p.x<-.1)
 assert(actor.interact());input.side=0;tick(55)
 assert.equal(p.motion.y,3.6)
 assert(p.motion.grounded)
 input.dz=1
 const states=new Set()
 for(let i=0;i<110;i++){tick(1);states.add(p.motion.state)}
 assert(states.has('fall')&&states.has('roll'))
 assert.equal(p.motion.y,0)
})
test('letting go cannot immediately recatch; special modes remove the walking pose',()=>{
 const {actor,p,input,tick}=setup(2,'roof')
 assert(actor.interact());tick(5)
 actor.press('x');tick(38)
 assert(p.motion.grounded&&p.motion.y===0)
 actor.reset();assert.equal(p.motion,null)
})
test('7m impact recovers without killing the player; powder softens a shorter fall',()=>{
 for(const [h,depth,expected] of [[8,.03,'slam'],[4.3,.4,'roll']]){
  const {p,tick,input,actor}=setup(h,'roof')
  p.z=2;actor.reset();input.depth=depth;input.dz=1
  actor.place(h)
  let states=new Set()
  for(let i=0;i<250;i++){tick(1);states.add(p.motion.state)}
  assert(states.has(expected));assert.equal(p.motion.y,0)
  assert(p.motion.grounded&&p.z>5)
 }
})
