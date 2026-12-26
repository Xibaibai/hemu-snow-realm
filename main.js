import * as T from 'three'
import {createAdventure} from './adventure.js'
import {shore,wall,clamp,distance,houses,fixtures} from './land.js'
import {loadBazaar,placeBazaar} from './bazaar.js'
import {loadMill,placeMill} from './mill.js'
import {loadOrrery,placeOrrery} from './orrery.js'
import {loadWildlife,placeWildlife} from './wildlife.js'
import {createTrailLights} from './trail-lights.js'
import {createTerrainDestruction} from './terrain-destruction.js'
import {createBuildingDestruction} from './building-destruction.js'
import {createHero} from './hero.js'
import {loadHero} from './hero-loader.js'
import {loadCreatures} from './creature-loader.js'
import {loadDressing} from './dressing.js'
import {createBeast} from './beasts.js'
import {createLens} from './lens.js'
import {createEffects} from './effects.js'
import {createWorld,glowMap} from './scenery.js'
import {createAudio} from './audio.js'
import {loadCabins,loadForest,loadSword,loadDragonArmor,loadProps,loadCrystal,loadBoulders} from './cabins.js'
import {createWarning,createTracks} from './surface.js'
import {createLandmarks} from './landmarks.js'
import {createUI,$} from './ui.js'

