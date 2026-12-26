import * as T from 'three'
import {clamp,smooth} from '../land.js'
import {ground,lane,bound,vec} from './valley.js'
const {hypot,sin,cos,PI,atan2,abs,max,min}=Math
const angle=(a,b)=>atan2(a.x-b.x,a.z-b.z)
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const decay=(v,t)=>max(0,v-t)
const durations={slash1:.446,slash2:.486,slash3:.635,dash:.403,ice:.79,hurt:.275}
const closeAngle=(a,b,d)=>a+atan2(sin(b-a),cos(b-a))*(1-Math.exp(-d))
function limit(q){
 q.z=clamp(q.z,-37,25)
 const h=bound(q.z),l=lane(q.z)
 q.x=clamp(q.x,l-h,l+h)
 q.y=ground(q.x,q.z)
}
function advance(q,amount){q.x-=sin(q.yaw)*amount;q.z-=cos(q.yaw)*amount;limit(q)}
export function duel(hero,wolf,fx,sounds){
 const p={},e={},stats={}
 let cooldown,elapsed,freeze,jolt,cameraBump,hurt,oldTip,comboLeft,chain,foot,stepTravel,leap,notice,noticeAge,queue,queueAge,evaded,clock=0
 function toast(s,t=.8){notice=s;noticeAge=t}
 function state(s){e.state=s;e.elapsed=0}
 function reset(){
  elapsed=freeze=jolt=cameraBump=hurt=comboLeft=chain=foot=stepTravel=leap=noticeAge=queueAge=clock=0
  notice=queue='';evaded=false;oldTip=null
  Object.assign(stats,{hits:0,dodges:0,magic:0,received:0,defeat:0})
  cooldown={ice:0,dash:0}
  Object.assign(p,{x:lane(22),z:22,yaw:0,speed:0,action:'idle',phase:0,airborne:false,hp:100,vx:0,vz:0,immune:0})
  Object.assign(e,{x:lane(-18)+.5,z:-18,yaw:PI,speed:0,hp:1040,maxHp:1040,alpha:1,flash:0,delay:0,push:0,frost:0,attacks:0,second:false,heavy:false,radius:1.85})
  state('wait');limit(p);limit(e);fx.reset();hero.reset(p,0)
  wolf.root.visible=true
  solve(0)
 }
 function input(key){queue=key;queueAge=key==='ice'?.64:.30}
 function begin(key,dir,moving){
   if(cooldown[key]>0)return
   const target=e.hp>0&&e.state!=='wait',gap=dist(p,e)
   let aim=target&&gap<(key==='ice'?15:4.85)?angle(p,e):moving?dir:p.yaw
   p.phase=0;p.speed=0;p.vx=p.vz=0;p.connect=false;oldTip=null
   if(key==='attack'){
     chain=comboLeft?chain%3+1:1;comboLeft=.99
     p.action='slash'+chain
     p.lunge=target&&gap<4.85?clamp(gap-1.63,0,1.24):.36
     sounds.play('swing',.59,[0,1.06,1.18,.84][chain])
   }else if(key==='dash'){
     p.action='dash';cooldown.dash=1.08;aim=moving?dir:(target?angle(p,e)+PI*.5:p.yaw)
     p.immune=.43;sounds.play('noise',.65,830)
     fx.burst(vec(p.x,p.y+.08,p.z),19,0xf2feff,2.1)
   }else{
     p.action='ice';p.locked=target&&gap<15;cooldown.ice=4.25;sounds.play('noise',.42,2300)
   }
   p.yaw=aim
 }
 function strike(amount,where,ice=false){
  const fin=chain===3||ice
  e.hp=max(0,e.hp-amount);e.flash=1
  e.push=ice||e.frost>0?.55:fin?5.7:2.1;e.pushYaw=angle(p,e)
  if(ice){stats.magic++;e.frost=1.82;toast('冰封',.72)}else{stats.hits++;if(chain===3)toast('回旋斩',.47)}
  sounds.play('impact',fin?.9:.69,fin?.78:1.1)
  fx.impactAt(where,fin)
  freeze=fin?.073:.044;cameraBump=fin?.17:.074;jolt=fin?.064:.031
  if(!e.hp){
   state('defeated');e.frost=0;stats.defeat=elapsed;toast('霜狼已退  ·  '+elapsed.toFixed(1)+' 秒',2.25)
   freeze=.16
   fx.burst(where,76,0xaffbff,4.8)
  }else if(ice||e.state!=='prepare'&&e.state!=='jump'&&e.state!=='bound'&&e.delay<=0){
   state('hurt');e.delay=ice?1.9:.72
  }
 }
 function control(dt,{x,z,fire,yaw}){
   const moving=hypot(x,z)>.08,dir=moving?atan2(-x,-z):yaw
   cooldown.dash=decay(cooldown.dash,dt);cooldown.ice=decay(cooldown.ice,dt)
   p.immune=decay(p.immune,dt);comboLeft=decay(comboLeft,dt);queueAge=decay(queueAge,dt)
   if(!queueAge)queue=''
   if(p.phase>=1){p.action='idle';p.phase=0}
   if(p.action==='idle'||queue==='dash'&&!cooldown.dash&&p.action!=='hurt'&&p.action!=='dash'){
     if(queue||fire)begin(queue||'attack',dir,moving)
     queue=''
   }
   const sx=p.x,sz=p.z
   if(p.action==='idle'){
     const f=moving?1-Math.exp(-dt*11):1-Math.exp(-dt*22)
     const err=cos(p.yaw-dir)
     const v=moving?6.8*(.34+.66*smooth(-.6,.88,err)):0
     if(moving)p.yaw=closeAngle(p.yaw,dir,dt*17)
     p.vx+=(-sin(p.yaw)*v-p.vx)*f;p.vz+=(-cos(p.yaw)*v-p.vz)*f
     p.x+=p.vx*dt;p.z+=p.vz*dt;limit(p)
   }else{
     const old=p.phase
     p.phase=min(1,old+dt/durations[p.action])
     const d=(a,b)=>smooth(a,b,p.phase)-smooth(a,b,old)
     if(p.action==='dash'){
       advance(p,3.7*d(.018,.97))
       if(Math.floor(old*11)<Math.floor(p.phase*11))fx.burst(vec(p.x,p.y+.06,p.z),4,0xc5e5ff,1.4,.042)
     }
     if(p.action.startsWith('slash'))advance(p,p.lunge*d(.04,.325))
     if(p.action==='hurt')advance(p,-.84*d(0,.65))
     if(p.action==='ice'&&old<.47&&p.phase>=.47){
        const cast=dist(p,e),target=p.locked&&cast<15&&e.hp
        const to={x:p.x,z:p.z,yaw:target?angle(p,e):p.yaw}
        advance(to,target?cast:7.7)
        fx.eruption(vec(to.x,to.y,to.z),vec(p.x,p.y,p.z));sounds.play('ice',.77,.91)
        if(dist(to,e)<2.8&&e.hp&&e.state!=='wait')strike(132,vec(e.x,e.y+.85,e.z),true)
     }
   }
   const gap=dist(p,e)
   if(gap<1.61&&e.hp&&p.action!=='dash'&&e.state!=='jump'){
    const pushYaw=angle(p,e)
    const shift=min(1.61-gap,dt*8.5)
    p.x+=sin(pushYaw)*shift;p.z+=cos(pushYaw)*shift;limit(p)
   }
   p.speed=hypot(p.x-sx,p.z-sz)/dt
   if(p.action==='idle'&&p.speed>1.8){
    stepTravel+=p.speed*dt
    if(stepTravel>1.5625){
     stepTravel-=1.5625;foot=foot===1?-1:1
     fx.stamp(p.x+.135*foot*cos(p.yaw),p.z-.135*foot*sin(p.yaw),p.yaw)
     sounds.play('noise',.195,foot===1?1130:1320)
    }
   }
 }
 function warn(heavy=false){
   e.tx=p.x;e.tz=p.z;e.yaw=angle(e,p);e.attacks++;e.heavy=heavy
   e.radius=heavy?2.57:1.85;state('prepare')
   sounds.play('noise',heavy?.67:.38,heavy?118:185)
 }
 function sidestep(){
   // Pick the longest unobstructed retreat in a forward-facing semicircle.
   const face=angle(e,p)
   let best=-1
   for(const turn of [0,-.61,.61,-1.12,1.12,-1.53,1.53]){
     const a=face+turn
     const dest={x:e.x+sin(a)*5.4,z:e.z+cos(a)*5.4}
     limit(dest)
     const score=dist(dest,e)+dist(dest,p)*.28-.26*abs(dest.x-lane(dest.z))-.37*abs(turn)
     if(score>best){best=score;e.dest=dest}
   }
   e.sx=e.x;e.sz=e.z;e.second=true;e.push=0;state('bound')
   toast('霜狼蓄势',.92);sounds.play('noise',.56,390)
   fx.burst(vec(e.x,e.y,e.z),34,0xc7e7ff,2.23)
 }
 function think(dt){
   const x=e.x,z=e.z,gap=dist(p,e),face=angle(e,p)
   e.elapsed+=dt;e.delay=decay(e.delay,dt);e.flash=decay(e.flash,dt*4.6);e.frost=decay(e.frost,dt)
   if(e.push>.01){
    e.x-=sin(e.pushYaw)*e.push*dt;e.z-=cos(e.pushYaw)*e.push*dt;e.push*=Math.exp(-dt*8.2)
   }
   leap=0
   if(!e.hp){
     e.alpha=1-smooth(1,1.74,e.elapsed)
     if(e.elapsed>.82&&e.elapsed<1.44&&Math.random()<.37)fx.burst(vec(e.x,e.y+.4,e.z),2,0x8ce6ff,1.9)
   }else if(e.frost>0){
     // Keep the pose and heading from the moment the ice hit.
   }else if(!e.second&&e.hp<=e.maxHp*.5&&e.state!=='jump'&&e.state!=='prepare'){
     sidestep()
   }else if(e.state==='bound'){
     const t=clamp(e.elapsed/.61),u=smooth(0,1,t)
     e.x=e.sx+(e.dest.x-e.sx)*u;e.z=e.sz+(e.dest.z-e.sz)*u
     e.yaw=closeAngle(e.yaw,face,dt*16);leap=sin(t*PI)*1.47
     if(t>=1){
       fx.burst(vec(e.x,e.y,e.z),40,0xe7faff,2.86)
      if(gap<10)warn(true);else state('chase')
     }
   }else if(e.state==='wait'){
     if(elapsed>5.3||gap<13.5){state('chase');toast('霜狼现身',1)}
   }else if(e.state==='chase'){
     e.yaw=closeAngle(e.yaw,face,dt*16)
     if(gap>(e.attacks?3.2:4.85))advance(e,min(gap-2,dt*(e.attacks?6.2:8.6)))
     else if(e.elapsed>.08)warn()
   }else if(e.state==='prepare'){
     if(e.elapsed>(e.heavy?1.1:e.attacks===1?1.05:.73)){
       e.sx=x;e.sz=z
       const d=hypot(e.tx-x,e.tz-z)
       e.travel=max(0,d-1.43)
       state('jump');evaded=false
       fx.burst(vec(e.x,e.y,e.z),17,0xdcedff,1.85)
     }
   }else if(e.state==='jump'){
     const t=clamp(e.elapsed/.389)
     leap=sin(t*PI)*(e.heavy?1.56:1)
     const travel=e.travel*t
     if(p.action!=='dash'&&gap<1.52&&cos(face-e.yaw)>0){
       e.travel=min(e.travel,hypot(x-e.sx,z-e.sz))
     }
     e.x=e.sx-sin(e.yaw)*min(travel,e.travel);e.z=e.sz-cos(e.yaw)*min(travel,e.travel)
     if(t>=.73&&p.immune>0)evaded=true
     if(t>=1){
       if(dist(p,{x:e.tx,z:e.tz})<e.radius&&!evaded&&!p.immune){
         stats.received++;p.hp=max(0,p.hp-(e.heavy?27:15));hurt=.46
         Object.assign(p,{action:'hurt',phase:0,immune:.68,yaw:angle(p,e),vx:0,vz:0})
         jolt=.135;freeze=.07;fx.impactAt(vec(p.x,p.y+1.11,p.z),true);sounds.play('impact',.79,.68)
       }else{
         stats.dodges++;toast(evaded?'极限闪避':'避开扑击',.73)
       }
       state('recover');fx.burst(vec(e.x,e.y,e.z),e.heavy?68:28,0xdcedff,e.heavy?4.25:2.6)
     }
   }else if(e.state==='recover'){
     if(e.elapsed>.83)state('retreat')
   }else if(e.state==='hurt'){
     if(e.elapsed>.36)state('retreat')
   }else if(e.state==='retreat'){
     e.yaw=closeAngle(e.yaw,face,dt*13)
     if(gap<4.2)advance(e,-3.1*dt)
     if(e.elapsed>.66)state('chase')
   }
   limit(e);e.speed=hypot(e.x-x,e.z-z)/dt
 }
 function solve(dt){
   hero.root.position.set(p.x,p.y,p.z)
   hero.root.rotation.y=closeAngle(hero.root.rotation.y,p.yaw,dt*(p.action==='idle'?34:43))
   hero.update(dt,clock,p)
   const cut=p.action.startsWith('slash')&&p.phase>.145&&p.phase<.58
   fx.blade(hero.blade,cut?chain:0,dt)
   // Sample steel and sweep the tip against the wolf's body, with one hit per attack.
   const {base,tip}=hero.blade
   if(cut&&!p.connect&&e.hp&&e.state!=='wait'){
      const center=vec(e.x,e.y+1.04+leap*.68,e.z)
      const closest=new T.Line3(base,tip).closestPointToPoint(center,true,vec())
      const across=new T.Line3(oldTip||tip,tip).closestPointToPoint(center,true,vec())
      const hit=closest.distanceToSquared(center)<across.distanceToSquared(center)?closest:across
      if(hit.distanceTo(center)<.965&&dist(p,e)<2.98){
        p.connect=true;strike([0,44,55,86][chain],hit)
      }
   }
   oldTip=tip.clone()
   wolf.root.position.set(e.x,e.y+.68*leap,e.z);wolf.root.rotation.y=e.yaw
   const a=e.state
   let action='idle',phase=0
   if(a==='defeated'){action='dead';phase=min(.9999,e.elapsed/.88)}
   if(a==='hurt'){action='hurt';phase=min(.99,e.elapsed/.35)}
   if(a==='prepare'){action='attack';phase=.36*smooth(0,.56,e.elapsed)}
   if(a==='bound'){action='attack';phase=.13+.7*smooth(0,.61,e.elapsed)}
   if(a==='jump'){action='attack';phase=.36+.34*clamp(e.elapsed/.389)}
   if(a==='recover'){action='attack';phase=.70+.299*clamp(e.elapsed/.57)}
   wolf.root.visible=e.alpha>.01;wolf.root.scale.setScalar(1.18*e.alpha)
   wolf.update(dt,clock,{action,phase,speed:e.speed,flash:e.flash,frozen:e.frost>0,hitElement:e.frost?'ice':null})
 }
 function tick(dt,controlState){
   if(!(dt>0)||elapsed>=30||p.hp<=0)return
   dt=min(dt,30-elapsed);elapsed+=dt;noticeAge-=dt;hurt=decay(hurt,dt)
   jolt*=Math.exp(-dt*12);cameraBump*=Math.exp(-dt*12)
   if(freeze>0){freeze=decay(freeze,dt);return}
   clock+=dt;control(dt,controlState);think(dt);solve(dt)
 }
 function updateFX(dt,camera){fx.draw(dt,p,e,hero,leap,camera)}
 function idle(dt){clock+=dt;hero.update(dt,clock,p);wolf.update(dt,clock)}
 reset()
 return {p,e,stats,input,reset,tick,idle,updateFX,get frame(){return {elapsed,remaining:30-elapsed,notice:noticeAge>0?notice:'',jolt,hurt,cameraBump,cooldown}}}
}
