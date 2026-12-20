import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {buildingVisible,strikeBuildingWithBlade,spellDestination,blastBuilding} from './building-combat.js'
import {createCombat} from './combat.js'

// A solid wall at z=51, facing the starting player at z=54.
function wall(){
  const hits=[],blasts=[]
  return {hits,blasts,
    raycast(o,d,max){
      if(d.z>=-1e-8 || o.z<51)return null
      const distance=(51-o.z)/d.z
      if(distance<0||distance>max)return null
      return {distance,point:o.clone().addScaledVector(d,distance),normal:new Vector3(0,0,1)}
    },
    hit(...args){hits.push(args);return true},
    areaImpact(...args){blasts.push(args)}
  }
}
test('blade sweeps strike the wall only within reach',()=>{
  const b=wall(),p={x:0,y:0,z:54,yaw:0}
  assert.equal(strikeBuildingWithBlade(b,p,1),true)
  assert.equal(b.hits.length,1)
  assert.equal(b.hits[0][0].z,51)
  p.z=59
  assert.equal(strikeBuildingWithBlade(b,p,3),false)
})
test('spells stop on the exposed wall and use distinct blast strengths',()=>{
  const b=wall(),p={x:0,y:0,z:54}
  const center=spellDestination(b,p,{x:0,y:0,z:46,yaw:0})
  assert.equal(center.buildingSurface,true)
  assert.ok(center.z>51&&center.z<51.2)
  blastBuilding(b,'fire',center)
  blastBuilding(b,'ice',center)
  assert.ok(b.blasts[0][2]>b.blasts[1][2])
  assert.equal(buildingVisible(b,{...p,y:1},{x:0,y:1,z:46}),false)
})
test('melee and spells cannot damage enemies through a solid wall',()=>{
  const b=wall()
  const c=createCombat({height:()=>0,move(){},emit(){},buildings:b})
  const enemy=c.spawn('wolf',0,49)
  const step=n=>{for(let i=0;i<n;i++)c.update(1/60,{x:0,z:0,yaw:0,attack:false})}
  c.cast('attack');step(28)
  assert.equal(enemy.hp,enemy.maxHp)
  c.cast('fire');step(40)
  assert.equal(enemy.hp,enemy.maxHp)
})
