import test from 'node:test'
import assert from 'node:assert/strict'
import {createLocomotion} from './animation-controller.js'
import {footIK} from './foot-ik.js'
import clips from './motion-art/poses.json' with {type:'json'}

test('every Blender movement contains 43 frames on the original 20-channel rig',()=>{
 assert.equal(Object.keys(clips).length,26)
 for(const frames of Object.values(clips)){
  assert.equal(frames.length,43)
  for(const frame of frames)assert(frame.length===20&&frame.every(Number.isInteger))
 }
})

test('stride loops, action transitions and return from combat remain finite',()=>{
 const play=createLocomotion()
 for(const state of ['idle','walk','run','sprint','brake','turn','jump','fall','hang','shimmy','climb','vault','land','roll','slam','recover','slide','bump']){
  const motion={state,age:0,duration:.8,turn:-1,side:1,handY:1.52,handZ:.36,slope:.08}
  for(let i=0;i<60;i++){
   motion.age=i/60
   const pose=play(motion,.016,i*.14,Math.sin(i*.04),1)
   assert(pose.every(Number.isFinite),state)
   if(state==='hang'&&i>16)assert(Math.abs(pose[6]*.95-1.52)<.03)
  }
 }
 play(null,.016,0,0,0)
 assert(Math.abs(play({state:'idle',age:0},.016,0,0,0)[0]-.55)<.03)
})

test('two sole heights, pitch and bank follow terrain without stretching over a ledge',()=>{
 const pose=clips.idle[0].map(n=>n/1000)
 const bank=(x,z)=>.4*x+.2*z
 const solved=footIK(bank,0,0,0,0,pose)
 assert(solved.left.y<0&&solved.right.y>0)
 assert(solved.left.pitch<0&&solved.left.bank>0)
 const edge=footIK(x=>x<0?4:0,0,0,0,0,pose)
 assert.equal(edge.left.y,0)
 assert.equal(edge.right.y,0)
})
