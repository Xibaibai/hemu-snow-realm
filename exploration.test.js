import test from 'node:test'
import assert from 'node:assert/strict'
import {createAdventure,teaCounters} from './adventure.js'
import {planTrail} from './trail-guide.js'
import {sites,crystals,houses,move,distance,shrine,bridges,shore} from './land.js'

const stand={x:0,z:0,yaw:0,attack:false}
function advance(game,n,input=stand){
  for(let i=0;i<n;i++)game.step(1/60,input)
}
function walk(game,steps){
  for(const point of steps){
    const p=game.player
    for(let i=0;i<120&&distance(p,point)>.14;i++){
      const len=distance(p,point)
      advance(game,1,{...stand,x:(point.x-p.x)/len,z:(point.z-p.z)/len})
    }
    assert.ok(distance(p,point)<.15,'blocked on the way to '+JSON.stringify(point))
  }
}

test('landmark routes remain clear of scenery and use bridges across the river',()=>{
  for(const dest of sites){
    const trail=planTrail(sites[0],dest)
    assert.ok(distance(trail.at(-1),dest)<.2,dest.name)
    for(let i=1;i<trail.length;i++){
      const a=trail[i-1],b=trail[i]
      for(let t=0;t<=1;t+=.2){
        const p={x:a.x*(1-t)+b.x*t,z:a.z*(1-t)+b.z*t}
        const q={...p}
        move(q,0,0)
        assert.ok(distance(q,p)<.01,dest.name)
        if(shore(p.x,p.z)<7)assert.ok(bridges.some(h=>Math.abs(h.x-p.x)<h.width/2))
      }
    }
  }
})

test('can leave the gap by the fence and reach crystals even at the waterline',()=>{
  const gap={x:7.5,z:43.5}
  for(const goal of [...sites,...crystals]){
    const trail=planTrail(gap,goal)
    assert.ok(trail.length>0 && distance(trail.at(-1),goal)<.2,JSON.stringify(goal))
  }
  const game=createAdventure(()=>{},null)
  game.respawn(gap.x,gap.z)
  walk(game,planTrail(gap,sites[0]))
  game.waypoint(houses[1])
  assert.ok(game.trail.length>0 && distance(game.trail.at(-1),game.pin)<.5)
  walk(game,game.trail)
  assert.equal(game.pin,null)
})

test('walk to both counters, collect the tea reward once and heal on later visits',()=>{
  const game=createAdventure(()=>{},null)
  assert.equal(game.interact(),false)
  game.waypoint(sites[8])
  walk(game,game.trail)
  assert.equal(game.interact(),true)
  assert.equal(game.tea,1)
  assert.equal(game.goal,teaCounters[1])
  assert.ok(game.trail.length>40)
  walk(game,game.trail)
  assert.equal(game.interact(),true)
  assert.equal(game.tea,2)
  assert.equal(game.player.trailBoots,true)
  game.player.hp=300
  assert.equal(game.interact(),true)
  assert.equal(game.player.hp,game.player.maxHp)
  advance(game,1,{...stand,z:1})
  assert.ok(Math.abs(game.player.speed-8.96)<1e-6)
  game.player.battle=true
  assert.equal(game.interact(),false)
  advance(game,1,{...stand,z:1})
  assert.ok(Math.abs(game.player.speed-8)<1e-6)
})

test('the dial requires the guardian and three successful, ordered casts in range',()=>{
  const blocked=createAdventure(()=>{},{visited:[11],defeated:[],taken:[],seal:3})
  blocked.respawn(shrine.x,shrine.z)
  blocked.cast('ice');advance(blocked,1)
  assert.equal(blocked.seal,0)
  const save={defeated:['wild8'],visited:[0,11],taken:[],tea:2}
  const game=createAdventure(()=>{},save)
  game.cast('ice');advance(game,1)
  assert.equal(game.seal,0)
  assert.ok(game.travel(11))
  game.cast('storm');advance(game,60)
  assert.equal(game.seal,0)
  assert.ok(game.travel(11))
  for(const [i,key] of ['ice','fire','storm'].entries()){
    game.cast(key)
    advance(game,60)
    assert.equal(game.seal,i+1)
  }
  assert.equal(game.player.maxMp,360)
  const resumed=createAdventure(()=>{},{...save,seal:3})
  assert.equal(resumed.player.maxMp,360)
  assert.equal(resumed.player.trailBoots,true)
})

test('all other objectives completed still directs the player to the tea quest',()=>{
  const completed={visited:sites.map((_,i)=>i),taken:crystals.map((_,i)=>i),seal:3,
    defeated:[...Array.from({length:11},(_,i)=>'wild'+i),'story00','story01','story02','story10','story11','story20']}
  const game=createAdventure(()=>{},completed)
  assert.match(game.quest.title,/送茶/)
  assert.equal(game.goal,teaCounters[0])
  assert.match(createAdventure(()=>{},{...completed,tea:2}).quest.goal,/已完成/)
})
