import test from 'node:test'
import assert from 'node:assert/strict'
import {createAdventure} from './adventure.js'
import {sites,crystals,distance,move,height,wall} from './land.js'

const basic={x:0,z:0,yaw:0,attack:false}
const run=(game,frames,input={})=>{
  for(let i=0;i<frames;i++)game.step(1/60,{...basic,...input})
}
const saved={visited:sites.map((_,i)=>i),checkpoint:1,taken:[0,1],defeated:['story00','story01','story02']}
test('all landmarks and pickups have walkable coordinates',()=>{
  for(const spot of [...sites,...crystals]){
    const pos={...spot}
    move(pos,0,0)
    assert.ok(distance(pos,spot)<.01)
    assert.equal(wall(pos.x,height(pos.x,pos.z),pos.z),false)
  }
})
test('restores cleared waves and safe landmark, rejects invalid progress',()=>{
  const game=createAdventure(()=>{},{...saved,visited:[...saved.visited,500],taken:[0,1,100],defeated:[...saved.defeated,'invalid']})
  assert.ok(distance(game.player,sites[1])<.01)
  assert.equal(game.player.level,2)
  assert.equal(game.taken.size,2)
  assert.equal(game.visited.size,sites.length)
  assert.equal(game.quest.count,'0 / 2')
  assert.equal(game.goal.kind,'golem')
  game.waypoint({x:20,z:3})
  assert.equal(game.goal.x,20)
  assert.equal(game.travel(0),true)
  assert.equal(game.pin,null)
  assert.equal(game.goal.kind,'golem')
})
test('travelling during a cast clears the old effects before healing and cancels delayed hits',()=>{
  const events=[]
  const game=createAdventure((name,data)=>events.push(data?.kind??name),null)
  game.cast('storm')
  run(game,1)
  assert.ok(events.includes('storm'))
  events.length=0
  assert.equal(game.travel(0),true)
  assert.deepEqual(events,['respawn','heal'])
  run(game,180)
  assert.equal(events.includes('storm'),false)
  assert.equal(game.player.action,'idle')
})
test('unsafe checkpoints fall back to the village and cannot be fast travelled to',()=>{
  for(const checkpoint of [2,5,6,7,100]){
    const game=createAdventure(()=>{},{...saved,checkpoint})
    assert.equal(game.travel(checkpoint),false)
    run(game,120)
    assert.equal(game.player.battle,false)
    assert.equal(game.player.hp,game.player.maxHp)
    assert.equal(game.checkpoint,0)
  }
})
test('dragon spawning at a previously explored site cannot trap a returning player',()=>{
  const game=createAdventure(()=>{},{...saved,defeated:[...saved.defeated,'story10','story11'],checkpoint:3})
  assert.equal(game.goal.kind,'dragon')
  assert.equal(game.checkpoint,0)
  assert.equal(game.travel(3),false)
})
test('village approach, opening spell sequence, bridge unlock and ice crystal',()=>{
  const game=createAdventure(()=>{},null)
  run(game,72,{z:-1})
  for(const name of ['ice','fire','storm']){
    game.cast(name)
    run(game,48)
  }
  run(game,90)
  assert.equal(game.player.kills,3)
  assert.equal(game.goal.kind,'golem')
  run(game,441,{z:-1})
  assert.ok(game.visited.has(1))
  assert.ok(game.taken.has(4))
  assert.equal(game.checkpoint,1)
  assert.ok(game.player.z<-12)
})
test('clearing the story retains exploration and optional enemies',()=>{
  const game=createAdventure(()=>{},{...saved,defeated:[...saved.defeated,'story10','story11','story20']})
  assert.equal(game.quest.count,'2 / 12')
  assert.ok(crystals.includes(game.goal))
  assert.ok(game.enemies.every(e=>!e.story))
})

test('a level 3 player can dodge the boss telegraphs, win once and continue exploring',()=>{
  const events=[]
  const game=createAdventure((type,data)=>events.push([type,data]),{...saved,defeated:[...saved.defeated,'story10','story11']})
  const p=game.player
  game.respawn(10,-103)
  const dragon=game.enemies.find(e=>e.kind==='dragon')
  let yaw=0
  for(let frame=0;frame<60*55&&dragon.hp&&p.hp;frame++){
    if(p.action!=='dash')yaw=Math.atan2(p.x-dragon.x,p.z-dragon.z)
    if(!p.cd.dash&&dragon.warning?.progress>=.72)game.cast('dash')
    else if(p.action==='idle'){
      if(!p.cd.storm&&p.mp>=110)game.cast('storm')
      else if(!p.cd.fire&&p.mp>=65)game.cast('fire')
      else if(!p.cd.ice&&p.mp>=45)game.cast('ice')
    }
    run(game,1,{attack:true,yaw})
  }
  run(game,90)
  assert.ok(p.hp>0)
  assert.equal(dragon.hp,0)
  assert.ok(events.some(([type,message])=>type==='notice'&&message.includes('极限闪避')))
  assert.equal(events.filter(([type])=>type==='victory').length,1)
  assert.ok(crystals.includes(game.goal))
  assert.equal(game.travel(0),true)
})

