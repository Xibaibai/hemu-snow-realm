import * as T from 'three'
import {loadHero} from '../hero-loader.js'
import {createHero} from '../hero.js'
import {loadSword} from '../cabins.js'
import {loadCreatures} from '../creature-loader.js'
import {createBeast} from '../beasts.js'
import {valley,ground,lane,bound,vec} from './valley.js'
import {clamp,smooth} from '../land.js'
import {duel} from './duel.js'
import {effects,soundBank} from './fx.js'
const $=id=>document.getElementById(id)
const {sin,cos,atan2,hypot,PI,max,min}=Math
const mix=(a,b,f)=>a+(b-a)*f
async function boot(){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
 document.body.prepend(renderer.domElement)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.09,480)
 let low=false
 function resize(){
   const w=innerWidth,h=innerHeight
   renderer.setPixelRatio(min(devicePixelRatio,(low?1100:1776)/w,(low?665:1080)/h))
   renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()
 }
 resize();addEventListener('resize',resize)
 $('quality').onclick=()=>{low=!low;renderer.shadowMap.enabled=!low;$('quality').textContent=low?'流畅':'高清';resize();renderer.render(scene,camera)}
 $('full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{})}
 const [world,model,sword,creatures]=await Promise.all([valley(scene),loadHero(),loadSword(),loadCreatures()])
 const hero=createHero(model,sword,ground),wolf=createBeast('wolf',null,creatures)
 scene.add(hero.root,wolf.root)
 const fx=effects(scene),sounds=soundBank(),game=duel(hero,wolf,fx,sounds)
 const {p,e,stats}=game
 let mode='ready',last=0,age=0,pitch=.19,camAngle=0,manual=0,drag=null,mouse=false,zoom=5.46,muted=false
 const keys=new Set(),prompt=$('screen')
 let release=0,combat=0,orbit=0
 const skills=Array.from(document.querySelectorAll('.skill'))
 function cut(){keys.clear();mouse=false;drag=null}
 function overlay(title,sub,desc,label){
  $('title').textContent=title;$('sub').textContent=sub;$('desc').textContent=desc;$('label').textContent=label
  prompt.hidden=false;$('hud').hidden=true;$('pause').hidden=true
 }
 function play(fresh){
   if(fresh){game.reset();release=combat=manual=camAngle=orbit=0;zoom=5.46;pitch=.19}
   cut();mode='run';sounds.start();prompt.hidden=true;$('hud').hidden=false;$('pause').hidden=false
   last=performance.now()
 }
 function pause(){
   if(mode==='paused')play(false)
   else if(mode==='run'){
     cut();mode='paused';sounds.pause()
     overlay('雪境暂歇','霜河伏击','剩余 '+game.frame.remaining.toFixed(1)+' 秒　·　按 R 重新开始','继续试炼')
   }
 }
 function finish(){
   mode='done';cut();sounds.pause()
   const ok=!e.hp,sub=ok?'霜狼已退':p.hp?'试炼结束':'负伤撤离'
   overlay(ok?'霜尽雪明':'雪夜未央',sub,(ok?'击退用时 '+stats.defeat.toFixed(1)+' 秒':p.hp?'霜狼剩余生命 '+Math.ceil(e.hp*100/e.maxHp)+'%':'按 Shift 横向躲开落点，再反击')+'\n剑刃命中 '+stats.hits+'　·　冰封 '+stats.magic+'　·　避开 '+stats.dodges,'再试一次')
 }
 $('sound').onclick=()=>{muted=sounds.mute();$('waves').setAttribute('d',muted?'M16 9l6 6m0-6-6 6':'M15 8q4 4 0 8m3-11q6 7 0 14');$('sound').setAttribute('aria-label',muted?'开声音':'静音')}
 $('pause').onclick=pause;$('start').onclick=()=>play(mode!=='paused')
 addEventListener('blur',()=>{if(mode==='run')pause()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='run')pause()})
 addEventListener('keydown',ev=>{
   if(ev.ctrlKey||ev.altKey||ev.metaKey)return
   const k=ev.code
   if(!['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyJ','KeyR','Space','ShiftLeft','ShiftRight','Escape','Enter','ArrowLeft','ArrowRight'].includes(k))return
   ev.preventDefault()
   if(ev.repeat)return
   if(k==='KeyR'){play(true);return}
   if(k==='Escape'){pause();return}
   if(mode!=='run'){
    if(k==='Enter'||k==='Space'||k==='KeyW')play(mode!=='paused')
    else return
   }
   keys.add(k)
   if(k.startsWith('Shift')||k==='Space')game.input('dash')
   if(k==='KeyQ')game.input('ice')
   if(k==='KeyJ')game.input('attack')
 })
 addEventListener('keyup',ev=>keys.delete(ev.code))
 addEventListener('contextmenu',ev=>ev.preventDefault())
 const canvas=renderer.domElement
 canvas.onpointerdown=ev=>{
  if(mode!=='run')return
  if(ev.button===0){mouse=true;game.input('attack')}
  if(ev.button===2)drag=ev.pointerId
 }
 addEventListener('pointermove',ev=>{
  if(ev.pointerId===drag&&mode==='run'){camAngle-=ev.movementX*.0053;pitch=clamp(pitch+ev.movementY*.003,.04,.63);manual=2.3}
 })
 addEventListener('pointerup',ev=>{if(ev.button===0)mouse=false;if(ev.button===2)drag=null})
 addEventListener('wheel',ev=>{if(mode==='run'){zoom=clamp(zoom+Math.sign(ev.deltaY)*.42,3.6,7.2);manual=1.5}})
 const axis=(a,b)=>+keys.has(a)-keys.has(b)
 function advance(dt){
   if(!(dt>0))return
   const dx=axis('KeyD','KeyA'),dz=axis('KeyS','KeyW')
   const rot=axis('ArrowLeft','ArrowRight')
   if(rot){camAngle+=rot*dt*2.5;manual=2}
   const input={x:cos(camAngle)*dx+sin(camAngle)*dz,z:cos(camAngle)*dz-sin(camAngle)*dx,yaw:camAngle,fire:mouse||keys.has('KeyJ')}
   const slices=max(1,Math.ceil(dt*120))
   for(let i=0;i<slices;i++)game.tick(dt/slices,input)
   if(game.frame.remaining<1e-8||p.hp<=0)finish()
 }
 function frameCamera(dt){
   const {elapsed,jolt,cameraBump}=game.frame, isMenu=mode==='ready'
   const gap=hypot(p.x-e.x,p.z-e.z),fighting=e.hp&&e.state!=='wait'&&gap<12
   manual=max(0,manual-dt)
   combat=mix(combat,fighting?1:0,1-Math.exp(-dt*(e.hp?4.4:1.72)))
   if(!isMenu&&!manual&&fighting){
     const turn=atan2(p.x-e.x,p.z-e.z)-camAngle
     camAngle+=clamp(atan2(sin(turn),cos(turn))*(1-Math.exp(-dt*6.7)),-dt*4.8,dt*4.8)
   }
   const begin=isMenu?1:1-smooth(0,1.2,elapsed)
   const d=zoom+combat*.64-cameraBump,tilt=pitch+.185*combat
   const sway=(isMenu?sin(age*.27):0)*.23
   const focus=vec(p.x,p.y+1.14,p.z)
   orbit=mix(orbit,(manual?0:combat)*(.49+.64*(1-smooth(2,8,gap))),1-Math.exp(-dt*6.2))
   const bias=.47+1.05*begin+sway-combat*.71,lead=combat*min(1.75,gap*.53)
   const at=focus.clone().add(vec(-cos(camAngle)*bias-sin(camAngle)*lead,.24+begin*.32-.13*combat,sin(camAngle)*bias-cos(camAngle)*lead))
   const axis=camAngle+orbit
   const want=focus.clone().add(vec(sin(axis)*d*cos(tilt)-begin*.16,d*sin(tilt)+.18,cos(axis)*d*cos(tilt)+begin*.48))
   // Slide the camera along the lane edge and crane up where the road is narrow.
   const mid=lane(want.z),limit=bound(want.z)+1.09,excess=Math.max(0,abs(want.x-mid)-limit)
   want.x=clamp(want.x,mid-limit,mid+limit)+Math.sign(want.x-mid)*excess*.49
   want.y+=excess*.36
   const abrupt=release===0||isMenu
   if(abrupt)camera.position.copy(want)
   else camera.position.lerp(want,1-Math.exp(-dt*17))
   camera.position.y=max(camera.position.y,ground(camera.position.x,camera.position.z)+.57)
   camera.lookAt(at)
   camera.rotateZ(jolt*.33*sin(age*73));camera.rotateX(jolt*.10*cos(age*96))
   camera.fov=48.5+combat*4.5+cameraBump*11+clamp(p.speed/7)*2.1+1.4*begin
   camera.updateProjectionMatrix();release=1
 }
 function hud(){
   const {notice,remaining,hurt,cooldown}=game.frame
   $('hit').style.opacity=mode==='run'?hurt*1.6:0
   if(mode!=='run')return
   $('hp').style.width=p.hp+'%'
   $('clock').textContent='00:'+String(Math.ceil(remaining)).padStart(2,'0')
   $('clock').style.color=remaining<6?'#ffc18e':''
   $('toast').textContent=notice
   const gap=hypot(p.x-e.x,p.z-e.z)
   $('condition').textContent=!e.hp?'霜狼已退 · 自由探索':e.state==='wait'?'按 W 沿雪道前行':e.state==='prepare'?'按 Shift 躲开红圈':e.frost>0?'趁冰封靠近，按住 J 连斩':gap>14?'靠近霜狼，等待反击':gap>3?(cooldown.ice?'按 W 靠近，再按住 J 连斩':'按 Q 冰封，再靠近连斩'):'按住 J 连斩 · 留意扑击'
   const marker=vec(e.x,e.y+2.24,e.z).project(camera)
   $('enemy').hidden=!(e.hp>0&&e.state!=='wait'&&marker.z<1&&abs(marker.x)<1&&marker.y<1.2)
   marker.y=min(.73,marker.y)
   $('enemy').style.left=(marker.x*.5+.5)*100+'%';$('enemy').style.top=(.5-marker.y*.5)*100+'%'
   $('wolfname').textContent=e.frost>0?'冰封 · '+e.frost.toFixed(1):e.state==='prepare'?e.heavy?'重扑！':'扑击！':'霜狼'
   $('wolfhp').style.width=e.hp*100/e.maxHp+'%'
   ;[cooldown.dash,0,cooldown.ice].forEach((time,i)=>{
     skills[i].querySelector('i').textContent=time?time.toFixed(1):''
     skills[i].querySelector('svg').style.opacity=time?.16:1
   })
 }
 function draw(dt){
   age+=dt
   if(mode==='ready')game.idle(dt)
   if(mode==='run')advance(dt)
   frameCamera(dt);world(camera,age,dt,p,low)
   game.updateFX(dt,camera);hud();renderer.render(scene,camera)
 }
 function frame(now){
   const dt=max(0,(now-last)*.001);last=now
   if((mode==='run'||mode==='ready')&&!document.hidden)draw(min(.25,dt))
   requestAnimationFrame(frame)
 }
 addEventListener('resize',()=>{if(mode==='paused'||mode==='done')renderer.render(scene,camera)})
 draw(0)
 $('start').disabled=false;$('label').textContent='开始试炼'
 last=performance.now();requestAnimationFrame(frame)
}
const abs=Math.abs
boot().catch(err=>{console.error(err);$('label').textContent='无法载入';$('desc').textContent='请使用开启硬件加速的 Edge 或 Chrome 打开。\n'+err.message.slice(0,90)})