const canvas=$('game')
const settingsKey='hemu:settings-v1'
const settings={mute:false,quality:'high',sens:1,shake:true}
try{Object.assign(settings,JSON.parse(localStorage.getItem(settingsKey)))}catch{}
const {sin,cos,PI}=Math
async function play(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
  const camera=new T.PerspectiveCamera(52,1,.055,500),scene=new T.Scene()
  const destruction=createTerrainDestruction(scene),height=destruction.sampleHeight
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const [cabins,forest,sword,armor,props,crystal,boulders,warden,dressing,creatures,bazaar,mill,orrery,deer]=await Promise.all([
    loadCabins().catch(e=>{console.warn('Cabin model unavailable',e);return null}),
    loadForest().catch(e=>{console.warn('Forest model unavailable',e);return null}),
    loadSword(),
    loadDragonArmor().catch(e=>{console.warn('Dragon armor unavailable',e);return null}),
    loadProps().catch(e=>{console.warn('Village props unavailable',e);return null}),
    loadCrystal().catch(e=>{console.warn('Crystal model unavailable',e);return null}),
    loadBoulders().catch(e=>{console.warn('Boulders unavailable',e);return null}),
    loadHero(),loadDressing(),loadCreatures(),loadBazaar(),loadMill(),loadOrrery(),loadWildlife()
  ])
  const buildings=cabins?createBuildingDestruction(scene,houses,height,fixtures):null
  const world=createWorld(scene,cabins,forest,props,boulders,dressing,destruction,buildings),hero=createHero(warden,sword,height),effects=createEffects(scene,height,hero),audio=createAudio()
  scene.add(hero.root)
  const lens=createLens(scene),direction=new T.Vector3()
  let paused=false,redraw=true,game,ui,freeze=0,trauma=0,red=0,ending=null
  let time=0,last=0,zoom=6.17,pitch=.124,eyeY,camDistance=zoom,drag=null,stick=null,stickX=0,stickZ=0,attack=false
  let combatCamera=0,manualView=0,impactAge=1,impactSide=0
  const keys=new Set(),beasts=new Map(),lights=[]
  const glow=glowMap()
  const disk=new T.PlaneGeometry(1,1).rotateX(-PI/2)
  const shade=new T.MeshBasicMaterial({map:glow,transparent:true,color:0x162142,opacity:.8,depthWrite:false})
  function shadow(s){
    const o=new T.Mesh(disk,shade)
    o.scale.set(s,1,s*.87)
    scene.add(o);return o
  }
  const heroShadow=shadow(2.48)
  function ground(o,p){
    const {x,z}=p
    o.position.set(x,height(x,z)+.049,z)
    o.rotation.set(Math.atan((height(x,z-.45)-height(x,z+.45))/.9),0,Math.atan((height(x+.45,z)-height(x-.45,z))/.9))
  }
  for(let i=0;i<2;i++){let l=new T.PointLight(0xffffff,0,16,1.7);scene.add(l);lights.push(l)}
  const tracks=createTracks(scene,glow),landmarks=createLandmarks(scene,crystal)
  const sideScenes=[placeBazaar(scene,bazaar),placeMill(scene,mill),placeWildlife(scene,deer,height)]
  const starDial=placeOrrery(scene,orrery)
  const trailLights=createTrailLights(scene,height)
  function monster(e){
    const beast=createBeast(e.kind,armor,creatures)
    const warn=createWarning()
    scene.add(beast.root,warn.root)
    beasts.set(e,{...beast,warn,shade:shadow(e.size*4.8)})
  }
  const paint={ice:0x1acaff,fire:0xff6508,storm:0x883fff,slash1:0x12dfff,slash2:0x12dfff,slash3:0x12dfff,heal:0x20ffaa}
  function emit(type,data){
    switch(type){
      case 'terrainImpact':
        if(!destruction.impact(data))world.ripple(data)
        break
      case 'respawn':resetPresentation(data);break
      case 'pulse': {
        const {kind,x,y,z,final}=data
        audio.strike(kind,final)
        lens.pulse(kind)
        const lamp=lights[0].intensity<=lights[1].intensity?lights[0]:lights[1]
        lamp.position.set(x,y+2.35,z);lamp.color.setHex(paint[kind])
        lamp.intensity=kind==='fire'?47:kind==='storm'?24:32
        trauma=Math.max(trauma,kind==='fire'?.68:kind==='storm'&&!final?.22:.46)
        break
      }
      case 'fx': {
        const {kind,x,y,z,yaw}=data
        effects.cast(kind,x,y,z,yaw,game.player,data.element)
        if(paint[kind]&&kind!=='fire'&&kind!=='storm'&&kind!=='ice'){
          const lamp=lights[0].intensity<=lights[1].intensity?lights[0]:lights[1]
          lamp.position.set(x,y+1.7,z);lamp.color.setHex(paint[kind])
          lamp.intensity=kind.startsWith('slash')?4.5:kind==='heal'?7:32
        }
        break
      }
      case 'sound':audio.play(data);break
      case 'hit':
        effects.impact(data,game.player)
        ui.damage(data.target,data.damage,data.heavy)
        trauma=Math.max(trauma,data.heavy?.87:.42)
        if(data.target===game.player||!data.target.hitElement){
          impactSide=data.target===game.player?-.45:game.player.action==='slash2'?-1:1
          impactAge=0
        }
        freeze=Math.max(freeze,data.target.hitElement==='storm'&&!data.heavy?.012:data.heavy?.059:.029)
        if(data.target===game.player)red=.88
        break
      case 'level':ui.notice('等级提升　✦　Lv. '+data+'　生命与魔力已回满');break
      case 'notice':ui.notice(data);break
      case 'defeat':ending={name:'defeat',delay:1.05};audio.play('defeat');break
      case 'victory':ending={name:'victory',delay:1.55};break
    }
  }
  game=createAdventure(emit,undefined,height,buildings)
  function resize(){
    const ratio=settings.quality==='low'?.76:settings.quality==='balanced'
      ?Math.min(devicePixelRatio,1,Math.sqrt(1440000/(innerWidth*innerHeight)))
      :settings.quality==='ultra'?Math.min(2,devicePixelRatio*1.25):Math.min(1.5,devicePixelRatio)
    const shadows=settings.quality!=='low'
    if(renderer.shadowMap.enabled!==shadows){
      renderer.shadowMap.enabled=shadows
      scene.traverse(n=>{if(n.material)n.material.needsUpdate=true})
    }
    renderer.setPixelRatio(ratio)
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.fov=innerWidth<innerHeight?64:52
    redraw=true
    lens.update(0,settings.quality,settings.shake?trauma:0)
    camera.updateProjectionMatrix()
  }
  function resetCamera(){
    pitch=.124;eyeY=undefined;zoom=6.17;camDistance=zoom
    red=trauma=freeze=combatCamera=manualView=0;drag=null
    impactAge=1;impactSide=0
  }
  function resetPresentation(p){
    resetCamera()
    ui.clear()
    hero.reset(p,time)
    hero.root.rotation.y=p.yaw
    tracks(0,p,true)
    for(const light of lights)light.intensity=0
    effects.update(10,time,camera)
    world.resetRipples()
    lens.update(10,settings.quality,0)
  }
  function change(key,val){
    settings[key]=val
    try{localStorage.setItem(settingsKey,JSON.stringify(settings))}catch{}
    if(key==='quality')resize()
    if(key==='mute')audio.setMuted(val)
  }
  function restart(){
    destruction.reset();buildings?.reset()
    game=createAdventure(emit,null,height,buildings);game.store()
    ending=null;time=0;resetPresentation(game.player)
  }
  function release(){
    attack=false;drag=stick=null;stickX=stickZ=0;keys.clear()
    $('pad').firstChild.style.transform=''
  }
  function pause(val){
    paused=val;release()
    audio.update(0,{paused,running:!paused})
  }
  function action(name,down=true){
    if(name==='attack')attack=down
    if(down&&!paused)game.cast(name)
  }
  ui=createUI({game:()=>game,settings,change,action,restart,pause,paused:()=>paused})
  resize();window.addEventListener('resize',resize)
  audio.setMuted(settings.mute)
  let unlocked=false
  function unlock(){if(!unlocked){audio.unlock();unlocked=true}}
  addEventListener('pointerdown',unlock,{capture:true})
  const keyMap={KeyQ:'ice',KeyE:'fire',KeyR:'storm',ShiftLeft:'dash',ShiftRight:'dash',Space:'jump',KeyJ:'attack'}
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    unlock()
    const k=e.code
    if(e.repeat){if(!paused)e.preventDefault();return}
    if(k==='Escape'){paused?ui.close():ui.show('settings');return}
    if(k==='KeyM'||k==='KeyH'){ui.show(k==='KeyM'?'map':'guide');return}
    if(paused)return
    if(k==='KeyF'){game.interact();return}
    if(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k)||keyMap[k]){
      e.preventDefault()
      keys.add(k);if(keyMap[k])game.cast(keyMap[k])
    }
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('blur',()=>{release();if(!paused&&game.player.battle)ui.show('settings')})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){release();audio.update(0,{paused:true});last=0}
  })
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if(paused||drag)return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,down:performance.now(),button:e.button,moved:false}
  }
  canvas.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId||paused)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved&&Math.hypot(dx,dy)<4)return
    drag.moved=true;manualView=1.6
    game.yaw-=dx*.0048*settings.sens
    pitch=clamp(pitch+dy*.0032*settings.sens,-.17,.96)
    drag.x=e.clientX;drag.y=e.clientY
  }
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    if(!drag.moved&&drag.button===0&&!drag.held)game.cast('attack')
    drag=null
  }
  canvas.onpointercancel=()=>{drag=null}
  canvas.onwheel=e=>{if(!paused)zoom=clamp(zoom+e.deltaY*.0045,3.6,11)}
  const pad=$('pad')
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);stick=e.pointerId;pad.onpointermove(e)}
  pad.onpointermove=e=>{
    if(stick!==e.pointerId)return
    const r=pad.getBoundingClientRect(),x=(e.clientX-r.x)/r.width-.5,z=(e.clientY-r.y)/r.height-.5
    const k=Math.max(.32,Math.hypot(x,z))
    stickX=x/k;stickZ=z/k
    pad.firstChild.style.transform='translate('+stickX*35+'px,'+stickZ*35+'px)'
  }
  pad.onlostpointercapture=()=>{stick=null;stickX=stickZ=0;pad.firstChild.style.transform=''}
  function input(dt){
    const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
    if(keys.has('ArrowLeft')||keys.has('ArrowRight'))manualView=1.6
    game.yaw+=axis('ArrowLeft','ArrowRight')*dt*2.6*settings.sens
    pitch=clamp(pitch+axis('ArrowDown','ArrowUp')*dt*1.36,-.17,.96)
    if(drag&&!drag.moved&&drag.button===0&&performance.now()-drag.down>135)drag.held=true
    const yaw=game.yaw,dx=axis('KeyD','KeyA')+stickX,dz=axis('KeyS','KeyW')+stickZ
    const held=attack||keys.has('KeyJ')||!!(drag?.held&&!drag.moved)
    return {x:dx*cos(yaw)+dz*sin(yaw),z:dz*cos(yaw)-dx*sin(yaw),yaw,attack:held}
  }
  function orbit(p,dt){
    const close=game.enemies.some(e=>e.angry&&e.hp&&distance(e,p)<10)
    manualView=Math.max(0,manualView-dt)
    if(close&&p.hp&&!manualView&&!drag?.moved&&p.action!=='dash'){
      // Reacquire the boss after a roll through its legs, leaving free look in control.
      const dragon=game.enemies.find(e=>e.kind==='dragon'&&e.hp&&e.angry)
      if(dragon&&distance(dragon,p)<9){
        const target=Math.atan2(p.x-dragon.x,p.z-dragon.z)
        const delta=target-game.yaw
        game.yaw+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*7.1))
      }
    }
    combatCamera=T.MathUtils.damp(combatCamera,close?1:0,close?4.5:2.5,dt)
    const tilt=pitch+combatCamera*.245
    const aim=T.MathUtils.smoothstep(zoom,3.6,6.17)
    const yaw=game.yaw, base=height(p.x,p.z),eye=base+1.31+.9*aim+(p.y-base)*.65
    eyeY=eyeY===undefined?eye:T.MathUtils.damp(eyeY,eye,18,dt)
    const sx=sin(yaw)*cos(tilt),sz=cos(yaw)*cos(tilt),sy=sin(tilt)
    let end=zoom+combatCamera*1.55
    for(let i=.4;i<=end;i+=.22){
      const x=p.x+sx*i,z=p.z+sz*i,y=eyeY+sy*i
      if((buildings?buildings.wall(x,y,z):wall(x,y,z))||height(x,z)>y-.28){end=Math.max(1.18,i-.32);break}
    }
    camDistance=camDistance>end?end:T.MathUtils.damp(camDistance,end,8,dt)
    const d=camDistance
    camera.position.set(p.x+sx*d,eyeY+sy*d,p.z+sz*d)
    camera.rotation.set(-tilt,yaw,0,'YXZ')
    if(settings.shake&&(trauma>0||impactAge<.26)) {
      const kick=trauma*trauma
      const recoil=impactSide*Math.exp(-impactAge*16)*cos(impactAge*37)
      camera.translateX(.075*recoil+.045*sin(time*96)*kick)
      camera.position.y+=cos(time*67)*kick*.053
      camera.rotation.z+=recoil*.012
      camera.position.addScaledVector(camera.getWorldDirection(direction),-.16*kick)
    }
    camera.fov=(innerWidth<innerHeight?64:52)+(settings.shake?trauma*1.65:0)+(p.action==='dash'?sin(p.phase*PI)*4:0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function animate(dt){
    const p=game.player
    orbit(p,dt)
    hero.root.position.set(p.x,p.y,p.z)
    const d=p.yaw-hero.root.rotation.y
    hero.root.rotation.y+=Math.atan2(sin(d),cos(d))*(1-Math.exp(-dt*(p.action==='idle'?20:44)))
    hero.update(dt,time,p)
    ground(heroShadow,p);heroShadow.visible=p.hp>0
    world(dt,time,p,camera,game.taken,settings.quality)
    tracks(dt,p)
    landmarks(dt,time,p)
    for(const update of sideScenes)update(dt,time,p,settings.quality)
    starDial(dt,time,game,settings.quality)
    trailLights(game,time)
    for(const [e,b] of beasts)if(!game.enemies.includes(e)){
      scene.remove(b.root,b.shade,b.warn.root)
      b.warn.dispose()
      b.dispose();beasts.delete(e)
    }
    for(const e of game.enemies){
      const d=distance(e,p)
      if(d>84&&!beasts.has(e))continue
      if(!beasts.has(e))monster(e)
      const b=beasts.get(e)
      b.root.visible=d<84;b.shade.visible=d<43&&e.hp>0
      b.warn.update(e.warning)
      if(!b.root.visible)continue
      b.root.position.set(e.x,e.y,e.z);b.root.rotation.y=e.yaw
      b.update(dt,time,e);ground(b.shade,e)
    }
    lights.forEach(l=>{l.intensity*=Math.exp(-dt*5)})
    $('feedback').style.opacity=red
    effects.update(dt,time,camera,settings.quality)
    destruction.update(dt)
    buildings?.update(dt)
    lens.update(dt,settings.quality,settings.shake?trauma:0)
    ui.update(dt,game,camera)
  }
  function frame(now){
    requestAnimationFrame(frame)
    const elapsed=last?Math.min((now-last)*.001,.08):.0167;last=now
    if(document.hidden)return
    if(!paused){
      const stopped=Math.min(freeze,elapsed)
      freeze-=stopped
      const dt=elapsed-stopped
      time+=dt
      impactAge+=elapsed
      trauma=Math.max(0,trauma-elapsed*3.7);red=Math.max(0,red-elapsed*2)
      const control=input(dt)
      const steps=Math.max(1,Math.ceil(dt*60))
      for(let i=0;i<steps;i++)game.step(dt/steps,control)
      animate(dt)
      audio.update(dt,{paused:false,running:true,battle:game.player.battle,river:shore(game.player.x,game.player.z)<12})
      if(ending&&(ending.delay-=dt)<=0){ui.show(ending.name);ending=null}
    }
    if(!paused||redraw){
      renderer.render(scene,camera)
      redraw=false
    }
  }
  // Queue an actual draw while the loading screen is opaque. Compiling alone
  // leaves first-use uploads for seal textures, ice refraction and 3D noise
  // on the critical path of the player's first combo.
  hero.reset(game.player,time)
  animate(0)
  const {x,z,yaw}=game.player
  const tx=x-8*sin(yaw),tz=z-8*cos(yaw),ty=height(tx,tz)
  for(const spell of ['ice','fire','storm'])effects.cast(spell,tx,ty,tz,yaw)
  effects.impact({target:{x:tx,y:ty,z:tz},heavy:true},{x,z,yaw,action:'slash3'})
  effects.update(.37,time,camera,settings.quality)
  destruction.impact({kind:'ice',x:0,z:45})
  destruction.update(.04)
  await Promise.all([document.fonts.ready,renderer.compileAsync(scene,camera)])
  renderer.setScissor(0,0,16,16)
  renderer.setScissorTest(true)
  renderer.render(scene,camera)
  renderer.setScissorTest(false)
  effects.update(10,time,camera)
  destruction.reset()
  await new Promise(resolve=>requestAnimationFrame(resolve))
  frame(performance.now())
  $('loading').classList.add('ready')
}
play().catch(e=>{
  console.error(e)
  $('loading').querySelector('small').textContent='加载失败，请使用支持 WebGL 2 的浏览器并启用硬件加速。'
})

