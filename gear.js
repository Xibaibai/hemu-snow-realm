/* Equipment belongs to the existing adventure save. Catalog IDs are permanent. */
const gear60 = {
 steel:  {slot:'weapon', name:'霜刃', text:'均衡的三连斩，蓄力击破格挡', color:'#98e6ff'},
 rime:   {slot:'weapon', name:'凝霜细剑', text:'冰附魔 · 轻快突刺，攻速 +16%', price:12, color:'#65cfff'},
 ember:  {slot:'weapon', name:'熔金重剑', text:'火附魔 · 大幅横扫，剑伤 +32%，攻速 −10%', price:18, gems:2, color:'#ff995d'},
 hat:    {slot:'hat', name:'松雪绒帽', text:'受到伤害 −4%', price:6, color:'#fdad84'},
 scarf:  {slot:'scarf', name:'极光围巾', text:'全系魔法伤害 +5%', price:8, color:'#54edd8'},
 cloak:  {slot:'cloak', name:'星河披风', text:'受到伤害 −10%', price:15, gems:1, color:'#b69dff'},
 boots:  {slot:'boots', name:'冰爪雪靴', text:'雪板抓地 +7%', price:10, color:'#ffce79'},
 cedar:  {slot:'board', name:'雪松', text:'均衡板 · 稳定起步，适合熟悉雪道', color:'#ffb470'},
 edge:   {slot:'board', name:'游隼', text:'竞速板 · 速度 +16%，抓地 −8%', price:10, color:'#ff7e6a'},
 drift:  {slot:'board', name:'绿松石', text:'刻滑板 · 抓地 +25%，速度 −5%', price:10, color:'#62eac5'},
 kite:   {slot:'board', name:'风筝', text:'自由式 · 跳跃 +25%，抓地 +5%', price:12, gems:1, color:'#ce97ff'},
 r: {slot:'focus',name:'冰霜新星',text:'冰',color:'#80d9ff'},
 f: {slot:'focus',name:'火焰旋涡',text:'火',color:'#ff9160'},
 t: {slot:'focus',name:'连锁闪电',text:'雷',color:'#d9a2ff'},
 u: {slot:'focus',name:'风暴之刃',text:'风',color:'#75edd9'},
 i: {slot:'focus',name:'陨星',text:'陨星',color:'#ffc26f'},
 o: {slot:'focus',name:'重力井',text:'重力',color:'#c294ff'}
}
const gearTabs60={weapon:'武器',wear:'服饰',board:'雪板',focus:'魔法'}
const gearHints60={
 weapon:'强化每阶增加 10% 剑伤。角色每升一级增加 2% 剑伤，最多 20%。',
 wear:'帽子、围巾、披风和雪靴可同时穿戴。再次点按即可卸下。',
 board:'切换板型后，下次滑行生效。强化每阶增加 4% 速度。',
 focus:'专精 +15%，每阶强化 +10%。试试冰接雷或剑、火接风、重力接陨星。'
}
function restoreGear60(raw){
 const gear={weapon:'steel',board:'cedar',hat:'',scarf:'',cloak:'',boots:'',focus:'',owned:[],ranks:{}}
 for(const [id,item] of Object.entries(gear60)){
  if(item.price&&!(Array.isArray(raw?.owned)&&raw.owned.includes(id)))continue
  gear.owned.push(id)
  if(raw?.[item.slot]===id)gear[item.slot]=id
  let rank=raw?.ranks?.[id]
  if(Number.isInteger(rank)&&rank>=1&&rank<=3&&item.slot in gearTabs60)gear.ranks[id]=rank
 }
 return gear
}
function gearValues60(g,level){
 const rank=id=>g.ranks[id]||0
 const spell={}
 for(const k of 'rftuio')spell[k]=1+(g.focus===k?.15:0)+rank(k)*.1+(g.scarf?.05:0)
 const {weapon,board}=g
 return {
  damage:1+(weapon==='ember'?.32:0)+rank(weapon)*.10+Math.min(10,level-1)*.02,
  attack:weapon==='rime'?1.16:weapon==='ember'?.9:1,
  element:weapon==='rime'?'r':weapon==='ember'?'f':'',
  defense:1-(g.hat?.04:0)-(g.cloak?.1:0),spell,
  speed:1+(board==='edge'?.16:board==='drift'?-.05:0)+rank(board)*.04,
  grip:1+(board==='edge'?-.08:board==='drift'?.25:board==='kite'?.05:0)+(g.boots?.07:0),
  jump:board==='kite'?1.25:1
 }
}
let gearCache60,gearLevel60,gearTab60='weapon',paintBoard60
function gearStats(){
 const level=level60()
 if(!gearCache60||gearLevel60!==level){
  gearCache60=gearValues60(progress.gear,level)
  gearLevel60=level
 }
 return gearCache60
}
// Keep the village's shared mesh material cache untouched.
function boardFinish60(){
 const finishes={cedar:[0x145884,0xed4326,0xffd161],edge:[0x792231,0xff5339,0xffebae],drift:[0x104c53,0x39e0ab,0xe4fff2],kite:[0x632781,0xf390dc,0xbfdeff]}
 const pieces=[]
 for(const m of board.children){
  if(!m.isMesh)continue
  const band=m.scale.x===.036?2:m.scale.z!==.19?-1:!m.position.z?2:abs(m.position.z)>.7?1:0
  if(band<0)continue
  m.material=m.material.clone()
  pieces.push({m,band})
 }
 return id=>{for(const {m,band} of pieces)m.material.color.set(finishes[id][band])}
}
function updateGear60(){
 gearCache60=null
 cat.equip(progress.gear)
 paintBoard60(progress.gear.board)
}
function gearCost60(id,forge){
 const item=gear60[id]
 if(!forge)return {coins:item.price||0,gems:item.gems||0,level:1}
 const tier=(progress.gear.ranks[id]||0)+1
 return {coins:tier*5,gems:tier,level:tier}
}
function gearPrice60(cost){
 return [cost.coins+' 雪币',cost.gems?cost.gems+' 雪晶':''].filter(Boolean).join(' · ')
}
function chooseGear60(id,forge){
 const g=progress.gear,item=gear60[id],slot=item.slot
 const owned=g.owned.includes(id)
 const rank=g.ranks[id]||0
 if(forge&&(!owned||rank>=3||!(slot in gearTabs60)))return
 if(!owned||forge){
  const cost=gearCost60(id,forge)
  if(level60()<cost.level||progress.money<cost.coins||progress.crystals<cost.gems)return
  progress.money-=cost.coins
  progress.crystals-=cost.gems
 }
 let message
 if(forge){
  g.ranks[id]=rank+1
  message=item.name+' 已强化至 +'+(rank+1)
 }else{
  if(!owned)g.owned.push(id)
  const remove=g[slot]===id&&!['weapon','board'].includes(slot)
  g[slot]=remove?'':id
  message=(remove?'已卸下':!owned?'已锻造并装备':slot==='focus'?'已专精':'已装备')+item.name
 }
 updateGear60()
 save()
 drawGear60(message)
}
const gearIcons60={
 weapon:'M6 18 18 6l5-1-1 5L10 22zM5 15l8 8M4 24l5-5',
 board:'M4 21 18 5c4-5 11 1 7 5L10 25c-4 4-10 0-6-4zM9 16l5 5M15 10l5 5',
 hat:'M4 18h20v5H4zM6 18Q5 7 14 7T22 18M12 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 scarf:'M5 8Q14 5 23 8v7Q14 18 5 15zM10 17v7h6v-7M18 16l2 6 5-2-3-5',
 cloak:'M9 6 3 22l6 2 5-3 5 3 6-2L19 6l-5 3zM12 10l-2 9M16 10l2 9',
 boots:'M6 5h11l-1 10c4 0 8 1 8 7H5l1-17zM6 9h10M6 19h17',
 focus:'M14 2 25 14 14 26 3 14zM14 8v12M8 14h12'
}
function gearRow60([id,item]){
 const g=progress.gear,owned=g.owned.includes(id),active=g[item.slot]===id
 const rank=g.ranks[id]||0
 const costButton=(label,forge)=>{
  const cost=gearCost60(id,forge)
  const level=level60()>=cost.level
  const enough=level&&progress.money>=cost.coins&&progress.crystals>=cost.gems
  return '<button data-'+(forge?'forge':'gear')+'="'+id+'" '+(enough?'':'disabled')+'>'+
   label+'<small>'+(level?gearPrice60(cost):'需要 '+cost.level+' 级')+'</small></button>'
 }
 const fixed=active&&['weapon','board'].includes(item.slot)
 let actions=!owned?costButton('锻造并装备',false):
  '<button data-gear="'+id+'" '+(fixed?'disabled':'')+'>'+(fixed?'已装备':active?'卸下':item.slot==='focus'?'专精':'装备')+'</button>'
 if(owned&&item.slot in gearTabs60&&rank<3)actions+=costButton('强化 +'+(rank+1),true)
 const text=item.slot==='focus'?item.text+'系伤害 +'+Math.round((gearStats().spell[id]-1)*100)+'%':item.text
 return '<div class="kitRow'+(active?' wearing':'')+'" style="--tint:'+item.color+'">'+
  '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="'+gearIcons60[item.slot]+'"/></svg>'+
  '<div class="kitItem"><strong>'+item.name+(rank?' +'+rank:'')+'</strong>'+(active?'<em>使用中</em>':'')+'<small>'+text+'</small></div>'+
  '<div class="kitActions">'+actions+'</div></div>'
}
function drawGear60(message=''){
 const level=level60(),g=gearStats()
 $('kitLevel').textContent='Lv. '+level+'　'+progress.xp%100+' / 100 经验'
 $('kitMoney').textContent=progress.money+' 雪币'
 $('kitCrystal').textContent=progress.crystals+' 雪晶'
 $('kitHint').textContent=gearHints60[gearTab60]
 $('kitResult').textContent=message||'挑战首领可获得雪晶，送货或滑雪可赚取雪币。'
 for(const b of $('kitTabs').children)b.setAttribute('aria-pressed',b.dataset.tab===gearTab60)
 const rows=Object.entries(gear60).filter(([,item])=>gearTab60==='wear'?!(item.slot in gearTabs60):item.slot===gearTab60)
 const percent=k=>Math.round(100*g[k])+'%'
 $('kitStats').textContent=gearTab60==='board'?'速度 '+percent('speed')+'　抓地 '+percent('grip')+'　跳跃 '+percent('jump'):
  gearTab60==='focus'?'当前专精　'+(gear60[progress.gear.focus]?.name||'未选择'):
  '剑伤 '+percent('damage')+'　攻速 '+percent('attack')+'　减伤 '+Math.round((1-g.defense)*100)+'%'
 $('kitList').innerHTML=rows.map(gearRow60).join('')
}
function toggleGear(){
 const panel=$('gearPanel')
 if(panel.open){panel.close();return}
 if(practice||battle||ride||contest||lift||!$('chart').hidden||$('settingsPanel').open)return
 cancelCharge();keys.clear();drag=null
 drawGear60()
 panel.showModal()
}
function initGear(){
 progress.gear=restoreGear60(progress.gear)
 if(!Number.isSafeInteger(progress.crystals)||progress.crystals<0)progress.crystals=0
 paintBoard60=boardFinish60()
 updateGear60()
 const panel=document.createElement('dialog')
 panel.id='gearPanel'
 panel.setAttribute('aria-labelledby','kitTitle')
 panel.innerHTML='<header><div><h2 id="kitTitle">雪境工坊</h2><span id="kitLevel"></span></div>'+
  '<div class="kitWallet"><b id="kitMoney"></b><b id="kitCrystal"></b></div><button id="kitClose">返回</button></header>'+
  '<nav id="kitTabs" aria-label="装备分类">'+Object.entries(gearTabs60).map(([key,name])=>'<button data-tab="'+key+'">'+name+'</button>').join('')+'</nav>'+
  '<div class="kitScroll"><div id="kitStats"></div><div id="kitHint"></div><div id="kitList"></div></div>'+
  '<div id="kitResult" role="status"></div>'
 document.body.append(panel)
 $('kitClose').onclick=toggleGear
 panel.onclose=()=>{keys.clear();drag=null}
 $('kitTabs').onclick=e=>{
  const tab=e.target.closest('[data-tab]')
  if(!tab)return
  gearTab60=tab.dataset.tab
  drawGear60()
  panel.querySelector('.kitScroll').scrollTop=0
 }
 $('kitList').onclick=e=>{
  const button=e.target.closest('button')
  if(!button||button.disabled)return
  chooseGear60(button.dataset.gear||button.dataset.forge,!!button.dataset.forge)
 }
}
