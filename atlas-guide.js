import villageGuide from './map-data/hemu/地图.html?raw'
import {atlasPoint,siteIcon} from './atlas.js'
import {sites,crystals,distance} from './land.js'

const $=id=>document.getElementById(id)
const distanceTo=(p,destination)=>Math.round(distance(p,destination))+' m'
const info={
  village:'从灯笼下的雪道出发，向北走便能到达禾木桥。',
  bridge:'木桥连接两岸。留心北岸游荡的魔像。',
  birch:'西北坡的白桦林间有狼群出没。',
  dragon:'北方谷底的冰柱围成了霜魇的巢穴。',
  camp:'穿过东边村落，沿着炊烟寻找牧民的冬营地。',
  sunset:'从西坡俯瞰禾木河，沿河谷可回到村落。',
  lake:'寒星湖终年封冻，留心冰面上的魔像。',
  lookout:'沿村南的雪道登上观景台，可望见山谷与村落。'
}
// The bundled field guide gets its own opaque origin and receives no save data.
// Escape returns to the game atlas even after the frame's search field takes focus.
function fieldGuide(){
  const frame=document.createElement('iframe')
  frame.title='禾木村实景资料地图、商家和公交线路'
  frame.setAttribute('sandbox','allow-scripts allow-popups allow-popups-to-escape-sandbox')
  frame.referrerPolicy='no-referrer'
  const theme=`<style>
    header{padding:8px 14px}header h1{display:none}header p{margin:0}
    header,aside,.controls,.legend,.credit{background:#142f46}
    button{border-color:#53718a;background:#213f57}
    button.active,button:hover{background:#326470;border-color:#daba74}
    button.active{color:#ffe2a3}
    .map{min-height:0}.tabs button{font-weight:bold}
    h2{color:#ffe8b5}.entry.selected,.entry:hover{background:#25465c}
    @media(max-width:750px){.map{height:50vh;min-height:260px}.legend{font-size:10px;left:4px;padding:5px}aside{padding:12px}header p{font-size:11px}}
    @media(max-height:475px) and (min-width:610px){body{display:flex;height:100dvh}main{display:grid;grid-template-columns:1fr 240px}.map{min-height:0;height:auto}.legend{display:none}header{display:none}}
  </style>`
  const keyboard=`<script>
    window.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!e.isComposing&&!e.repeat)parent.postMessage('hemu-return-map','*')
    })
  </script>`
  frame.srcdoc=villageGuide.replace('</head>',theme+'</head>').replace('</body>',keyboard+'</body>')
  return frame
}
export function mountAtlas(content,game,drawMap,close){
  const {quest,player:p,visited}=game
  content.innerHTML=`
    <div id="atlasSwitch">
      <button id="gameTab" aria-controls="adventureAtlas" aria-pressed="true">冒险地图</button>
      <button id="guideTab" aria-controls="fieldGuide" aria-pressed="false">禾木实景资料</button>
    </div>
    <section id="adventureAtlas">
      <div class="chart">
        <canvas id="atlas" width="1024" height="1024" aria-label="雪境冒险地图，选择右侧地标或点击地图导航"></canvas>
        <div id="legend"><span><b style="color:#96ceff">▲</b>当前位置</span><span><b style="color:#efc152">◆</b>目标</span><span><b style="color:#1ae8c5">◆</b>冰晶</span><span><b style="color:#f76665">●</b>魔物</span></div>
      </div>
      <aside id="atlasDetails">
        <div class="mission"><strong>${quest.title}</strong><div>${quest.goal}<b>${quest.count}</b></div></div>
        <div class="mapStats"><span>地标 <b>${visited.size} / ${sites.length}</b></span><span>冰晶 <b>${game.taken.size} / ${crystals.length}</b></span><span>击败 <b>${p.kills}</b></span></div>
        <div id="mapDirectory" aria-label="地标列表"></div>
        <div id="travelInfo" aria-live="polite">
          <div><strong id="destination"></strong><span id="distance"></span></div>
          <p id="itinerary"></p>
          <button class="travel primary"></button>
          <button id="pinClear" hidden>清除标记，追踪任务</button>
        </div>
      </aside>
    </section>
    <section id="fieldGuide" hidden>
      <div>实景参考 · 公开记录可能有误，店铺与公交请以当地信息为准。</div>
    </section>`
  const el=$('atlas'),entries=$('mapDirectory'),action=content.querySelector('.travel')
  const route=$('itinerary'),title=$('destination'),range=$('distance'),clear=$('pinClear')
  let selected=-1,frame
  function reset(){
    game.waypoint(null)
    select(null)
  }
  clear.onclick=reset
  function select(spot){
    selected=spot?.site??-1
    const s=sites[selected],found=visited.has(selected)
    const safe=found&&game.safeSite(selected)
    for(const entry of entries.children)entry.setAttribute('aria-pressed',String(+entry.dataset.site===selected))
    if(s){
      title.textContent=s.name
      range.textContent=distanceTo(p,s)
      const clue=s.type==='shrine'?(game.seal===3?'星辉封印已解除，魔力上限已提升 60。':
        '先击败西北魔像，在星盘 10 米内依次施放冰、火、雷。已点亮 '+(game.seal||0)+' / 3。'):s.description||info[s.type]
      route.textContent=s.type==='market'&&!game.tea?'找北排蓝篷下的茶摊，按 F 接取送茶委托。沿西桥还能前往水磨坊。':s.type==='inn'&&game.tea===1?'把热奶茶交给北排橙色布篷下的掌柜，按 F 领取雪地靴。':clue
      action.disabled=safe&&!!p.battle
      if(safe){
        action.textContent=p.battle?'战斗中无法传送':'传送至 '+s.name
        action.onclick=()=>{if(game.travel(selected))close()}
      }else{
        game.waypoint(s)
        action.textContent=found?'附近有魔物，步行前往':'导航至 '+s.name
        action.onclick=close
      }
      const row=entries.children[selected]
      entries.scrollTop=row.offsetTop-(entries.clientHeight-row.offsetHeight)/2
    }else{
      if(spot)game.waypoint(spot)
      title.textContent=game.pin?'自定义标记':'雪境漫游'
      range.textContent=game.pin?distanceTo(p,game.pin):''
      route.textContent=game.pin?'金色虚线指引你沿雪道和木桥靠近标记处。':'点击地图设置标记，或选择地标。发现地标并清除附近魔物后即可传送。'
      action.disabled=false
      action.textContent=game.pin?'开始导航':'返回雪境'
      action.onclick=close
    }
    clear.hidden=!game.pin
    drawMap(el,game,true,selected)
  }
  for(const [i,s] of sites.entries()){
    const entry=document.createElement('button')
    entry.dataset.site=i
    const known=visited.has(i)
    entry.className=known?'known':'unknown'
    entry.innerHTML=`<svg aria-hidden="true" viewBox="-10 -10 20 20"><path d="${siteIcon(s.type)}"/></svg>
      <strong>${s.name}</strong><small>${!known?'未发现':game.safeSite(i)?'已发现':'有魔物'}</small><span>${distanceTo(p,s)}</span>`
    entry.onclick=()=>select({site:i})
    entries.append(entry)
  }
  el.onclick=ev=>select(atlasPoint(ev))
  el.onpointermove=ev=>{el.style.cursor=atlasPoint(ev).site>=0?'pointer':'crosshair'}
  select(null)
  function switchToGuide(show){
    if(show&&!frame){
      frame=fieldGuide()
      $('fieldGuide').append(frame)
    }
    $('adventureAtlas').hidden=show
    $('fieldGuide').hidden=!show
    $('gameTab').setAttribute('aria-pressed',String(!show))
    $('guideTab').setAttribute('aria-pressed',String(show))
    $('panel').classList.toggle('field',show)
    $('panel').scrollTop=0
  }
  $('guideTab').onclick=()=>switchToGuide(true)
  $('gameTab').onclick=()=>switchToGuide(false)
  function returnToMap(e){
    if(frame&&e.source===frame.contentWindow&&e.data==='hemu-return-map'){
      switchToGuide(false)
      $('gameTab').focus()
    }
  }
  window.addEventListener('message',returnToMap)
  return ()=>{
    window.removeEventListener('message',returnToMap)
    frame?.remove()
  }
}
