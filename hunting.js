// Village life and field combat share the original adventure save.
const hunting60=[[-1470,-252,'河西桦林'],[0,-557,'冰封河谷'],[0,-65,'霜角岭'],[1880,6,'极光山脊']]
const field60={hp:100,inv:0,lastHit:-10}
function level60(){return 1+Math.floor(progress.xp/100)}
function awardXP(n){
 if(practice||!Number.isSafeInteger(n)||n<1)return
 progress.xp+=n
 save()
}
function initAdventure60(){
 if(!Number.isSafeInteger(progress.xp)||progress.xp<0)progress.xp=0
 progress.bossWins=hunting60.map((_,i)=>{
  const n=progress.bossWins?.[i]
  return Number.isSafeInteger(n)&&n>0?n:0
 })
 initGear()
 hunting60[1][0]=riverX(-557)-14
 for(const [i,site] of hunting60.entries()){
  if(i===2)continue
  const [x,z]=nearestWalk(...site)
  site[0]=x;site[1]=z
  marker(scene,bossNames60[i],x,height(x,z)+3.65,z,4.7,'#5c3446')
  const root=group(scene,x,height(x,z),z)
  for(const side of [-1,1]){
   const a=side*2.8
   cyl(root,oak,a,1.08,0,.09,2.16)
   const jewel=mesh(root,gem,zoneTint60[i],a,2.35,0,.21,.43,.21)
   jewel.rotation.y=.5
   glow(root,a,2.35,0,1.6,zoneTint60[i],.75)
  }
 }
 initFauna()
 const btn=$('boardBtn'),kit=$('gearBtn')
 if(isTouch){btn.textContent='滑雪';kit.textContent='装备'}
 // A second finger on the board button does not produce a compatibility click.
 let mountFinger=null
 btn.onpointerdown=e=>{
  mountFinger=e.pointerType==='touch'&&!e.isPrimary?e.pointerId:null
  if(mountFinger!==null){e.preventDefault();toggleBoard60()}
 }
 btn.onclick=e=>{
  if(mountFinger!==null&&mountFinger===e.pointerId)return
  btn.blur();toggleBoard60()
 }
 kit.onclick=()=>{kit.blur();openGear60()}
}
function openGear60(){
 if(ride||lift||contest||battle||!$('chart').hidden)return
 if(!villageRide60||dismount62())toggleGear()
}
function travel60(i){
 if(ride||lift||contest||battle||practice)return
 leaveBoard60();cancelCharge();clearElements();clearWaves()
 p.action=null;cool=0
 nav=shopTarget=routeCache=tripGoal=null;homeward=look=false
 const site=hunting60[i]
 if(site){
  const [x,z]=site
  let [u,v]=nearestWalk(x,z+5)
  if(hypot(u-x,v-z)>7){u=x;v=z}
  relocate(u,v)
  angle=atan2(p.x-x,p.z-z);p.face=angle+PI
  field60.inv=now+4
  toast(site[2]+' · '+bossNames60[i]+'　'+(isTouch?'点互动挑战':'E 挑战'))
 }else{
  relocate(OX-4.5,OZ+8);angle=0;p.face=PI;field60.hp=100
  toast('已回到晨星集市')
 }
 zoom=19;pitch=.58
}
function huntsUI60(){
 if(ride)return
 const row=document.createElement('div')
 row.id='hunts60'
 const caption=document.createElement('b')
 caption.textContent='直达猎场'
 row.append(caption)
 for(const [i,site] of [...hunting60,[0,0,'回村']].entries()){
  const btn=document.createElement('button')
  btn.dataset.hunt=String(i)
  btn.textContent=site[2]+(bossNames60[i]?' · '+bossNames60[i]+(progress.bossWins[i]?' ✓':''):'')
  btn.onclick=()=>{toggle();travel60(i)}
  row.append(btn)
 }
 const practiceBtn=document.createElement('button')
 practiceBtn.textContent='屋顶练习'
 practiceBtn.id='practice61'
 practiceBtn.onclick=()=>{toggle();startPractice61()}
 row.insertBefore(practiceBtn,row.lastElementChild)
 for(const [id,label,run] of [
  ['summit62','云霄峰 · 自由滑雪',summitRide62],
  ['home62','导航回家',guideHome62],
  ...(p.x>66&&(p.x>=200||abs(p.z-6)<20)?[['course62','野雪赛',enterCourse62]]:[])
 ]){
  const button=document.createElement('button')
  button.id=id;button.textContent=label;button.onclick=()=>{toggle();run()}
  row.insertBefore(button,row.lastElementChild)
 }
 $('plan').before(row)
}
function huntOffer60(offer){
 if(ride||lift||battle||contest)return
 for(const [i,site] of hunting60.entries())if(D(...site)<(i===2?10:8)){
  offer('E 挑战'+bossNames60[i]+' · '+(isTouch?'技能内可撤离':'H 撤离'),()=>beginDuel(i))
  return
 }
}
function closestWild60(radius){
 if(practice||battle||contest||ride||lift)return
 let target
 for(const a of wildFoes60)if(a.hp>0&&D(a.x,a.z)<radius){
  target=a;radius=D(a.x,a.z)
 }
 return target
}
function hitWild60(k,m){
 const target=closestWild60(12)
 if(!target)return
 const stats=gearStats(),area='fio'.includes(k)
 const range={r:8,t:10,f:5,u:8,i:4.4,o:5,j:3.4}[k]
 const center=area?target:p
 for(const a of wildFoes60){
  if(a.hp<=0||hypot(a.x-center.x,a.z-center.z)>range)continue
  const dir=atan2(a.x-p.x,a.z-p.z)
  const cut=m?swordContact(m,D(a.x,a.z),dir-p.face,false,false):null
  if(m&&!cut)continue
  const mark=a.markUntil>now?a.mark:''
  const reaction=({rt:'冰雷传导',fu:'风火龙卷',oi:'星陨坍缩',rj:'碎冰斩'})[mark+k]
  const power=cut?cut.damage*stats.damage:({r:15,f:23,t:23,u:16,i:37,o:14})[k]*stats.spell[k]
  const damage=Math.min(a.hp,Math.round(power*(reaction?2.4:1)))
  a.hp-=damage;a.flash=.2
  a.mark=cut?stats.element:k;a.markUntil=now+3.6
  a.stunnedUntil=now+(a.mark==='r'?1.9:reaction?.9:.3)
  a.pending=0
  if(k==='o'){
   const x=(a.x+center.x)*.5,z=(a.z+center.z)*.5
   if(ok(x,z)){a.x=x;a.z=z}
  }
  punch(a,damage,reaction?2:cut?.tier||0,dir,false,cut?.stop)
  if(reaction)toast(reaction+' · '+damage)
  if(!a.hp){
   progress.money+=3;awardXP(12+a.zone*4)
   toast(a.name+' · +3 雪币　+'+(12+a.zone*4)+' 经验')
  }
 }
}
function fieldTick60(dt){
 faunaTick(dt)
 const label=$('field60'),a=closestWild60(12)
 label.hidden=!a
 if(!a){if(now-field60.lastHit>5)field60.hp=min(100,field60.hp+dt*8);return}
 let warning=''
 for(const f of wildFoes60){
  if(!f.hp||!f.aggro||f.stunnedUntil>now||D(f.x,f.z)>2.45){f.pending=0;continue}
  if(f.recover>now)continue
  if(!f.pending)f.pending=now+.68
  warning=' · 即将扑击'
  if(f.pending>now)continue
  f.pending=0;f.recover=now+1.8
  if(field60.inv>now||villageRide60?.air>.5||p.motion?.state==="roll"||p.motion?.y>floorAt(p.x,p.z)+.75)continue
  const damage=Math.round((9+f.zone*2)*gearStats().defense)
  p.hurt64=1;p.hurtDir64=atan2(f.x-p.x,f.z-p.z)-p.face
  field60.hp-=damage;field60.inv=now+.85;field60.lastHit=now
  punch(p,damage,1,atan2(p.x-f.x,p.z-f.z),true,.04)
  if(field60.hp<=0){
   travel60(4);toast('体力耗尽 · 回到集市休整');label.hidden=true;return
  }
 }
 label.textContent='生命 '+Math.ceil(field60.hp)+'　'+a.name+' '+a.hp+'/'+a.maxHp+warning
}
