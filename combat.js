import {buildingTrace,buildingVisible,strikeBuildingWithBlade,spellDestination,blastBuilding} from './building-combat.js'

export const skills = {
  ice: {cost:45, cd:5},
  fire: {cost:65, cd:7},
  storm: {cost:110, cd:14},
  dash: {cost:0, cd:1.15}
}

const beasts = {
  wolf:   {hp:460, speed:5.4, size:.65, aggro:13, reach:2, wind:.48, damage:85},
  golem:  {hp:1550, speed:3.3, size:1, aggro:14, reach:3, wind:.85, damage:178},
  dragon: {hp:7900, speed:4.4, size:1.6, aggro:16, reach:4, wind:.76, damage:210}
}
const spells = {
  ice: {radius:6, damage:160, delay:.14},
  fire: {radius:7, damage:325, delay:.3},
  storm: {radius:12, damage:134, delay:.12}
}
const durations = {slash1:.35,slash2:.4,slash3:.54,dash:.25,ice:.4,fire:.46,storm:.58,hurt:.17,dead:.85}
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
const angle = (x,z) => Math.atan2(-x,-z)
const face = (a,b) => angle(b.x-a.x,b.z-a.z)
const alignment = (a,b,yaw) => Math.cos(face(a,b)-yaw)
const tick = (time,dt) => time<=dt+1e-8 ? 0 : time-dt

