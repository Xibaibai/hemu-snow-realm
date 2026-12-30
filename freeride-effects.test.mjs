import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {createRideEffects} from './freeride-effects.js'

function setup(dt=1/30){
 const scene=new Scene(),marks=[]
 const update=createRideEffects({scene,nature:{track:(...args)=>marks.push(args)}})
 const p={x:0,z:0}
 const frame=(q={},sound,dz=.5)=>{
  p.z+=dz
  update({p,q:q&&{y:8,heading:0,air:0,edge:0,land:0,speed:15,brake:0,surface:'powder',...q},dt,sound})
 }
 return {scene,marks,frame,spray:scene.getObjectByName('Board spray'),tracks:scene.getObjectByName('Board tracks')}
}
test('paired cuts follow board height and never bridge a jump, bridge, roof or teleport',()=>{
 const {frame,marks,tracks}=setup()
 frame();frame()
 assert.equal(tracks.count,2)
 const a=tracks.instanceMatrix.array
 assert.ok(a[12]*a[28]<0&&a[13]>=8&&a[13]<8.1)
 assert.ok(marks.length>0)
 const n=marks.length
 frame({air:.001});frame();frame({surface:'wood'});frame();frame({},null,18)
 assert.equal(tracks.count,2)
 assert.equal(marks.length,n)
 for(let i=0;i<180;i++)frame(null)
 assert.equal(tracks.visible,false)
})
test('ice chips are smaller, turning and braking raise spray, airborne and wood emit nothing',()=>{
 function ride(q){
  const fx=setup()
  for(let i=0;i<6;i++)fx.frame(q)
  return fx
 }
 const base=ride({}),ice=ride({surface:'ice'})
 assert.ok(base.spray.count>0)
 assert.ok(ice.spray.count>0&&ice.marks.length===0)
 const size=fx=>Math.hypot(...fx.spray.instanceMatrix.array.slice(0,3))
 assert.ok(size(ice)<size(base))
 assert.ok(ride({edge:1}).spray.count>base.spray.count)
 assert.ok(ride({brake:1}).spray.count>base.spray.count)
 assert.equal(ride({air:1}).spray.count,0)
 assert.equal(ride({surface:'wood'}).spray.count,0)
})
test('impact bursts once, even at rest, and pools stay bounded',()=>{
 const {frame,spray,tracks,scene}=setup(1/144)
 frame({land:1,speed:0})
 const count=spray.count
 assert.ok(count>=10)
 frame({land:.8,speed:0},null,0)
 assert.equal(spray.count,count)
 for(let i=0;i<400;i++)frame({brake:1,edge:1,surface:'deep'})
 for(const mesh of [spray,tracks]){
  assert.ok(mesh.count>0&&mesh.count<=mesh.instanceMatrix.count)
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
 }
 assert.equal(scene.children.length,2)
 for(let i=0;i<120;i++)frame(null)
 assert.equal(spray.visible,false)
})
test('wind uses one filtered noise loop, fades and stops on dismount',()=>{
 const {frame}=setup()
 let starts=0,stops=0,volume=0
 const connect=node=>node
 const sound={state:'running',sampleRate:8000,currentTime:1,destination:{},
  createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),
  createBufferSource:()=>({connect,start(){starts++},stop(){stops++}}),
  createGain:()=>({connect,gain:{setTargetAtTime(v){volume=v}}}),
  createBiquadFilter:()=>({connect,frequency:{setTargetAtTime(){}},Q:{}})}
 frame({speed:2},sound)
 assert.equal(starts,0)
 frame({},sound);frame({},sound)
 assert.equal(starts,1)
 assert.ok(volume>0)
 frame(null)
 assert.equal(volume,0)
 assert.equal(stops,1)
})
