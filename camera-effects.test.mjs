import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {createNature} from './nature.js'
import {createFollowCamera} from './follow-camera.js'
import {createMovementEffects} from './movement-effects.js'

function rig(){
 const p={x:0,z:0,vx:0,vz:0,motion:{state:'idle',impact:0,age:0,y:0,grounded:true,vy:0,surface:'snow'}}
 const cam=new PerspectiveCamera(34,1.6,.15,250),focus=new Vector3(0,2.8,0)
 const world={wall:Infinity,intersects(x,z,y,r){return z+r>=this.wall&&z-r<=this.wall+2&&y-r<9}}
 const follow=createFollowCamera({cam,focus,world})
 function frame(zoom=26,active=true){
  cam.position.set(0,11,22)
  return follow({dt:1/60,p,angle:0,pitch:.4,zoom,active,shake:0})
 }
 return {cam,p,world,frame,focus}
}
test('camera zooms before solid walls and eases back out; pinch remains responsive',()=>{
 const {cam,world,frame,focus}=rig()
 frame()
 const open=cam.position.z
 world.wall=5;frame()
 const close=cam.position.z
 assert(close>0&&close<5)
 frame(16)
 assert(cam.position.z<close)
 world.wall=Infinity
 frame()
 assert(cam.position.z<open)
 for(let i=0;i<90;i++)frame()
 assert(Math.abs(open-cam.position.z)<.15)
 assert.deepEqual(focus.toArray(),[0,2.8,0])
})
test('sprinting widens the view and releasing the camera preserves other modes',()=>{
 const {cam,p,frame,focus}=rig()
 p.motion.state='sprint';p.vz=-8.2
 for(let i=0;i<60;i++)frame()
 assert(cam.fov>36)
 for(let i=0;i<90;i++)assert.equal(frame(20,false),focus)
 assert.deepEqual(cam.position.toArray(),[0,11,22])
 assert(Math.abs(cam.fov-34)<.03)
})
test('snow prints and rolling furrows stop at jumps, teleports and hard surfaces',()=>{
 const {p}=rig(),scene=new Scene(),nature=createNature(),climate={prints:0}
 const fx=createMovementEffects({scene,nature,climate})
 let now=0
 const tick=()=>fx({p,now:now+=.05,dt:.05,windX:1,windZ:0})
 tick()
 p.motion.state='run';p.vz=5
 for(let i=0;i<20;i++){p.z+=.25;tick()}
 assert(climate.prints>=4)
 const saved=climate.prints
 p.motion.grounded=false;p.motion.state='jump'
 for(let i=0;i<10;i++){p.z+=.25;tick()}
 p.motion.grounded=true;p.motion.state='walk';p.motion.surface='rock'
 for(let i=0;i<10;i++){p.z+=.25;tick()}
 p.motion.surface='snow';p.z+=30;tick()
 assert.equal(saved,climate.prints)
 p.motion.state='roll'
 for(let i=0;i<7;i++){p.z+=.25;tick()}
 assert(nature.trackAt(p.x,p.z-.4)>.5)
 assert.equal(nature.trackAt(0,6),0)
 assert.equal(nature.trackAt(0,9),0)
})
test('heavy snow impacts emit a single bounded burst with a deeper imprint',()=>{
 const {p}=rig(),scene=new Scene(),nature=createNature(),climate={prints:0}
 const fx=createMovementEffects({scene,nature,climate})
 p.motion.state='slam';p.motion.impact=12
 fx({p,dt:.016,now:0})
 assert(nature.trackAt(0,0)>.9)
 const spray=scene.children.find(a=>a.isInstancedMesh)
 assert(spray.visible&&spray.count>10)
 for(let i=0;i<50;i++){p.motion.age+=.05;fx({p,dt:.05,now:p.motion.age})}
 assert(!spray.visible)
})
test('six footstep surfaces synthesize different samples, reusing the unlocked context',()=>{
 const {p}=rig(),scene=new Scene(),nature=createNature()
 const fx=createMovementEffects({scene,nature})
 const buffers=[],sounds=[]
 const sound={
  state:'running',sampleRate:44100,currentTime:0,
  createBuffer(channels,n){
   const data=new Float32Array(n)
   buffers.push(data)
   return {getChannelData:()=>data}
  },
  createBufferSource(){return {playbackRate:{},connect:g=>g,start(){sounds.push(this.buffer)}}},
  createGain(){return {gain:{},connect(){}}}
 }
 p.motion.state='run';p.vz=5
 fx({p,dt:.05,sound})
 for(const surface of ['snow','powder','ice','wood','water','rock','snow']){
  p.motion.surface=surface
  for(let i=0;i<4;i++){
   p.z+=.25;sound.currentTime+=.05
   fx({p,dt:.05,sound})
  }
 }
 assert.equal(buffers.length,6)
 assert.equal(new Set(buffers.map(b=>b[400])).size,6)
 assert(buffers.every(b=>b.every(n=>Number.isFinite(n)&&Math.abs(n)<=1)))
 assert.equal(sounds[0],sounds.at(-1))
})
