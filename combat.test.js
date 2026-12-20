import test from 'node:test'
import assert from 'node:assert/strict'
import {createCombat, skills} from './combat.js'

function arena() {
  const log = []
  const game = createCombat({
    height: (x,z) => x/10,
    move(e,x,z) { e.x += x; e.z += z },
    emit(...event) { log.push(event) }
  })
  function run(frames, input={}) {
    for (let i=0; i<frames; i++) game.update(1/60, {x:0,z:0,yaw:0,attack:false,...input})
  }
  return {...game, log, run, p:game.player}
}

test('distant spawns stay put, chase and return home after losing player', () => {
  const {spawn,p,run} = arena()
  const wolf = spawn('wolf',0,33)
  run(120)
  assert.equal(p.battle,false)
  assert.equal(wolf.z,33)
  run(90,{z:-1})
  assert.ok(wolf.z>33 && p.battle)
  run(360,{z:1})
  run(240)
  assert.ok(!p.battle && Math.abs(wolf.z-33)<.2)
})

test('dash follows input, jump lands on terrain, movement is normalized', () => {
  const {p,cast,run} = arena()
  cast('dash')
  run(5,{x:1})
  assert.ok(p.invincible>0)
  run(20)
  assert.ok(Math.abs(p.x-5)<.2)
  cast('jump')
  run(8)
  assert.ok(p.airborne && p.y>p.x/10)
  run(60,{x:1,z:1})
  assert.equal(p.y,p.x/10)
  assert.ok(Math.abs(p.speed-8)<.2)
})

test('tap and hold chain through aimed melee attacks with knockback', () => {
  const {p,cast,run,spawn,log} = arena()
  const wolf=spawn('wolf',3,54)
  cast('attack')
  run(6)
  const beforeImpact=wolf.x
  run(6)
  assert.ok(p.x>0 && wolf.x>beforeImpact && p.combo===1)
  run(56,{attack:true})
  assert.deepEqual(log.filter(([k,d])=>k==='sound' && d.startsWith('slash')).map(e=>e[1]),['slash1','slash2','slash3'])
  assert.equal(p.combo,3)
  run(180)
  assert.equal(p.combo,0)
})

test('ice targets camera cone, cancels attacks and charges once', () => {
  const {p,cast,run,spawn} = arena()
  const near = spawn('wolf',0,56)
  const far = spawn('golem',11,54)
  cast('ice')
  run(24,{yaw:-Math.PI/2})
  assert.ok(far.frozen && !near.frozen)
  assert.ok(p.cd.ice>0 && p.mp>=300-skills.ice.cost-1)
  const hp=far.hp
  cast('ice')
  run(36)
  assert.equal(far.hp,hp)
})

test('fire detonates on terrain without a target, mana rejection throttled', () => {
  const {p,cast,run,log} = arena()
  cast('fire')
  run(40,{yaw:-Math.PI/2})
  const fx=log.find(([type,f])=>type==='fx' && f.kind==='fire')[1]
  assert.ok(fx.x>0 && fx.y===fx.x/10)
  p.mp=0
  for(let i=0;i<10;i++) {cast('ice'); run(1)}
  assert.equal(log.filter(e=>e[0]==='notice').length,1)
  assert.equal(p.cd.ice,0)
})

test('ground impacts follow attack timing and work without a target',()=>{
  const {cast,run,log}=arena()
  const impacts=()=>log.filter(([type])=>type==='terrainImpact').map(([,d])=>d)
  cast('fire');run(10)
  assert.equal(impacts().length,0)
  run(20)
  assert.equal(impacts().length,1)
  assert.equal(impacts()[0].kind,'fire')
  assert.equal(impacts()[0].z,46)
  run(30);cast('attack');run(24)
  assert.equal(impacts().at(-1).kind,'slash1')
  assert.ok(impacts().at(-1).radius<impacts()[0].radius)
})

test('a storm produces bounded strikes at distinct ground positions',()=>{
  const {cast,run,log}=arena()
  cast('storm');run(120)
  const impacts=log.filter(([type])=>type==='terrainImpact').map(([,d])=>d)
  assert.equal(impacts.length,6)
  assert.ok(impacts.every(d=>d.kind==='storm'&&d.radius>0&&d.strength<=1))
  assert.ok(new Set(impacts.map(d=>d.x.toFixed(2)+','+d.z.toFixed(2))).size>2)
})

test('storm pulses, clear cancels remaining damage and preserves player', () => {
  const {p,cast,run,spawn,clear} = arena()
  spawn('dragon',0,46)
  cast('storm')
  run(50)
  assert.ok(p.combo>=2)
  clear()
  assert.ok(p.cd.storm>0)
  const wolf=spawn('wolf',0,46)
  run(70)
  assert.equal(wolf.hp,wolf.maxHp)
})

test('kills fire once before despawn, upgrade restores health', () => {
  const {p,cast,run,spawn,log,enemies} = arena()
  p.hp=120
  for(const x of [-2,0,2]) spawn('wolf',x,48).hp=1
  cast('fire')
  run(30)
  assert.equal(p.kills,3)
  assert.equal(p.level,2)
  assert.equal(p.hp,p.maxHp)
  assert.ok(enemies.length===3 && enemies.every(e=>e.action==='dead'))
  run(60)
  assert.equal(enemies.length,0)
  assert.equal(log.filter(e=>e[0]==='kill').length,3)
})

test('dragon telegraphs a ranged strike, defeat fires once, respawn retains enemies', () => {
  const {p,run,spawn,respawn,enemies,log} = arena()
  const dragon=spawn('dragon',0,41)
  p.hp=1
  run(25)
  assert.ok(dragon.warning && dragon.warning.progress<1)
  run(180)
  assert.equal(p.action,'dead')
  assert.equal(log.filter(e=>e[0]==='defeat').length,1)
  respawn(2,54)
  assert.ok(p.hp===1200 && p.invincible>0 && enemies.includes(dragon))
})

test('a blocked return cannot leave a quest enemy permanently invulnerable', () => {
  let blocked=false
  const {spawn,player,update}=createCombat({
    move(e,x,z) { if(!blocked) { e.x+=x; e.z+=z } },
    height:()=>0,emit() {}
  })
  const wolf=spawn('wolf',0,44)
  const run=n=>{for(let i=0;i<n;i++) update(1/60,{x:0,z:0,yaw:0})}
  run(60)
  assert.ok(wolf.z>45)
  player.z=85
  blocked=true
  run(540)
  assert.equal(wolf.z,44)
  player.z=52
  run(10)
  assert.ok(player.battle)
})

test('dash dodges a locked dragon strike and recovery starts after disengaging', () => {
  const {spawn,p,run,cast,clear}=arena()
  spawn('dragon',0,41)
  run(73)
  cast('dash')
  run(15,{x:1})
  assert.equal(p.hp,p.maxHp)
  p.hp=700
  clear()
  run(180)
  assert.ok(p.hp>700 && p.hp<p.maxHp)
})
