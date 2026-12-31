let outsideStop=0,freeCombo=0,lastFreeSwing=-2
const kick={x:0,z:0,strength:0,age:1}
const hits=createHits(T,scene,()=>sound35)
function punch(a,damage,tier,dir,player=false,stop=0){
 if(!damage)return
 const big=a===battle?.b,radius=big?1.44:.39
 hits.hit(a.x-sin(dir)*radius,floorAt(a.x,a.z)+(big?1.52:.96)+(a.air||0),a.z-cos(dir)*radius,dir,damage,tier,player)
 if(!stop)return
 if(battle)battle.freeze=max(battle.freeze,stop)
 else outsideStop=max(outsideStop,stop)
 const strength=[.085,.17,.26][tier]
 if(kick.age>.06||strength>=kick.strength)Object.assign(kick,{x:sin(dir),z:cos(dir),strength,age:0})
}
function swingSound(){
 chime('j')
 if(window.capture)return
 const clip=new Audio(audio.j);clip.volume=.25;clip.playbackRate=p.action.heavy?.78:1.03
 clip.play().catch(()=>{})
}
function swordStrike(){
 const m=p.action,g=battle,stats=gearStats()
 if(m.mounted){
  const target=g?foes().sort((a,b)=>D(a.x,a.z)-D(b.x,b.z))[0]:closestWild60(3.5)
  if(target&&D(target.x,target.z)<3.8)p.face=atan2(target.x-p.x,target.z-p.z)
 }
 if(simReady&&!practice)impactTerrain63(p.x+sin(p.face)*1.65,p.z+cos(p.face)*1.65,m.heavy?2.15:1.6,m.heavy?'heavy':'sword')
 if(g)bladeArc(m.combo)
 let broke=false,blocked=false,landed=false
 for(const a of g?foes():animals){
  if(a.hp<=0||g?.open&&a===g.b&&a.air>1.6+max(p.air,villageRide60?.air||0))continue
  if(m.move==='execute'&&a!==g?.b)continue
  const big=a===g?.b,dir=atan2(a.x-p.x,a.z-p.z)
  const hit=swordContact(m,D(a.x,a.z),dir-p.face,big,big&&g.phase!=='dazed'&&g.guard>=6)
  if(!hit)continue
  const before=a.hp,wasGuarded=big&&g.phase!=='dazed'&&g.guard>=6
  if(g){
   const shatter=!hit.blocked&&a.chill>now
   const enchant=!hit.blocked&&stats.element&&(m.combo===2||m.combo===5)
   let amount=hit.damage*stats.damage
   if(shatter){
    amount+=18*stats.spell.r;a.chill=0
    burst(a.x,a.z,0x87efff,2.8);reaction60('碎冰斩')
   }
   if(enchant){
    const cold=stats.element==='r'
    amount+=(cold?6:12)*stats.spell[stats.element]
    if(cold)a.chill=now+1.5
    if(!shatter)burst(a.x,a.z,cold?0x8bebff:0xff9135,1.9)
   }
   strikeEnemy(a,amount,hit.breaks?.38:.08,true)
  }
  else{a.hp=max(0,a.hp-(m.heavy?2+Math.round(m.charge*4):m.combo===2?3:2));a.stun=.24;a.flash=.13;a.dead=.43}
  if(big){
   broke=m.heavy&&hit.breaks&&wasGuarded;blocked=hit.blocked
   g.guard=hit.breaks?0:min(6,g.guard+1);g.lastSword=now
   if(broke&&!a.air&&a.hp){g.stagger64=1.85;stagger64(g);reaction60('破防')}
   if(m.move==='execute'){burst(a.x,a.z,0xffdd83,3.4);g.shake=.22;reaction60('破势终结')}
  }
  if(!big&&g&&m.combo>0)a.lift=.6
  a.recoil={x:sin(dir)*hit.impulse,z:cos(dir)*hit.impulse}
  punch(a,before-a.hp,hit.tier,dir,false,hit.stop)
  landed=true
 }
 if(g)say34(!landed?'挥空':blocked?'格挡 · 蓄满重击破防':broke?'破防':cutNames64[m.move],.42)
}
function recoilStep(a,dt){
 const v=a.recoil
 if(!v)return
 const decay=Math.exp(-6.2*dt),delta=(1-decay)/6.2
 const x=a.x+v.x*delta,z=a.z+v.z*delta
 if(battle?.open)advanceFoe63(a,v.x*delta,v.z*delta,a===battle.b?.8:.5)
 else if(battle||ok(x,z)){a.x=x;a.z=z}
 if(battle)limitRing(a,a===battle.b?9:9.75)
 v.x*=decay;v.z*=decay
 if(hypot(v.x,v.z)<.08)a.recoil=null
}
function cancelCharge(){
 if(p.carve)p.carve.charge=0
 if(p.action?.charging){p.action=null;cool=0;$('charge55').hidden=true}
 keys.delete('l')
 if(battle?.queue==='l')battle.queue=''
}
function tickAction(m,dt){
 if(m.k!=='j'){
  m.age+=dt
  if(!m.cast&&m.age>=m.hit){m.cast=true;vfx()}
  if(m.age>=m.duration)p.action=null
  return
 }
 const speed=gearStats().attack
 const phase=advanceSword(m,dt*speed,keys.has('l'))
 if(phase==='release'){
  swingSound()
  m.advance=.23+.56*m.charge
  if(!battle)cool=m.duration/speed
 }else if(phase==='contact')return true
 else if(phase==='end')p.action=null
}
function combatFeedback(dt){
 hits.update(dt)
 kick.age+=dt
 const m=p.action,bar=$('charge55')
 bar.hidden=!m?.charging
 if(!bar.hidden){
  bar.firstElementChild.style.transform='scaleX('+m.charge+')'
  bar.lastElementChild.textContent=m.charge>=.85?'破防就绪 · 松开':'蓄力 '+Math.floor(m.charge*100)+'%'
 }
}