export function createCombat({move,height,emit,buildings=null}) {
  const enemies=[], pulses=[]
  const player = {
    level:1,kills:0,maxHp:1200,maxMp:300,cd:{},size:.4
  }
  const p=player
  let chain=0, chainTime=0, comboTime=0, rest=0, notice=0
  let vy=0, elevation=0, lunge=0, pending='', buffer=0, jump=false

  const sound = name => emit('sound',name)
  const fx = (kind,e,element) => emit('fx',{kind,x:e.x,y:e.y,z:e.z,yaw:e.yaw,element})
  const groundImpact=(kind,x,z,yaw,radius,strength)=>
    emit('terrainImpact',{kind,x,z,yaw,radius,strength})
  const chest=e=>({x:e.x,y:e.y+1.15,z:e.z})
  function respawn(x=0,z=54) {
    Object.assign(p,{x,z,y:height(x,z),yaw:0,hp:p.maxHp,mp:p.maxMp,
      action:'idle',speed:0,phase:0,airborne:false,invincible:2,battle:false,combo:0})
    for(const name of Object.keys(skills)) p.cd[name]=0
    chain=chainTime=comboTime=rest=notice=vy=elevation=lunge=buffer=0
    pending=''
    jump=false
    pulses.length=0
  }
  respawn()
  p.invincible=0

  function spawn(kind,x,z) {
    const {hp,size}=beasts[kind]
    const e={kind,x,z,y:height(x,z),yaw:Math.PI,home:{x,z},size,hp,maxHp:hp,
      speed:0,action:'idle',phase:0,flash:0,frozen:false,freeze:0,warning:null,
      angry:false,returning:false,reload:.23,attacks:0,push:0,pushAngle:0}
    enemies.push(e)
    return e
  }
  function clear() {
    enemies.length=pulses.length=0
  }
  function cast(name) {
    if(!p.hp) return
    if(name==='jump') jump=true
    else if(name==='attack'||Object.hasOwn(skills,name)) {
      pending=name
      buffer=.52
    }
  }

  function target(yaw,melee) {
    let best=null, score=Infinity
    for(const e of enemies) {
      if(!e.hp || e.returning) continue
      const d=distance(p,e), dot=alignment(p,e,yaw)
      if(melee ? d>5.4+e.size : d>19 || dot<.32) continue
      if(!buildingVisible(buildings,chest(p),chest(e))) continue
      const value=d+(1-dot)*(melee?1.5:10)
      if(value<score) {best=e; score=value}
    }
    return best
  }

  function start(name,yaw) {
    if(name==='attack') {
      chain=chainTime ? chain%3+1 : 1
      chainTime=.94
      name='slash'+chain
      const enemy=target(yaw,true)
      if(enemy) yaw=face(p,enemy)
      lunge=enemy ? Math.min(1.55,Math.max(0,distance(p,enemy)-enemy.size-1.15)) : .8
    } else {
      if(p.cd[name]) return
      if(p.mp<skills[name].cost) {
        if(!notice) emit('notice','魔力不足')
        notice=.85
        return
      }
      p.mp-=skills[name].cost
      p.cd[name]=skills[name].cd
      if(name==='dash') p.invincible=Math.max(.36,p.invincible)
      else {
        const enemy=target(yaw,false)
        if(enemy) yaw=face(p,enemy)
        const x=enemy?.x ?? p.x-8*Math.sin(yaw)
        const z=enemy?.z ?? p.z-8*Math.cos(yaw)
        const center=spellDestination(buildings,p,{x,z,y:height(x,z),yaw})
        fx(name,center)
        pulses.push({name,center,time:spells[name].delay,count:name==='storm'?6:1})
      }
    }
    Object.assign(p,{yaw,action:name,phase:0})
    if(!spells[name]) fx(name,p)
    sound(name)
  }

  function damage(e,amount,heavy,push=0,freeze=false,element=null) {
    const damage=Math.round(amount*(1+.08*(p.level-1)))
    e.hp=Math.max(0,e.hp-damage)
    e.flash=1
    e.hitElement=element
    e.angry=true
    e.push=push/(e.size*1.6)
    e.pushAngle=face(p,e)
    p.combo++
    comboTime=2.3
    emit('hit',{target:e,damage,heavy})
    fx('hit',e,element)
    sound('hit')
    if(e.hp) {
      if(freeze) {
        e.frozen=true
        e.freeze=e.kind==='dragon'?.62:2.15
        e.warning=null
      }
      if(freeze || (e.action!=='attack' && e.kind!=='dragon' && (heavy || e.kind==='wolf'))) {
        e.action='hurt'
        e.phase=0
      }
      return
    }
    Object.assign(e,{action:'dead',phase:0,warning:null,frozen:false,speed:0})
    fx('death',e)
    sound('death')
    p.kills++
    emit('kill',e)
    if(p.kills===3 || p.kills===5 || (p.kills>5 && p.kills%5===0)) {
      p.level++
      p.hp=p.maxHp
      p.mp=p.maxMp
      sound('level')
      fx('heal',p)
      emit('level',p.level)
    }
  }

  function slash() {
    const spin=chain===3
    strikeBuildingWithBlade(buildings,p,chain)
    // The arc grazes the ground even when no creature is within reach.
    if(p.y-height(p.x,p.z)<.55){
      const reach=spin?2.7:2.15
      groundImpact('slash'+chain,p.x-Math.sin(p.yaw)*reach,p.z-Math.cos(p.yaw)*reach,
        p.yaw,spin?1.8:1.15+chain*.12,[0,.29,.36,.57][chain])
    }
    for(const e of enemies.slice()) {
      if(!e.hp || e.returning || distance(p,e)>(spin?4.7:3.95)+e.size*.45) continue
      if(!spin && alignment(p,e,p.yaw)<-.15) continue
      if(!buildingVisible(buildings,chest(p),chest(e))) continue
      damage(e,[0,112,135,225][chain],spin,spin?17:6)
      p.mp=Math.min(p.maxMp,p.mp+4)
    }
  }

  function updatePlayer(dt,{x,z,yaw,attack}) {
    p.invincible=tick(p.invincible,dt)
    for(const key in skills) p.cd[key]=tick(p.cd[key],dt)
    notice=tick(notice,dt)
    comboTime=tick(comboTime,dt)
    if(!comboTime) p.combo=0
    chainTime=tick(chainTime,dt)
    const length=Math.hypot(x,z), dir=length ? angle(x,z) : yaw
    if(pending==='dash' || p.action==='idle') {
      if(pending) start(pending,pending==='dash'?dir:yaw)
      pending=''
      if(attack && p.action==='idle') start('attack',yaw)
    }
    buffer=tick(buffer,dt)
    if(!buffer) pending=''
    if(jump && !p.airborne && p.action!=='dash') {
      vy=9
      p.airborne=true
      sound('jump')
    }
    jump=false
    const beforeX=p.x,beforeZ=p.z, prev=p.phase
    if(p.action==='idle') {
      if(length)p.yaw=dir
    } else p.phase=Math.min(1,prev+dt/durations[p.action])
    const cut=p.action.startsWith('slash')
    const step=p.action==='dash'?5*(p.phase-prev):
      cut?lunge*(Math.min(1,p.phase*3)-Math.min(1,prev*3)):0
    if(step) move(p,-Math.sin(p.yaw)*step,-Math.cos(p.yaw)*step,p.size)
    if(length && p.action!=='dash') {
      const stride=dt*8/Math.max(1,length)*(p.action==='idle'?(p.trailBoots&&!p.battle?1.12:1):cut?.5:.32)
      move(p,x*stride,z*stride,p.size)
    }
    p.speed=Math.hypot(p.x-beforeX,p.z-beforeZ)/dt
    if(p.airborne) {
      vy-=25*dt
      elevation=Math.max(0,elevation+vy*dt)
      if(!elevation) {p.airborne=false; sound('land')}
    }
    p.y=height(p.x,p.z)+elevation
    if(cut && prev<.32 && p.phase>=.32) slash()
    if(p.phase>=1-1e-8) {p.action='idle'; p.phase=0}
    for(let i=pulses.length-1;i>=0;i--) {
      const pulse=pulses[i]
      pulse.time=tick(pulse.time,dt)
      if(pulse.time) continue
      const {name,center}=pulse, spell=spells[name]
      emit('pulse',{kind:name,...center,final:pulse.count===1})
      let impactX=center.x,impactZ=center.z
      if(name==='storm'){
        const index=6-pulse.count,angle=center.yaw+index*2.39996
        const spread=index===0||index===5?0:2.4
        impactX+=Math.cos(angle)*spread
        impactZ+=Math.sin(angle)*spread
        groundImpact(name,impactX,impactZ,
          angle,index===5?2.6:1.65,index===5?.67:.39)
      }else if(!center.buildingSurface){
        groundImpact(name,center.x,center.z,center.yaw,name==='fire'?3.25:2.7,name==='fire'?1:.68)
      }
      blastBuilding(buildings,name,center,impactX-center.x,impactZ-center.z)
      if(--pulse.count) pulse.time=.3
      else pulses.splice(i,1)
      for(const e of enemies.slice()) {
        if(e.hp && !e.returning && distance(e,center)<=spell.radius &&
          buildingVisible(buildings,{x:center.x,y:center.y+(center.buildingSurface?0:1),z:center.z},chest(e)))
          damage(e,spell.damage,name==='fire'||!pulse.count,name==='fire'?13:0,name==='ice',name)
      }
    }
  }

  function strike(e,w) {
    const heavy=e.kind!=='wolf'
    const obstruction=buildingTrace(buildings,chest(e),{x:w.x,y:height(w.x,w.z)+1.05,z:w.z})
    if(obstruction){
      const dir=obstruction.point.clone().sub(obstruction.point.clone().set(e.x,e.y+1.15,e.z)).normalize()
      buildings.hit(obstruction.point,dir,e.kind==='dragon'?1.5:e.kind==='golem'?1:.3,e.kind)
      sound(heavy?'heavy':'hit')
      return
    }
    groundImpact(e.kind,w.x,w.z,e.yaw,e.kind==='dragon'?3.1:e.kind==='golem'?2.15:.85,
      e.kind==='dragon'?.93:e.kind==='golem'?.7:.24)
    if(heavy) sound('heavy')
    if(e.kind==='dragon') fx('impact',{...w,y:height(w.x,w.z),yaw:e.yaw})
    fx('hurt',{...w,y:height(w.x,w.z),yaw:e.yaw})
    if(p.cd.dash>skills.dash.cd-.36 && distance(p,w)<w.radius+5 && p.hp){
      p.mp=Math.min(p.maxMp,p.mp+38)
      p.cd.ice=tick(p.cd.ice,1.5)
      sound('collect')
      fx('heal',p)
      emit('notice','极限闪避　·　魔力恢复')
    }
    if(p.invincible || distance(p,w)>w.radius || !p.hp) return
    const damage=beasts[e.kind].damage
    p.hp=Math.max(0,p.hp-damage)
    p.invincible=.54
    sound('hurt')
    emit('hit',{target:p,damage,heavy})
    if(!p.hp) {
      Object.assign(p,{action:'dead',phase:0,speed:0,airborne:false,y:height(p.x,p.z)})
      pulses.length=0
      emit('defeat')
    } else if(p.action==='idle') {
      p.action='hurt'
      p.phase=0
    }
  }

  function walk(e,goal,amount) {
    const d=distance(e,goal)
    if(!d) return
    e.yaw=face(e,goal)
    const k=Math.min(1,amount/d)
    move(e,(goal.x-e.x)*k,(goal.z-e.z)*k,e.size)
  }

  function think(e,dt) {
    const stats=beasts[e.kind], d=distance(e,p), home=distance(e,e.home)
    const dragon=e.kind==='dragon', rage=dragon && e.hp<e.maxHp*.5
    e.flash=tick(e.flash,dt*5)
    e.freeze=tick(e.freeze,dt)
    e.frozen=e.freeze>0
    if(e.frozen) return
    if(e.push>.05) {
      move(e,-Math.sin(e.pushAngle)*e.push*dt,-Math.cos(e.pushAngle)*e.push*dt,e.size)
      e.push*=Math.exp(-11*dt)
    }
    if(e.angry && (!p.hp || d>22 || home>26)) {
      e.angry=false
      e.returning=true
      e.returnTime=home/7+1.5
      e.action='idle'
      e.phase=0
      e.warning=null
    }
    if(e.returning) {
      // A fence can block the direct path back to a spawn point.
      e.returnTime=tick(e.returnTime,dt)
      if(home>.15 && e.returnTime) walk(e,e.home,7*dt)
      else Object.assign(e,e.home,{returning:false,hp:e.maxHp,attacks:0})
      return
    }
    if(!e.angry && p.hp && d<=stats.aggro) e.angry=true
    if(!e.angry) return
    e.reload=tick(e.reload,dt)
    if(e.action==='attack') {
      e.phase=Math.min(1,e.phase+dt*.6/e.wind)
      if(e.warning) {
        e.warning.progress=Math.min(1,e.phase/.6)
        if(e.phase>=.6) {
          strike(e,e.warning)
          e.warning=null
        }
      }
      if(e.phase>=1) {e.action='idle'; e.phase=0}
      return
    }
    if(e.action==='hurt') {
      e.phase=Math.min(1,e.phase+dt/.15)
      if(e.phase<1) return
      e.action='idle'
      e.phase=0
    }
    e.yaw=face(e,p)
    const ranged=dragon && e.attacks%3===0 && d<=17
    if(!e.reload && (d<=stats.reach || ranged)) {
      e.action='attack'
      e.attacks++
      e.wind=(ranged?1.08:stats.wind)*(rage?.79:1)
      e.reload=e.wind/.6+(rage?.22:.64)
      const center=ranged || !dragon ? p : e
      e.warning={x:center.x,z:center.z,radius:ranged?4.6:stats.reach+.45,progress:0}
      if(ranged) sound('roar')
    } else if(d>stats.reach*.85) {
      walk(e,p,Math.min(d-stats.reach*.85,dt*stats.speed*(rage?1.35:1)))
    }
  }

  function separate(a,b) {
    const d=distance(a,b), overlap=a.size+b.size-d
    if(overlap<=0) return
    const k=overlap*(b===p?1:.5)
    const x=d?(a.x-b.x)*k/d:k, z=d?(a.z-b.z)*k/d:0
    move(a,x,z,a.size)
    if(b!==p) move(b,-x,-z,b.size)
  }

  function update(dt,input) {
    if(dt<=0) return
    if(p.hp) updatePlayer(dt,input)
    else p.phase=Math.min(1,p.phase+dt/durations.dead)
    p.battle=false
    for(let i=enemies.length-1;i>=0;i--) {
      const e=enemies[i]
      if(!e.hp) {
        e.phase=Math.min(1,e.phase+dt/durations.dead)
        e.flash=tick(e.flash,dt*5)
        if(e.phase>=1) enemies.splice(i,1)
        continue
      }
      const x=e.x,z=e.z
      think(e,dt)
      if(e.angry) p.battle=true
      for(let j=0;j<i;j++) if(enemies[j].hp) separate(e,enemies[j])
      if(p.action!=='dash' && !p.airborne) separate(e,p)
      e.y=height(e.x,e.z)
      e.speed=Math.hypot(e.x-x,e.z-z)/dt
    }
    if(!p.hp) return
    rest=p.battle ? 0 : rest+dt
    if(rest>2) p.hp=Math.min(p.maxHp,p.hp+dt*65)
    p.mp=Math.min(p.maxMp,p.mp+dt*(p.battle?8:30))
  }

  return {player,enemies,update,cast,respawn,spawn,clear}
}
