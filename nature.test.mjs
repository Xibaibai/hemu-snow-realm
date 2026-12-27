import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createNature,exchange} from './nature.js'
import {createNaturalIce} from './natural-ice.js'

test('precipitation, settling, thaw and refreeze conserve local water mass',()=>{
 const c={snow:.011,ice:.006,water:.005,heat:0,density:100}
 for(const t of [4,8,-6,-13,1]){
  const before=c.snow+c.water+c.ice
  exchange(c,t,.001,.5)
  assert.ok(Math.abs(c.snow+c.water+c.ice-before-.001)<1e-10)
  assert.ok(Math.min(c.water,c.ice,c.snow)>=0)
 }
})
test('snow buries a track and heat creates runoff and a frozen patch',()=>{
 const w=createNature()
 w.track(0,0,.2,1)
 assert.equal(w.trackAt(0,0),1)
 w.advance(2,9,1)
 assert.equal(w.trackAt(0,0),0)
 assert.ok(w.sample(0,0).depth>.075)
 w.spell('f',0,0,5)
 assert.ok(w.sample(0,0).water>.003)
 w.advance(3,3,0)
 assert.ok(w.sample(0,0).ice>.002)
 assert.ok(w.sample(0,0).depth<w.sample(40,40).depth)
})
test('sun, wind shelter and shade give different snow retention',()=>{
 const w=createNature()
 w.shelter(0,0,12)
 w.advance(2,10,1)
 assert.ok(w.sample(6,6).depth>w.sample(-6,6).depth)
 w.advance(4,14,0)
 assert.ok(w.sample(0,-6).depth>w.sample(50,50).depth)
})
test('environment snapshot restores tracks, temperatures and patches without accepting corrupt data',()=>{
 const a=createNature(),b=createNature()
 a.advance(3,12,.8);a.spell('f',-8,7,3);a.track(-4,3,.2,1)
 const data=JSON.parse(JSON.stringify(a.save()))
 assert.ok(b.restore(data))
 for(const [x,z] of [[-4,3],[-8,7],[0,0]])assert.deepEqual(a.sample(x,z),b.sample(x,z))
 data.zones[1].snow=-3
 assert.equal(b.restore(data),false)
})
test('cold banks freeze faster than the channel, persist and respond to heat',()=>{
 const w=createNature(),scene=new T.Scene(),ice=createNaturalIce(T,scene,()=>0,()=>false,-.295)
 w.advance(18,4,0)
 ice.update(.02,w,{x:14,z:0})
 const h=ice.thickness(6,0)
 assert.ok(h>ice.thickness(0,0)&&h>.042)
 const data=ice.save()
 ice.heat(6,0,3,.4)
 assert.ok(!ice.solid(6,0))
 assert.ok(ice.restore(data))
 assert.ok(Math.abs(h-ice.thickness(6,0))<.002)
})
