export const isTouch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
export function initTouch({canvas,keys,press,rotate,pinch,aim,cancelCharge}){
 const el=id=>document.getElementById(id)
 document.body.classList.add('mobile')
 const pad=document.createElement('div')
 pad.id='touchPad'
 pad.innerHTML='<div id="stick" aria-label="移动，推到边缘跑步"><i></i></div><div id="actions"></div><div id="skills" hidden></div>'
 document.body.append(pad)
 const stick=el('stick'),actions=el('actions'),skills=el('skills')
 const held=new Map(),views=new Map(),directions=new Set()
 let owner=null,mode='',stickCenter,lastMove
 function stopStick(){
  for(const k of directions)keys.delete(k)
  directions.clear()
  owner=lastMove=null
  stick.firstChild.style.transform=''
  stick.classList.remove('running')
 }
 function move(e){
  if(owner!==e.pointerId)return
  lastMove=e
  const [cx,cy,r]=stickCenter,x=(e.clientX-cx)/r,y=(e.clientY-cy)/r,d=Math.hypot(x,y)
  const scale=r*.69/Math.max(1,d)
  stick.firstChild.style.transform='translate('+x*scale+'px,'+y*scale+'px)'
  const hanging=mode==='hang'
  stick.classList.toggle('running',!hanging&&d>.79)
  for(const k of directions)keys.delete(k)
  directions.clear()
  if(d<.14)return
  if(Math.abs(x)>.38*d)directions.add(x>0?'d':'a')
  if(!hanging&&Math.abs(y)>.38*d)directions.add(y>0?'s':'w')
  if(!hanging&&d>.79)directions.add('shift')
  for(const k of directions)keys.add(k)
 }
 stick.onpointerdown=e=>{
  if(owner!==null)return
  const b=stick.getBoundingClientRect()
  stickCenter=[b.x+b.width/2,b.y+b.height/2,b.width/2]
  owner=e.pointerId;stick.setPointerCapture(owner);move(e)
 }
 stick.onpointermove=move
 stick.onlostpointercapture=e=>{if(owner===e.pointerId)stopStick()}
 function reset(keepStick=false){
  cancelCharge()
  if(keepStick!==true)stopStick()
  for(const k of held.values())keys.delete(k)
  held.clear();views.clear();skills.hidden=true
  pad.querySelectorAll('.held').forEach(b=>b.classList.remove('held'))
 }
 // Capture on the permanent pad. Replacing the buttons at takeoff must not
 // release jump early or leave it stuck when the finger lifts in mid-air.
 function releaseAction(e){
  const k=held.get(e.pointerId)
  if(!k)return
  held.delete(e.pointerId)
  if(e.type==='pointercancel'&&(k==='l'||k===' '))cancelCharge()
  keys.delete(k)
  for(const b of pad.querySelectorAll('.held'))if(b.dataset.key.toLowerCase()===k){
   b.classList.remove('held')
   if(b.parentNode===skills)skills.hidden=true
  }
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(event,releaseAction)
 function button(parent,key,label){
  const b=document.createElement('button')
  b.textContent=label;b.dataset.key=key;parent.append(b)
  const k=key.toLowerCase()
  if([...held.values()].includes(k))b.classList.add('held')
  b.onpointerdown=e=>{
   e.preventDefault()
   if(key==='menu'){skills.hidden=!skills.hidden;return}
   if([...held.values()].includes(k))return
   pad.setPointerCapture(e.pointerId)
   held.set(e.pointerId,k);b.classList.add('held')
   if('jlrftuio'.includes(key))aim()
   press(key)
  }
 }
 const abilities=[['r','冰'],['f','火'],['t','雷'],['u','风'],['i','陨星'],['o','重力']]
 const walking=new Set(['walk','bus','ledge','air','hang'])
 const boarding=new Set(['board','boardAir'])
 let boardFight=false
 function update(next){
  const fighting=next==='board'&&document.body.classList.contains('dueling')
  if(mode===next&&fighting===boardFight)return
  boardFight=fighting
  // Keep captured fingers and camera gestures through takeoff and landing.
  if(walking.has(mode)&&walking.has(next)||boarding.has(mode)&&boarding.has(next))skills.hidden=true
  else reset(boarding.has(next)&&(walking.has(mode)||mode==='fight')||boarding.has(mode)&&next==='fight')
  mode=pad.dataset.mode=next
  if(lastMove)move(lastMove)
  actions.replaceChildren();skills.replaceChildren()
  const fight=next==='fight',ski=next==='ski'||next==='wild'
  stick.hidden=['ride','lift','pause','end'].includes(next)
  let primary=[['menu','技能'],['e',next==='ledge'?'攀爬':'互动'],['l','重击'],['j','剑击'],['Control','翻滚'],[' ','跳跃']]
  let extra=[...abilities,['p','足迹'],['q','换线']]
  if(next==='air')primary=[['e','抓取'],[' ','高跳']]
  if(next==='hang')primary=[['x','松手'],['e','攀上'],[' ','蹬离']]
  if(fight){primary=[['menu','技能'],[' ','翻滚'],['l','重击'],['j','剑击'],['escape','暂停'],['q','格挡'],['e','处决']];extra=[...abilities,['k','跳跃'],['g','奶茶'],['h','撤离']]}
  if(fight&&document.body.classList.contains('open63'))extra.push(['b','滑雪'])
  if(next==='end')primary=[['y','再战'],['e','离开']]
  if(next==='pause')primary=[['y','重试'],['escape','继续']]
  if(ski)primary=next==='wild'?[['r','冰台'],['u','风翼'],['f','融雪'],['j','挥刃'],['k','抓板'],[' ','跳跃'],['b','下板']]:[['b','下板'],['k','抓板'],[' ','跳跃']]
  if(next==='board'){
   primary=[['menu','技能'],['r','冰台'],['u','顺风'],['f','急停'],['e',boardFight?'下板':'互动'],['j','挥剑'],[' ','跳跃']]
   extra=[['t','雷'],['i','陨星'],['o','重力']]
   if(boardFight)extra.push(['h','撤离'],['escape','暂停'])
  }
  if(next==='boardAir')primary=[['i','前空翻'],['o','后空翻'],['j','360°'],['l','720°'],['k','抓板']]
  if(next==='ride')primary=[['e','乘车']]
  if(next==='lift')primary=[]
  if(next==='bus')primary=[['1','1 路'],['2','2 路'],['3','3 路'],['e','上车']]
  for(const pair of primary)button(actions,...pair)
  for(const pair of extra)button(skills,...pair)
 }
 const gap=()=>{const [a,b]=views.values();return Math.hypot(a.x-b.x,a.y-b.y)}
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'||views.size>=2)return
  canvas.setPointerCapture(e.pointerId)
  views.set(e.pointerId,{x:e.clientX,y:e.clientY})
 })
 canvas.addEventListener('pointermove',e=>{
  const v=views.get(e.pointerId)
  if(!v)return
  const old=views.size===2?gap():0
  if(views.size===1)rotate(e.clientX-v.x,e.clientY-v.y)
  v.x=e.clientX;v.y=e.clientY
  if(old>2)pinch(old/Math.max(2,gap()))
 })
 canvas.addEventListener('lostpointercapture',e=>views.delete(e.pointerId))
 for(const event of ['blur','resize','pagehide'])window.addEventListener(event,reset)
 document.addEventListener('visibilitychange',reset)
 const sync=()=>{pad.hidden=!el('chart').hidden||el('settingsPanel').open||el('gearPanel').open;if(pad.hidden)reset()}
 const observer=new MutationObserver(sync)
 for(const id of ['chart','settingsPanel','gearPanel'])observer.observe(el(id),{attributes:true,attributeFilter:['hidden','open']})
 for(const [id,name] of Object.entries({streetBtn:'街景',mapbtn:'地图',settingsBtn:'画质',close:'返回'}))el(id).textContent=name
 return update
}
