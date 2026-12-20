import {createCombat} from './combat.js'
import {distance,move,height,crystals,sites,limit,clamp} from './land.js'

const stages=[
  {title:'主线 · 村口狼影',goal:'击退村口的霜狼',kind:'wolf',spots:[[2.7,33],[-2.4,29],[4.7,27]]},
  {title:'主线 · 冰封北岸',goal:'过桥击碎冰岩魔像',kind:'golem',spots:[[-6,-41],[1,-46]]},
  {title:'主线 · 霜龙之歌',goal:'讨伐霜龙「霜魇」',kind:'dragon',spots:[[10,-111]]}
]
const roamers=[['wolf',85,47],['wolf',89,45],['golem',-92,71],['wolf',-58,-61],['wolf',-49,-62],
 ['golem',108,-89],['wolf',-8,118],['wolf',-13,122],['golem',-99,-107],['wolf',52,-66],['wolf',49,-63]]
const saveKey='hemu:journey-v1'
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
  let stage=0,pin=null,noticeTime=0
  const combat=createCombat({move:(p,x,z,r)=>move(p,x,z,r,buildings),height:groundHeight,emit:events,buildings})
  const {player:p,enemies,spawn}=combat
  const game={...combat,visited,taken,yaw:0,step,travel,waypoint,store,revive,safeSite}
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
    updateGoal()
  }
  function store(){
    try{
      localStorage.setItem(saveKey,JSON.stringify({defeated:[...defeated],visited:[...visited],taken:[...taken],checkpoint:game.checkpoint}))
      game.unsaved=false
      return true
    }catch{game.unsaved=true;return false}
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
    if(stage<stages.length) {
      const info=stages[stage]
      candidates=enemies.filter(e=>e.story&&e.hp)
      game.quest={title:info.title,goal:info.goal,count:(info.spots.length-candidates.length)+' / '+info.spots.length}
    }else if(taken.size<crystals.length){
      candidates=crystals.filter((_,i)=>!taken.has(i))
      game.quest={title:'探索 · 雪境遗珍',goal:'收集散落的冰晶',count:taken.size+' / '+crystals.length}
    }else if(visited.size<sites.length){
      candidates=sites.filter((_,i)=>!visited.has(i))
      game.quest={title:'探索 · 雪山行记',goal:'发现雪境地标',count:visited.size+' / '+sites.length}
    }else{
      candidates=enemies.filter(e=>e.hp)
      game.quest=candidates.length?{title:'探索 · 余寒未尽',goal:'清剿游荡的魔物',count:candidates.length+' 只'}:{title:'雪境安宁',goal:'已完成全部探索',count:'✓'}
    }
    game.goal=pin??candidates.reduce((a,b)=>!a||distance(b,p)<distance(a,p)?b:a,null)
    game.pin=pin
  }
  function waypoint(point){
    pin=point?{x:clamp(point.x,-limit,limit),z:clamp(point.z,-limit,limit)}:null
    updateGoal()
  }
  function revive(){
    if(!safeSite(game.checkpoint))game.checkpoint=0
    const c=sites[game.checkpoint]
    combat.respawn(c.x,c.z)
    game.yaw=0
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
