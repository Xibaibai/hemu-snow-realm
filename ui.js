import {createAtlas,bearing,atlasPoint} from './atlas.js'
import {area,sites,distance,crystals,height} from './land.js'
import {skills} from './combat.js'
import {Vector3} from 'three'
export const $=id=>document.getElementById(id)
const iconPaths={
 blade:'<path d="M5 19 18 6m-2-2 6-2-2 6-9 9-4-4zM4 12l8 8m-9-2 3 3"/>',
 book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 9l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1"/>',
 sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
 gear:'<circle cx="12" cy="12" r="3.4"/><path d="m10 2-.7 2.6L7 5.8 4.6 5 2 9l2.1 1.8v2.4L2 15l2.6 4 2.4-.8 2.3 1.2L10 22h4l.7-2.6 2.3-1.2 2.4.8 2.6-4-2.1-1.8v-2.4L22 9l-2.6-4-2.4.8-2.3-1.2L14 2Z"/>',
 pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
 quest:'<path fill="#b3762f88" d="M12 1 22 12 12 23 2 12Z"/><path stroke-width="2.4" d="M12 7v6m0 3v.3"/>',
 marker:'<path fill="#ab6419" stroke="#fffbe1" d="M12 1 22 12 12 23 2 12Z"/><path fill="#ffdf65" d="m12 5 6 7-6 7-6-7Z"/>',
 mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 5v5"/>',
 jump:'<path d="M12 18V4M5 11l7-7 7 7M4 20h16"/>',
 close:'<path d="m5 5 14 14M5 19 19 5"/>'
}
const icon=key=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+iconPaths[key]+'</svg>'
const controls=[
 ['ice','Q','霜晶绽放','50% 0','冻结前方目标及周围的敌人'],
 ['fire','E','天火坠星','100% 0','召唤陨星，炸飞范围内的敌人'],
 ['storm','R','雷霆审判','0 100%','引落六轮雷击，覆盖大片区域'],
 ['dash','Shift','疾风闪','100% 100%','向移动方向翻滚，短暂无敌'],
 ['attack','左键','流光斩','50% 100%','按住连续挥剑，第三击回旋斩'],
 ['jump','空格','跳跃','','跃过围栏']
]
function text(id,value){let el=$(id);if(el.textContent!==String(value))el.textContent=value}
export function createUI(api){
  const drawMap=createAtlas(),v=new Vector3()
  const tagMap=new Map(),numbers=[],buttons={}
  let mapTime=-1,msgTime=0,panel='',timer=0
  const info={wolf:['霜狼',1.84],golem:['冰岩魔像',3.46],dragon:['霜魇',5.6]}
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
  function soundUI(){
    $('sound').innerHTML=icon(api.settings.mute?'mute':'sound')
    $('sound').title=api.settings.mute?'开启声音':'关闭声音'
  }
  $('sound').onclick=()=>{api.change('mute',!api.settings.mute);soundUI()}
  soundUI()
  for(const [name,key,label,pos,desc] of controls){
    const el=document.createElement('button'),s=skills[name]
    el.dataset.name=name;el.className='skill'
    el.ariaLabel=label
    el.title=label+'　'+key+'\n'+desc+(s?'\n魔力 '+s.cost+'　冷却 '+s.cd+' 秒':'')
    el.innerHTML=(name==='jump'?icon('jump'):'<i class="art" style="background-position:'+pos+'"></i>')+'<span class="cool"></span><kbd>'+key+'</kbd>'
    $('skills').append(el);buttons[name]=el
    el.onpointerdown=e=>{
      if(e.button!==0)return
      e.preventDefault();el.setPointerCapture(e.pointerId)
      if(!api.paused())api.action(name,true)
    }
    el.onlostpointercapture=()=>api.action(name,false)
    el.onclick=e=>{if(!e.detail){api.action(name,true);api.action(name,false)}}
  }
  function createTag(className,html){
    const el=document.createElement('div')
    el.className=className;el.innerHTML=html
    $('worldUI').appendChild(el)
    return el
  }
  const mark=createTag('waypoint','<strong></strong><span>'+icon('marker')+'</span>')
  function position(el,camera,x,y,z,offset=0,scale=1){
    v.set(x,y,z).project(camera)
    el.hidden=v.z<0||v.z>1||Math.abs(v.x)>1.05||Math.abs(v.y)>1.05
    if(!el.hidden)el.style.transform='translate('+Math.round((v.x+1)*innerWidth/2)+'px,'+Math.round((1-v.y)*innerHeight/2+offset)+'px) translate(-50%,-100%) scale('+scale+')'
  }
  function damage(target,num,heavy){
    const hurt=!target.kind
    const boss=target.kind==='dragon'
    const lane=numbers.filter(n=>n.target===target).length%3
    const height=hurt?2.1:boss?3.46:info[target.kind][1]+.18
    numbers.push({el:createTag('damage'+(heavy?' big':'')+(hurt?' hurt':''),(hurt?'−':'')+num),
      target,boss,lane,x:target.x,y:target.y+height,z:target.z,t:0})
  }
  function notice(str){
    msgTime=2.45;text('message',str);$('message').style.opacity=1
  }
  function update(dt,game,camera){
    const {player:p,quest,goal,enemies}=game
    timer+=dt
    $('unsaved').hidden=!game.unsaved
    if(msgTime>0&&(msgTime-=dt)<=0)$('message').style.opacity=0
    if(mapTime<timer){
      mapTime=timer+.06
      bearing($('bearing'),game.yaw,p,goal);drawMap($('mini'),game)
      $('place').lastElementChild.textContent=area(p)
    }
    for(const key of ['hp','mp']){
      const max=key==='hp'?p.maxHp:p.maxMp
      $(key).style.transform='scaleX('+p[key]/max+')'
      text(key+'Text',Math.ceil(p[key])+' / '+max)
    }
    text('level',p.level)
    text('questTitle',quest.title);text('questText',quest.goal);text('count',quest.count)
    $('combo').hidden=p.combo<2||!p.hp
    $('combo').firstChild.textContent=p.combo
    for(const [name,s] of Object.entries(skills)){
      const el=buttons[name],cd=p.cd[name],u=el.querySelector('.cool')
      el.classList.toggle('costly',p.mp<s.cost&&!cd)
      u.textContent=cd?(cd<1?cd.toFixed(1):Math.ceil(cd)):''
      u.style.background=cd?'conic-gradient(#061325d6 '+cd/s.cd*360+'deg,#05132450 0)':''
    }
    for(const [name,el] of Object.entries(buttons))el.classList.toggle('pressed',p.action===name||(name==='attack'&&p.action.startsWith('slash')))
    for(const [e,el] of tagMap)if(!enemies.includes(e)||!e.hp){el.remove();tagMap.delete(e)}
    let boss=null
    for(const e of enemies){
      if(!e.hp)continue
      const d=distance(p,e)
      if(e.kind==='dragon'&&d<23)boss=e
      if(d>18||boss===e){if(tagMap.has(e))tagMap.get(e).hidden=true;continue}
      if(!tagMap.has(e))tagMap.set(e,createTag('tag',info[e.kind][0]+'<div><b></b></div>'))
      const el=tagMap.get(e)
      el.querySelector('b').style.width=e.hp/e.maxHp*100+'%'
      position(el,camera,e.x,e.y+info[e.kind][1],e.z)
    }
    $('boss').hidden=!boss
    $('compass').hidden=!!boss
    if(boss)$('boss').querySelector('i').style.width=boss.hp/boss.maxHp*100+'%'
    for(let i=numbers.length-1;i>=0;i--){
      const n=numbers[i]
      n.t+=dt
      if(n.t>.82){n.el.remove();numbers.splice(i,1);continue}
      n.el.style.opacity=Math.min(1,(.82-n.t)*4)
      const rise=1-Math.pow(1-n.t/.82,2)
      const shift=(n.boss?[1,-1,1.24]:[-.36,.54,-.61])[n.lane]
      v.set(n.x,n.y,n.z).project(camera)
      const px=(v.x+1)*innerWidth*.5+shift*((n.boss?95:28)+rise*36)
      const py=Math.max(n.boss?123:35,(1-v.y)*innerHeight*.5-(n.boss?0:40)-rise*(n.boss?39:64))
      n.el.hidden=v.z<0||v.z>1||Math.abs(v.x)>1.12
      const punch=.94+Math.max(0,.29-2.23*n.t)
      n.el.style.transform='translate('+Math.round(px)+'px,'+Math.round(py)+'px) translate(-50%,-50%) scale('+punch+')'
    }
    if(goal&&distance(goal,p)>17.8&&!p.battle&&!boss){
      const d=distance(goal,p)
      mark.firstChild.textContent=Math.round(d)+' m'
      position(mark,camera,goal.x,height(goal.x,goal.z)+(goal.kind?info[goal.kind][1]:1.5)+.44,goal.z,Math.sin(timer*2.8)*3)
    }else mark.hidden=true
  }
  const close=()=>show('')
  const primary=(str,cb,secondary=false)=>{
    const el=document.createElement('button')
    el.className=secondary?'secondary':'primary';el.textContent=str;el.onclick=cb
    $('content').append(el)
    return el
  }
  function show(name){
    if((panel==='defeat'||panel==='victory')&&name!==panel && !api.game().player.hp)return
    if(panel==='victory'&&name) return
    if(panel===name&&name!=='defeat'&&name!=='victory')name=''
    panel=name
    $('overlay').hidden=!name
    api.pause(!!name)
    if(!name)return
    const game=api.game(),p=game.player,settings=api.settings
    const c=$('content')
    $('close').hidden=name==='defeat'
    $('panel').className=name
    c.replaceChildren()
    text('heading',({guide:'冒险手册',settings:'游戏设置',map:'禾木雪境',defeat:'暂别雪境',victory:'霜龙陨落',reset:'重启旅程'})[name])
    if(name==='settings'){
      c.innerHTML='<label class="option">画面质量<select id="quality"><option value="low">流畅</option><option value="high">高清</option><option value="ultra">超清</option></select></label><label class="option">镜头灵敏度<input id="sens" type="range" min=".4" max="2" step=".1"></label><label class="option">命中震动<input type="checkbox" id="shake"></label><label class="option">游戏声音<input type="checkbox" id="audio"></label><small>自动保存任务、冰晶和地标进度<br>下次从最近激活的安全地标出发</small>'
      if(game.unsaved)c.querySelector('small').textContent='浏览器存储不可用，进度仅保留至本次游戏结束'
      for(const key of ['sens','quality']){
        $(key).value=settings[key];$(key).oninput=()=>api.change(key,key==='sens'?Number($(key).value):$(key).value)
      }
      $('shake').checked=settings.shake;$('shake').onchange=()=>api.change('shake',$('shake').checked)
      $('audio').checked=!settings.mute;$('audio').onchange=()=>{api.change('mute',!$('audio').checked);soundUI()}
      primary('继续冒险',close);primary('重新开始',()=>show('reset'),true)
    }else if(name==='reset'){
      c.innerHTML='<p>重新开始将清除当前的等级、任务和探索进度。</p>'
      primary('保留进度',close);primary('确认重新开始',()=>{api.restart();close()},true)
    }else if(name==='guide'){
      c.innerHTML='<div class="row"><strong>移动与视角</strong><span>WASD 移动，空格跳跃，按住鼠标拖动转向，滚轮调整距离。方向键也可旋转镜头。</span></div><div class="row"><strong>探索</strong><span>M 打开地图。靠近绿晶回复生命与魔力，发现地标后可在脱战时传送。</span></div><div class="row"><strong>雪地破坏</strong><span>攻击命中雪地会留下凹坑和裂缝。重新开始旅程后痕迹清除。</span></div>'+controls.slice(0,5).map(([key,k,name,pos,desc])=>'<div class="row"><i class="art" style="background-position:'+pos+'"></i><strong>'+k+' · '+name+'</strong><span>'+desc+'</span></div>').join('')+'<p>法术自动瞄准镜头前方的敌人。看到红圈时闪避。<br>触屏可用左侧摇杆移动，拖动画面转向。</p>'
      c.querySelectorAll('.row')[2].insertAdjacentHTML('afterend','<div class="row"><strong>木屋破坏</strong><span>靠近木屋普攻，或朝木屋施法，可破坏局部结构。失去支撑的碎块会坠落。</span></div>')
      primary('返回雪境',close)
    }else if(name==='map'){
      c.innerHTML='<h3>'+game.quest.title+'　'+game.quest.goal+' '+game.quest.count+'</h3><p class="mapinfo">地标 '+game.visited.size+' / '+sites.length+'　 ·　冰晶 '+game.taken.size+' / '+crystals.length+'　 ·　击败 '+p.kills+'</p><canvas id="atlas" width="1024" height="1024"></canvas><div id="legend"><span><b style="color:#efc152">◆</b>目标</span><span><b style="color:#53c2fa">◆</b>地标</span><span><b style="color:#1ae8c5">◆</b>冰晶</span><span><b style="color:#f76665">●</b>魔物</span></div>'
      const action=primary(game.pin?'清除标记，追踪任务':'点击地图标记，选择地标传送',()=>{game.waypoint(null);close()},true)
      action.classList.add('travel')
      drawMap($('atlas'),game,true)
      $('atlas').onclick=ev=>{
        const spot=atlasPoint(ev)
        if(spot.site>=0&&game.visited.has(spot.site)){
          if(game.safeSite(spot.site)){
            action.disabled=p.battle
            action.textContent=p.battle?'战斗中无法传送':'传送至 '+sites[spot.site].name
            action.onclick=()=>{game.travel(spot.site);close()}
          }else{
            game.waypoint(sites[spot.site]);drawMap($('atlas'),game,true)
            action.disabled=false;action.textContent='附近有魔物，步行前往 '+sites[spot.site].name
            action.onclick=close
          }
        }else{
          game.waypoint(spot.site<0?spot:sites[spot.site])
          action.disabled=false;action.textContent=spot.site<0?'已标记目的地，开始导航':'前往 '+sites[spot.site].name+' · 尚未发现'
          action.onclick=close;drawMap($('atlas'),game,true)
        }
      }
    }else if(name==='defeat'){
      c.innerHTML='<p>风雪中失去了意识。已完成的任务和探索进度会保留。</p>'
      primary('在'+sites[game.safeSite(game.checkpoint)?game.checkpoint:0].name+'复苏',()=>{game.revive();close()})
    }else if(name==='victory'){
      c.innerHTML='<p>魔龙的冰翼碎成星光，禾木河畔重归宁静。<br>你已完成「霜龙之歌」主线。</p><h3>等级 '+p.level+'　·　击败 '+p.kills+'　·　冰晶 '+game.taken.size+' / '+crystals.length+'</h3>'
      primary('继续探索',close)
    }
    $('panel').scrollTop=0
  }
  for(const [id,name] of Object.entries({guide:'guide',more:'guide',minimap:'map',quest:'map',settings:'settings',close:''})){
    $(id).onclick=()=>show(name)
  }
  $('overlay').onpointerdown=e=>{if(e.target===$('overlay'))close()}
  return {show,close,update,notice,damage,clear(){for(const n of numbers)n.el.remove();numbers.length=0;msgTime=0;$('message').style.opacity=0}}
}
