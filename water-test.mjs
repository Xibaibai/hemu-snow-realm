import assert from 'node:assert/strict'
import {ShallowWaves,waveSample,traceCaustics,makeRiverProfile} from './water.js'
import {readFileSync} from 'node:fs'

let w=new ShallowWaves()
for(let i=0;i<60;i++)w.advance(1/60,0,0,false,0,0)
assert.equal(w.h.reduce((a,b)=>a+Math.abs(b),0),0)
for(let i=0;i<30;i++)w.advance(1/60,i*.035,0,true,2.1,0)
let energy=()=>w.h.reduce((a,b)=>a+b*b,0)
let peak=energy();assert(peak>0&&Number.isFinite(peak))
for(let i=0;i<900;i++)w.advance(1/60,1,0,false,0,0)
assert(energy()<peak*.12,'waves must dissipate')
w.move(500,500);assert.equal(energy(),0,'moving the simulation window clears distant waves')
let a=traceCaustics(0),b=traceCaustics(1)
assert(Math.abs(a.reduce((x,y)=>x+y,0)-a.length)<.01,'forward rays conserve energy')
assert(a.some((v,i)=>Math.abs(v-b[i])>.2),'caustics move with the surface')
assert(a.every(v=>v>=0&&Number.isFinite(v)))
let profile=makeRiverProfile(JSON.parse(readFileSync(new URL('./hemumap.json',import.meta.url))).water)
assert(profile.lo<profile.hi&&profile.tex.image.data.length===8192)
let [,dx,dz]=waveSample(.4,.8,2),h=1e-4
assert(Math.abs((waveSample(.4+h,.8,2)[0]-waveSample(.4-h,.8,2)[0])/(2*h)-dx)<1e-5)
assert(Math.abs((waveSample(.4,.8+h,2)[0]-waveSample(.4,.8-h,2)[0])/(2*h)-dz)<1e-5)
console.log('Water simulation, ray conservation, caustics and wave derivatives passed')
