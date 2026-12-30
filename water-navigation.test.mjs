import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

// The game bundles this shared-scope module into the offline entry point.
const source=readFileSync(new URL('./atlas42.js',import.meta.url),'utf8')
const navigation=source.slice(source.indexOf('function routeTerrainCost'),source.indexOf('function visit42'))
function fixture(corridor=false){
 const flow42={floes:[]}
 const ctx={flow42,world61:null,naturalIce:null,villagePhysics:null,routeCache:null,now:0,p:{x:-3,z:0},min:Math.min,max:Math.max,hypot:Math.hypot,
  inWorld:(x,z)=>Math.abs(x)<=5&&Math.abs(z)<=(corridor?.1:5),blocked42:()=>false,
  canCross:(x,z)=>Math.abs(x)>.49||Math.abs(z)>2.5||flow42.floes.some(f=>f.life>0),
  waterDepth:(x,z)=>Math.abs(x)<=.49&&Math.abs(z)<=2.5?.9:0}
 runInNewContext(navigation,ctx)
 return ctx
}

test('route smoothing keeps body clearance around low eaves, but can pass high eaves',()=>{
 const g=fixture(),goal=[3,0,'home']
 g.canCross=()=>true
 g.floorAt=()=>.12
 let eave=1.6
 g.world61={obstacle:(x,z,r)=>Math.abs(x)<.45+r&&Math.abs(z)<.7+r,canStand:(x,z,y,r)=>y+1.7<eave||!g.world61.obstacle(x,z,r)}
 assert.equal(g.routeTerrainCost(0,.92,.14),Infinity)
 assert(g.route42(goal))
 assert(g.routeCache.path.some(([,z])=>Math.abs(z)>=2))
 eave=3
 assert.equal(g.routeTerrainCost(0,.92,.14),1)
})
test('a dry crossing is preferred over a deep shortcut',()=>{
 const g=fixture(),goal=[3,0,'goal']
 assert(g.route42(goal))
 assert(g.routeCache.path.some(([,z])=>Math.abs(z)>=3))
})
test('walkable water remains available when there is no dry route',()=>{
 const g=fixture(true),goal=[3,0,'goal']
 assert(g.route42(goal))
 assert(g.routeCache.path.some(([x])=>x===0))
})
test('creating or removing ice invalidates cached routes',()=>{
 const g=fixture(true),goal=[3,0,'goal']
 g.route42(goal);const original=g.routeCache
 g.flow42.floes.push({start:0,z:0,length:20,age:1,life:5})
 g.route42(goal);const frozen=g.routeCache
 assert.notEqual(original,frozen)
 g.flow42.floes[0].life=0;g.route42(goal)
 assert.notEqual(frozen,g.routeCache)
})

test('remote ice changes keep a land route cached, local fracture invalidates a crossing',()=>{
 const g=fixture(true),goal=[3,0,'goal']
 let solid=true
 g.naturalIce={revision:0,solid:x=>solid&&x===0,thickness:()=>.15}
 g.magicIce=()=>false;g.riverAt=x=>Math.abs(x)*10;g.nearBridge=()=>false
 g.canCross=x=>x!==0||solid
 g.route42(goal)
 const first=g.routeCache
 g.naturalIce.revision++
 g.route42(goal)
 assert.equal(first,g.routeCache)
 solid=false;g.naturalIce.revision++
 g.route42(goal)
 assert.notEqual(first,g.routeCache)
})
