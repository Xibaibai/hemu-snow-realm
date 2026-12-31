import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {existsSync,readFileSync} from 'node:fs'

function read(name){
 const f=new URL('./'+name+'.js',import.meta.url)
 return existsSync(f)?readFileSync(f,'utf8'):''
}
function duel(zone,dist=3){
 const p={x:0,z:dist,air:0},b={x:0,z:0,hp:100,air:0,stun:0,model:{root:new T.Group()}}
 const g={phase:'hunt',open:true,timer:1.45,n:0,stage:1,zone,b,fx:[]},hits=[],impacts=[]
 function group(parent,x=0,y=0,z=0){
  const o=new T.Group();o.position.set(x,y,z);parent?.add(o);return o
 }
 const api={T,p,animals:[],villageRide60:null,gem:new T.OctahedronGeometry(),group,
  mesh(parent,geo,mat,x,y,z){const o=new T.Mesh(geo,mat);parent.add(o);o.position.set(x,y,z);return o},
  world61:{canStand:(x,z)=>z<(g.wall??Infinity)},floorAt:()=>0,waterDepth:()=>0,
  D:(x,z)=>Math.hypot(p.x-x,p.z-z),frozen42:()=>false,onIce:()=>false,
  effect(x,z,duration,fn){const o=group(null,x,0,z);g.fx.push({o,duration,fn});return o},
  phase34(phase,t){g.phase=phase;g.timer=t;g.warn=null;b.wind=0},
  burst(){},groundWarning63(){},ring34:group,box:group,chime(){},addIce(){},pillarCrash:()=>false,
  impactTerrain63(...args){impacts.push(args)},hurt(n){hits.push(n);return !g.block},
  limit:(n,a,b)=>Math.max(a,Math.min(n,b)),discard(){}
 }
 const code=['const {PI,min,max,hypot,sin,cos,atan2,abs}=Math,A=PI/2',read('combat60'),read('tactics63'),read('dragon63'),read('boss64'),
 'return typeof bossStep64==="function"&&{bossStep64,cancelBoss64,startMove64,chooseMove64}'].join('\n')
 const ai=Function(...Object.keys(api),code)(...Object.values(api))
 assert.ok(ai,'missing boss controller')
 function wait(time){
  for(let i=0;i<Math.round(time*50);i++){
   const {x,z}=b
   b.vx=b.vz=0;b.stun=Math.max(0,b.stun-.02);g.timer-=.02;ai.bossStep64(g,.02)
   assert.ok(Math.hypot(b.x-x,b.z-z)<1.6,'position discontinuity '+b.move64)
   assert.ok(b.progress64>=0&&b.progress64<=1)
  }
 }
 return {p,b,g,hits,impacts,wait,start:m=>ai.startMove64(g,m),pick:()=>ai.chooseMove64(g),cancel:()=>ai.cancelBoss64(g)}
}

test('first attacks preserve open world encounter timing and land on stationary targets',()=>{
 for(const [zone,phase] of ['special','special','sweep','ascend'].entries()){
  const {g,hits,wait,impacts}=duel(zone,[9,8,3,6][zone])
  wait(1.56);assert.equal(g.phase,phase);assert.equal(hits.length,0)
  wait(zone===3?7:2.1);assert.ok(hits.length,phase)
  if(zone===1)assert.equal(impacts[0][3],'quake')
 }
})
test('a warning locks orientation, a player behind the boss escapes',()=>{
 const {g,p,start,wait,hits}=duel(2)
 start('claw');assert.ok(g.warn&&g.hint64);p.z=-2;wait(1)
 assert.deepEqual(hits,[])
})
test('charge cannot pass through a wall, interruption cancels follow-ups',()=>{
 const {b,g,start,wait,hits,cancel}=duel(2,10)
 g.wall=4;start('rush');wait(1.8)
 assert.ok(b.z>0&&b.z<4);assert.deepEqual(hits,[])
 g.phase='dazed';g.timer=1.6;cancel();wait(1)
 assert.equal(g.phase,'dazed');assert.ok(!b.move64&&!g.warn&&!g.dragonHint)
 wait(.64);assert.equal(g.phase,'hunt')
})
test('charged attacks provoke a wolf dodge, rage unlocks a melee combo',()=>{
 const {g,p,pick}=duel(0,2)
 g.n=1;p.action={charging:true};assert.equal(pick(),'sidestep')
 p.action=null;g.rage=true;g.stage=3;assert.equal(pick(),'frenzy')
})
test('grab pulls only on real damage',()=>{
 for(const block of [false,true]){
  const {g,p,b,start,wait}=duel(3)
  g.block=block;start('grab');wait(1.2)
  assert.equal(g.kz<0,!block)
  assert.equal(p.air>0,!block)
  assert.equal(b.air>0,!block)
  wait(1.2);assert.equal(b.air,0)
 }
})
test('the dragon alternates its air cycle with grounded attacks',()=>{
 const {b,g,wait}=duel(3,6)
 wait(10.45);assert.equal(g.phase,'dazed')
 wait(4.5);assert.equal(b.air,0);assert.ok(b.move64&&!g.dragonHint)
})

test('each ground attack damages a target inside the warning after windup',()=>{
 const rosters=[
  'claw bite tail charge leap howl frenzy',
  'tusk trunk stomp slam charge bash quake rock',
  'horn head claw slam spin rush fissure frenzy',
  'claw bite tail wing frost ice grab storm'
 ]
 for(const [zone,list] of rosters.entries())for(const id of list.split(' ')){
  const {g,b,hits,start,wait}=duel(zone,id==='quake'?6:3)
  start(id)
  assert.ok(g.warn&&g.hint64,id)
  assert.equal(b.move64,id)
  wait(g.timer-.06)
  assert.deepEqual(hits,[],id)
  wait(.32)
  assert.equal(hits.length,1,id)
 }
})
test('sidestep leads into a bite, three leaps relock once per jump',()=>{
 const {b,g,p,start,wait,hits}=duel(0)
 start('sidestep');wait(.74)
 assert.equal(b.move64,'bite');assert.ok(b.x>2);assert.deepEqual(hits,[])
 start('leap');wait(.86);p.x+=4
 wait(.9);assert.ok(b.x>3.7);assert.equal(hits.length,2)
 wait(.94);assert.equal(hits.length,3);assert.equal(g.chain64.length,0)
})
test('a return rush never rewinds the same animation before relocking',()=>{
 const {g,b,start,wait}=duel(2,7)
 start('rush')
 for(let i=0;i<110;i++){
  const u=b.progress64
  wait(.02)
  if(!g.chain64.length)break
  assert.ok(b.progress64>=u,g.phase+' '+u+' -> '+b.progress64)
 }
 assert.ok(Math.cos(b.face)<0)
})
test('a roll away from a locked projectile and a jump over a ground crack avoid damage',()=>{
 for(const [zone,id] of [[1,'rock'],[2,'fissure'],[3,'ice']]){
  const {g,p,start,wait,hits}=duel(zone,9)
  start(id)
  if(id==='fissure')p.air=1
  else p.x=5
  wait(g.timer+.1);assert.deepEqual(hits,[])
 }
})


test('a blocked leap cannot damage someone outside the marked landing zone',()=>{
 const {g,p,hits,start,wait}=duel(0,8)
 g.wall=3;start('leap');p.z=2
 wait(.9)
 assert.deepEqual(hits,[])
})
test('a distant wolf chases instead of spending short lunges in empty space',()=>{
 const {g,pick}=duel(0,18)
 g.n=1;g.far64=3
 assert.equal(pick(),'charge')
})
