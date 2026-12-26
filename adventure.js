import {createCombat} from './combat.js'
import {createRouteTracker} from './trail-guide.js'
import {distance,move,height,crystals,sites,shrine,limit,clamp} from './land.js'

const stages=[
  {title:'主线 · 村口狼影',goal:'击退村口的霜狼',kind:'wolf',spots:[[2.7,33],[-2.4,29],[4.7,27]]},
  {title:'主线 · 冰封北岸',goal:'过桥击碎冰岩魔像',kind:'golem',spots:[[-6,-41],[1,-46]]},
  {title:'主线 · 霜龙之歌',goal:'讨伐霜龙「霜魇」',kind:'dragon',spots:[[10,-111]]}
]
const roamers=[['wolf',85,47],['wolf',89,45],['golem',-92,71],['wolf',-58,-61],['wolf',-49,-62],
 ['golem',108,-89],['wolf',-8,118],['wolf',-13,122],['golem',-99,-107],['wolf',52,-66],['wolf',49,-63]]
const saveKey='hemu:journey-v1'
const attunement=['ice','fire','storm']
const prompts=['以冰法点亮星盘 · Q','以火法唤醒第二环 · E','以雷法启明星环 · R']
export const teaCounters=[{x:-50.96,z:49.9},{x:51.54,z:58.9}]
export function readSave(){
  try{
    const s=JSON.parse(localStorage.getItem(saveKey))
    if(s && [s.defeated,s.visited,s.taken].every(Array.isArray))return s
  }catch{}
  return null
}
export function createAdventure(emit,save=readSave(),groundHeight=height,buildings=null){
  const valid=(ids,list)=>ids?.filter(i=>Number.isInteger(i)&&i>=0&&i<list.length)??[]
  const visited=new Set([0,...valid(save?.visited,sites)]),taken=new Set(valid(save?.taken,crystals))
  const validIds=new Set([...roamers.map((_,i)=>'wild'+i),...stages.flatMap((s,i)=>s.spots.map((_,j)=>'story'+i+j))])
  const defeated=new Set(save?.defeated?.filter(id=>validIds.has(id)))
  let stage=0,pin=null,noticeTime=0,atShrine=false
  const route=createRouteTracker()
  const combat=createCombat({move:(p,x,z,r)=>move(p,x,z,r,buildings),height:groundHeight,emit:events,buildings})
  const {player:p,enemies,spawn}=combat
  const game={...combat,visited,taken,yaw:0,step,travel,waypoint,store,revive,safeSite,interact}
  game.tea=[1,2].includes(save?.tea)?save.tea:0
  p.trailBoots=game.tea===2
  game.seal=defeated.has('wild8')&&Number.isInteger(save?.seal)?clamp(save.seal,0,3):0
  if(game.seal===3)p.mp=p.maxMp=360
  const missions=stages.map(({spots,kind},i)=>spots.map(([x,z],j)=>({kind,x,z,id:'story'+i+j})))
  for(const [i,[kind,x,z]] of roamers.entries()){
    const id='wild'+i
    if(!defeated.has(id))spawn(kind,x,z).id=id
  }
  p.kills=defeated.size
  p.level=1+(p.kills>=3?1:0)+Math.floor(p.kills/5)
  selectMission()
  // A landmark may have been discovered before a later enemy wave arrived.
  function safeSite(i){
    return !!sites[i] && enemies.every(e=>!e.hp || (distance(e,sites[i])>17 && distance(e.home,sites[i])>17))
  }
  game.checkpoint=visited.has(save?.checkpoint)&&safeSite(save.checkpoint)?save.checkpoint:0
  if(game.checkpoint) {
    const c=sites[game.checkpoint]
    combat.respawn(c.x,c.z)
    p.yaw=game.yaw=c.yaw??0
    updateGoal()
  }
  function store(){
    try{
      localStorage.setItem(saveKey,JSON.stringify({defeated:[...defeated],visited:[...visited],taken:[...taken],checkpoint:game.checkpoint,seal:game.seal,tea:game.tea}))
      game.unsaved=false
      return true
    }catch{game.unsaved=true;return false}
  }
  function nearCounter(){
    if(!p.hp||p.battle||p.airborne||p.action!=='idle')return -1
    return teaCounters.findIndex(c=>p.z>c.z-.48&&distance(p,c)<3.55)
  }
  function interact(){
    const counter=nearCounter()
    if(counter<0)return false
    let line='喝下热茶　·　生命和魔力已回满'
    if(!game.tea&&counter===0){
      game.tea=1
      pin=null
      line='茶摊主人　「劳烦把这壶奶茶送去东边的新村驿站。」'
    }else if(game.tea===1&&counter===1){
      game.tea=2
      p.trailBoots=true
      line='获得雪地靴　·　脱战跑速提高 12%'
    }else if(!game.tea&&counter===1){
      line='驿站掌柜　「西边冬市的茶摊，正缺人帮忙呢。」'
    }
    p.hp=p.maxHp;p.mp=p.maxMp
    emit('fx',{kind:'heal',...p});emit('sound','collect');emit('notice',line)
    updateGoal();store()
    return true
  }
  function selectMission(){
    while(stage<missions.length&&missions[stage].every(m=>defeated.has(m.id)))stage++
    if(stage<missions.length){
      for(const m of missions[stage]){
        if(!defeated.has(m.id)&&!enemies.some(e=>e.id===m.id)){
          const e=spawn(m.kind,m.x,m.z)
          e.id=m.id;e.story=true
        }
      }
    }
    updateGoal()
  }
  function events(type,data){
    // Only a newly started spell can charge a ring. A series of storm pulses
    // still represents a single cast, and an interrupted input does not count.
    if(type==='fx'&&game.seal<3&&attunement.includes(data.kind)&&distance(p,shrine)<10&&defeated.has('wild8')){
      if(data.kind===attunement[game.seal]){
        game.seal++
        if(game.seal===3){
          p.mp=p.maxMp=360
          emit('fx',{kind:'heal',...p})
          emit('notice','星盘复苏　·　魔力上限永久提升 60')
        }else emit('notice','星环已点亮　·　'+prompts[game.seal])
        emit('sound','collect')
        store()
      }else emit('notice','星盘在等待　·　'+prompts[game.seal])
    }
    if(type==='kill'){
      defeated.add(data.id)
      if(data.story){
        const before=stage
        selectMission()
        if(before!==stage){
          pin=null
          if(stage===missions.length){emit('victory');emit('sound','victory')}
          else emit('notice','任务完成　✦　'+stages[stage].goal)
        }
      }
      store()
    }
    emit(type,data)
  }
  function updateGoal(){
    let candidates
    const counter=nearCounter()
    game.interaction=counter<0?'':counter===0&&!game.tea?'接下送茶委托':counter===1&&game.tea===1?'把奶茶交给掌柜':'喝杯热茶'
    if(game.seal<3&&(atShrine||(stage===stages.length&&taken.size===crystals.length&&visited.size===sites.length))){
      const guardian=enemies.find(e=>e.id==='wild8'&&e.hp)
      game.quest={title:'奇遇 · 星辉石阵',goal:guardian?'击败守阵魔像':prompts[game.seal],count:game.seal+' / 3'}
      candidates=[guardian??shrine]
    }else if(game.tea===1&&!p.battle&&!pin){
      game.quest={title:'委托 · 雪路送茶',goal:'送往新村驿站茶摊',count:'0 / 1'}
      candidates=[teaCounters[1]]
    }else if(stage<stages.length) {
      const info=stages[stage]
      candidates=enemies.filter(e=>e.story&&e.hp)
      game.quest={title:info.title,goal:info.goal,count:(info.spots.length-candidates.length)+' / '+info.spots.length}
    }else if(taken.size<crystals.length){
      candidates=crystals.filter((_,i)=>!taken.has(i))
      game.quest={title:'探索 · 雪境遗珍',goal:'收集散落的冰晶',count:taken.size+' / '+crystals.length}
    }else if(visited.size<sites.length){
      candidates=sites.filter((_,i)=>!visited.has(i))
      game.quest={title:'探索 · 雪山行记',goal:'发现雪境地标',count:visited.size+' / '+sites.length}
    }else if(game.tea<2&&enemies.every(e=>!e.hp)){
      game.quest={title:'委托 · 雪路送茶',goal:game.tea?'送往新村驿站茶摊':'到老村冬市接取委托',count:'0 / 1'}
      candidates=[teaCounters[game.tea]]
    }else{
      candidates=enemies.filter(e=>e.hp)
      game.quest=candidates.length?{title:'探索 · 余寒未尽',goal:'清剿游荡的魔物',count:candidates.length+' 只'}:{title:'雪境安宁',goal:'已完成全部探索',count:'✓'}
    }
    game.goal=pin??candidates.reduce((a,b)=>!a||distance(b,p)<distance(a,p)?b:a,null)
    game.trail=route(p,pin??(teaCounters.includes(game.goal)?game.goal:null))
    game.pin=pin
  }
  function waypoint(point){
    pin=point?{x:clamp(point.x,-limit,limit),z:clamp(point.z,-limit,limit)}:null
    // Snap map taps inside a wall to a place the player can actually reach.
    if(pin)for(let i=0;i<3;i++)move(pin,0,0,.52)
    updateGoal()
    if(pin&&game.trail.length&&distance(pin,game.trail.at(-1))>2.9){
      Object.assign(pin,game.trail.at(-1))
    }
  }
  function revive(){
    if(!safeSite(game.checkpoint))game.checkpoint=0
    const c=sites[game.checkpoint]
    combat.respawn(c.x,c.z)
    p.yaw=game.yaw=c.yaw??0
    atShrine=distance(p,shrine)<10
    emit('respawn',p)
    emit('fx',{kind:'heal',...p})
  }
  function travel(i) {
    if(!visited.has(i)||!safeSite(i)||p.battle||!p.hp)return false
    game.checkpoint=i
    pin=null;revive();updateGoal();store()
    return true
  }
  function step(dt,input){
    combat.update(dt,input)
    if(!p.hp)return
    atShrine=distance(p,shrine)<10
    noticeTime=Math.max(0,noticeTime-dt)
    if(Math.max(Math.abs(p.x),Math.abs(p.z))>limit-1&&!noticeTime){
      noticeTime=5;emit('notice','前方风雪过境，请沿山谷返回')
    }
    sites.forEach((s,i)=>{
      if(distance(p,s)>=8)return
      const found=!visited.has(i)
      if(found){
        visited.add(i)
        emit('notice','发现地标　·　'+s.name);emit('sound','collect')
      }
      if(game.checkpoint!==i&&!p.battle&&safeSite(i)) {
        game.checkpoint=i
        store()
      }else if(found)store()
    })
    crystals.forEach((c,i)=>{
      if(distance(p,c)<1.85&&!taken.has(i)){
        taken.add(i);p.hp=Math.min(p.maxHp,p.hp+300);p.mp=p.maxMp
        emit('fx',{kind:'heal',...p});emit('sound','collect')
        emit('notice','拾取冰晶　'+taken.size+' / '+crystals.length+'　·　恢复生命与魔力')
        store()
      }
    })
    if(pin&&distance(p,pin)<3) {pin=null;emit('notice','已到达标记位置')}
    updateGoal()
  }
  return game
}
