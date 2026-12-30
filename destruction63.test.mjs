import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {createNaturalIce} from './natural-ice.js'
import {createNature} from './nature.js'

function setup(){
 const scene=new T.Scene(),nature=createNature(),riverX=()=>-500,nearBridge=()=>false
 const naturalIce=createNaturalIce(T,scene,riverX,nearBridge,-.295)
 const tree=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),2)
 const deps={winterMesh:()=>new T.InstancedMesh(tree.geometry,tree.material,2),T,scene,nature,riverX,nearBridge,naturalIce,riverAt:x=>Math.abs(x+500),clearSite:()=>true,
  height:x=>Math.max(0,x)*.1,isTouch:true,routeCache:{},battle:null,p:{x:0,z:0},
  walls:[{kind:'tree',x:-1400,z:-240,w:.31,d:.31}],grove:[{x:-1400,z:-240,tree,j:0,item:{}}],
  hunting60:[[-1470,-252],[0,-557],[0,-65],[1880,6]]}
 const code=readFileSync(new URL('destruction63.js',import.meta.url),'utf8')
 const api=new Function(...Object.keys(deps),code+';initDestruction63();return {d:destruction63,hit:impactTerrain63,tick:tickDestruction63,enter:g=>battle=g,route:()=>routeCache}')(...Object.values(deps))
 return {...deps,...api}
}

test('impact removes only the struck instance and invalidates its path',()=>{
 const {walls,grove,hit,d,route}=setup()
 hit(-1400,-240,2,'sword')
 assert.ok(!walls[0].broken)
 hit(-1400,-240,2,'heavy')
 assert.equal(walls[0].broken,true)
 assert.equal(route(),null)
 assert.equal(grove[0].tree.instanceMatrix.array[0],0)
 assert.equal(grove[0].tree.instanceMatrix.array[16],1)
 hit(-1400,-240,2,'heavy')
 assert.equal(d.broken.tree,1)
})
test('rocks clear on heavy bombardment, slides deposit snow and expire within a bounded pool',()=>{
 const {hit,d,tick,nature}=setup()
 const rock=d.targets.find(a=>a.kind==='rock'&&a.x>1800)
 hit(rock.x,rock.z,3,'meteor')
 assert.equal(rock.wall.broken,true)
 assert.ok(d.slides.length)
 const slide=d.slides[0]
 for(let i=0;i<42;i++)hit(rock.x,rock.z,5,'quake')
 assert.ok(d.slides.length<=2)
 for(let i=0;i<180;i++)tick(1/30)
 assert.ok(slide.x<rock.x)
 assert.ok(nature.sample(slide.x,slide.z).depth>.025)
 assert.equal(d.slides.length,0)
 assert.equal(d.debris.count,0)
})
test('ice beast shatters nearby river ice from the bank while leaving distant cells walkable',()=>{
 const {enter,tick,naturalIce,hit,d}=setup()
 enter({zone:1,open:true,b:{x:-514,z:-557}})
 tick(.02)
 assert.ok(naturalIce.solid(-500,-557))
 hit(-514,-557,10,'quake')
 assert.ok(d.broken.ice>0)
 assert.ok(!naturalIce.solid(-500,-557))
 assert.ok(naturalIce.solid(-500,-549))
 enter(null);tick(.02)
 assert.equal(d.iceZ,null)
 hit(-500,-549,3,'heavy')
 assert.ok(!naturalIce.solid(-500,-549))
})


test('combat strikes break blockers at actual encounter coordinates and respect the mobile particle budget',()=>{
 const {d,enter,hit,tick}=setup()
 enter({zone:0,open:true})
 const tree=d.targets.find(t=>t.kind==='tree')
 for(let i=0;i<20;i++)hit(tree.x,tree.z,15,'quake')
 tick(.02)
 assert.ok(tree.wall.broken)
 assert.ok(d.debris.count>0&&d.debris.count<=64)
})
test('a shock sheds snow outside the destruction radius without removing that tree',()=>{
 const {nature,hit,walls}=setup()
 const before=nature.sample(-1400,-240).depth
 hit(-1404,-240,2,'meteor')
 assert.ok(nature.sample(-1400,-240).depth>before)
 assert.ok(!walls[0].broken)
})
test('a direct blow breaks thick ice, preserves remaining cells, and emits floating shards',()=>{
 const {naturalIce:ice,hit,nature,scene}=setup()
 const data=ice.save()
 ice.restore({...data,grid:'f0'.repeat(data.grid.length/2)})
 hit(-500,-557,2,'heavy')
 assert.ok(!ice.solid(-500,-557))
 assert.ok(ice.solid(-500,-550))
 ice.update(.02,nature,{x:-498,z:-557})
 assert.ok(scene.getObjectByName('River ice and drift').children[2].count>0)
})
