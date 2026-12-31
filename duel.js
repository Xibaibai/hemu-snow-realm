let battle=null,guardian,arena
const skill34={r:['冰霜新星',4,0x74e8ff],f:['火焰旋涡',5,0xff6717],t:['连锁闪电',3,0x73faff],u:['风暴之刃',3,0x7dffce],i:['陨星',7,0xff922f],o:['重力井',6,0xab68ff]}
const foes=()=>[battle.b,...animals].filter(b=>b.hp>0)
function limitRing(a,r){
 if(battle?.open)return false
 let l=hypot(a.x,a.z+65)
 if(l<=r)return false
 a.x*=r/l;a.z=-65+(a.z+65)*r/l;return true
}
function ring34(parent,r,color,opacity=.84,w=.08){
 let m=new T.Mesh(new T.RingGeometry(r-w,r,96),new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide}))
 m.rotation.x=-A;m.position.y=.11;parent.add(m);return m
}
function beginDuel(zone=battle?.zone??2){
 clearDefense64()
 const retry=battle?.entry
 hits.clear();outsideStop=0;kick.age=1;clearWaves();if(battle)leaveDuel()
 if(retry&&!practice){
  relocate(retry.x,retry.z);p.face=retry.face;angle=retry.angle;pitch=retry.pitch;zoom=retry.zoom
  if(retry.riding)toggleBoard60()
 }
 const entry={x:p.x,z:p.z,face:p.face,angle,pitch,zoom,look,nav,riding:!!villageRide60}
 clearElements();drag=null;look=false;keys.clear();p.action=null;cool=0;nav=null
 controller61.reset()
 applySpecies(zone)
 if(practice){
 trial();angle=0;pitch=.923;zoom=35;focus.set(0,1,-65)
 if(!arena){
 arena=group(scene,0,0,-65);ring34(arena,10.7,0x9cfaff,.8,.11)
 let f=new Form
 for(let j=0;j<34;j++){
 let a=j*PI/17,x=sin(a)*11.25,z=cos(a)*11.25,h=z>5?.38:.9+.43*cos(a*7)
 f.rock(x,h*.36,z,1.26,h,1.18,0x334f72,a)
 f.rock(x,h*.99,z,1.16,h*.54,1.05,snow,a)
 if(j%3===0){f.cone(x,h*1.61,z,.22,1.08,0x65cde9,5);glow(arena,x,h*1.8,z,1.45,0x83eeff,.68)}
 }
 f.mesh(arena)
 }
 guardian.root.visible=arena.visible=true
 styleArena60(zone)
 }else guardian.root.visible=true
 const maxHP=[560,810,1080,1440][zone]
 const b={model:guardian,x:0,z:-69,hp:maxHP,dead:0,stun:0,flash:0,air:0,vx:0,vz:0,leap:0,wind:0,face:0}
 battle={open:!practice,zone,entry,maxHP,base:now,ice:[],stage:1,freeze:0,shake:0,guard:0,b,hp:100,t:0,phase:'hunt',timer:1.45,n:0,cd:{},combo:0,last:-2,fx:[],text:specialHints60[zone]||'横向翻滚，诱使首领撞上岩壁',until:now+1.4,inv:0,queue:''}
 for(let [i,a] of animals.entries())Object.assign(a,{index:i,dodgeAt63:0,dodgeUntil63:0,recoil:null,lift:0,chill:0,hp:i===2&&zone!==3?0:[18,22,24,30][zone],x:[-5,5,0][i],z:i===2?-73:-66,stun:0,flash:0,dead:0,air:0,delay:1.5+i,wind:0,vx:0,vz:0})
 Object.assign(p,{air:0,flash:0,roll:0,down:0,vy:0})
 if(battle.open)placeEncounter63(battle)
 if(practice){
  battle.timer=4;zoom=24;pitch=.59;relocate(0,-65.8);p.face=PI
  battle.text=isTouch?'按住重击，蓄满松开':'J 六连斩 · Q 格挡 · 长按 L 破防'
  battle.until=now+3.5
 }
 $('duel').hidden=false;$('result').hidden=true;document.body.classList.add('dueling')
}
function discard(o){
 scene.remove(o);o.traverse(m=>{if(m.material)release39(m.material);if(m.userData.dispose)m.geometry.dispose()})
}
function leaveDuel(){
 clearDefense64()
 const g=battle,entry=g.entry
 cancelCharge()
 hits.clear();kick.age=1
 clearWaves()
 for(let l of lights.slice(0,3))l.intensity=0
 for(let a of battle.fx)discard(a.o);thawAll()
 clearElements();applySpecies(-1);guardian.root.visible=false;if(arena)arena.visible=false;for(let a of animals){a.hp=a.dead=a.air=a.chill=0;a.model.root.visible=false;a.recoil=null}
 battle=null;keys.clear();Object.assign(p,{air:0,roll:0,down:0,flash:0,action:null})
 if(g.open)exitField63(g)
 else{
  relocate(entry.x,entry.z);p.face=entry.face
  angle=entry.angle;pitch=entry.pitch;zoom=entry.zoom;look=entry.look;nav=entry.nav
 }
 $('notice').hidden=true
 document.body.classList.remove('dueling');$('duel').hidden=true
}
function say34(text,duration=.8){battle.text=text;battle.until=now+duration}
function combatKey(k){
 let g=battle
 if(k==='h'||k==='e'&&(g.end||!g.open&&p.z>-58&&!canExecute64(g,D(g.b.x,g.b.z)))){if(practice){location.hash='home';location.reload();return}leaveDuel();toast('已离开战斗');return}
 if(k==='escape'&&!g.end){
 cancelCharge();p.block64=false;g.pause=!g.pause;keys.clear();$('result').hidden=!g.pause;$('result').innerHTML='<b>暂停</b><br>Esc 继续　Y 重试　H 撤离';return}
 if(g.pause||g.end)return
 if(g.open&&villageRide60){combatRideKeys63(k);return}
 if(k==='q'){defend64(g);return}
 if(k==='e'){execute64(g);return}
 if(k==='b'&&g.open&&!p.down&&!p.roll&&!p.air&&!p.action){keys.delete('q');p.block64=false;toggleBoard60();return}
 if('wasd'.includes(k)||k==='shift'){keys.add(k);return}
 if(p.down||p.roll){
  if(p.roll&&p.roll<.18&&k==='j')g.queue='j'
  return
 }
 if(p.block64&&keys.has('q')&&k!==' ')return
 if(k===' '&&!p.air&&!(g.cd[k]>now)){
 keys.delete('q');p.block64=false;g.evaded64=false;g.counterUntil64=now+.84
 g.cd[k]=now+1.12;p.roll=.39;chime('u');g.inv=now+.39;p.action=null;g.queue=''
 let x=+keys.has('d')-keys.has('a'),z=+keys.has('s')-keys.has('w')
 g.dir=x||z?atan2(x,z)+(g.open?angle:0):p.face+PI;p.face=g.dir;return}
 if(k==='g'&&progress.cup&&g.hp<100){progress.cup=false;save();g.hp=min(100,g.hp+25);say34('热奶茶 · 恢复生命');return}
 if(k==='k'&&!p.air){p.vy=6.7;p.air=.01;return}
 const heavy=k==='l'
 if(heavy&&!keys.has('l'))return
 if(!heavy&&k!=='j'&&!skill34[k]||g.cd[k]>now)return
 if(p.action){
 if(p.action.age<p.action.hit+.04){g.queue=k;return}
 if(k==='j'||heavy){g.queue=k;return}
 }
 let target=foes().sort((a,b)=>D(a.x,a.z)-D(b.x,b.z))[0]
 if(!target)return
 if(!heavy&&k!=='j'&&g.b.hp>0)target=g.b
 p.face=atan2(target.x-p.x,target.z-p.z)
 if(heavy||k==='j'){startCut64(g,target,heavy);return}
 g.cd[k]=now+skill34[k][1]
 p.action={advance:0,k,age:0,hit:.259,duration:.59,combo:0,cast:false}
 chime(k);if(!window.capture){let a=new Audio(audio[k]||audio.t);a.volume=.28;a.play().catch(()=>{})}
}
function strikeEnemy(b,d,stun=0,sword=false){
 if(!b.hp)return
 if(b===battle.b&&d>=11&&stun>.18)battle.guard=0
 let g=battle,large=b===g.b,before=b.hp
 if(large&&g.phase==="charge")d*=.4;
 b.hp=max(0,b.hp-Math.round(d*(large&&g.phase==='dazed'?1.55:1)*(progress.crown?1.1:1)))
 b.flash=.13;b.dead=.43
 if(!large||g.phase==='hunt'&&stun>.18)b.stun=max(b.stun,large?min(.76,stun):stun);if(!sword){
  const hard=stun>.45
  punch(b,before-b.hp,hard?1:0,atan2(b.x-p.x,b.z-p.z),false,large&&stun>.18?(hard?.075:.032):0)
 }
 if(!b.hp&&!large){g.hp=min(100,g.hp+8);say34(speciesName60(g.zone,b.index)+'消散 · 回复 8')}
}
function hurt(n,a,strong=false){
 let g=battle;if(g.end)return false
 const source=a===g.b?(g.phase==='dive'?g.diveStart:g.attack64):null
 const from=incomingAngle64(p,a,source)
 const response=incoming64(g,a,from)
 if(response==='block'){
  const loss=max(1,Math.round(n*gearStats().defense*.2))
  g.hp=max(0,g.hp-loss);g.inv=now+.38;g.freeze=.042
  burst(p.x,p.z,0x88e4ff,1.15);say34('格挡  −'+loss,.48);chime('hit')
 }
 if(response!=='hurt')return false
 p.block64=false;keys.delete('q');g.last=-2
 n=max(1,Math.round(n*gearStats().defense*[.77,.9,1,1.12][g.zone]))
 punch(p,min(n,g.hp),strong?2:1,from+PI,true,strong?.09:.05);g.hp=max(0,g.hp-n);p.flash=.13;g.inv=now+.83;g.queue='';p.action=null
 if(villageRide60){
  const q=villageRide60;q.speed*=.55;q.vx*=.55;q.vz*=.55;q.charge=q.slash=0
  say34('受击减速  −'+n,.6);return true
 }
 let t=from+PI;g.kx=sin(t)*13;g.kz=cos(t)*13
 if(strong){p.vy=5;p.air=.01;p.down=.85}
 say34('受击  −'+n,.52);return true
}
function effect(x,z,duration,fn){
 let o=group(scene,x,battle.open?floorAt(x,z):0,z);battle.fx.push({o,duration,fn,age:0});return o
}
function burst(x,z,color,radius){
 let o=effect(x,z,.48,(u,dt,o)=>{
 o.children[0].scale.setScalar(.26+u);o.children[0].material.opacity=1-u
 for(let j=1;j<o.children.length;j++){
 let m=o.children[j],a=j*2.4
 m.position.set(sin(a)*u*radius,.4+sin(u*PI)*(1+j%4*.38),cos(a)*u*radius);m.scale.setScalar(.13*(1-u));m.rotation.z=u*5}})
 ring34(o,radius,color).userData.dispose=true
 for(let j=0;j<23;j++)mesh(o,gem,new T.MeshBasicMaterial({color:j%3?color:0xffffff}),0,0,0,.1,.1,.1)
}
function impact(k){
 let g=battle,b=g.b

 if(k==='r'){iceWave();if(g.open){nature.spell('r',p.x,p.z,5);riverSpell()}return}
 unleash(k)
}
function phase34(phase,t){
 let g=battle;g.phase=phase;g.timer=t;g.b.wind=0
 if(phase==='dazed')g.executed64=false
 if(g.warn){discard(g.warn);g.fx=g.fx.filter(a=>a.o!==g.warn);g.warn=null}
}
function telegraph(kind){
 let g=battle,b=g.b,d=(kind==='rush'?1.2:kind==='sweep'?.83:1.35)*(g.rage?.76:1)
 phase34(kind,d);g.dirB=b.face;g.hit=false
 let o=g.warn=effect(b.x,b.z,d+.2,()=>{});o.rotation.y=b.face
 let mat=new T.MeshBasicMaterial({color:0xff392b,transparent:true,opacity:.38,side:T.DoubleSide,depthWrite:false})
 if(kind==='rush'){
 rushLane63(o,mat)
 }else{
 let radius=kind==='sweep'?4.6:8
 let m=mesh(o,new T.CircleGeometry(radius,64),mat,0,.14,0);m.rotation.x=-A;m.castShadow=false;m.userData.dispose=true
 ring34(o,radius,0xffad4e).userData.dispose=true
 }
 groundWarning63(o)
}
function finish34(win){
 cancelCharge()
 let g=battle;restoreWeather();g.end=true;clearDefense64();p.action=null;g.queue='';keys.clear()
 let title=win?'试剑完成':'倒在霜林',detail=win?g.t.toFixed(1)+' 秒':'等红线锁定，横向翻滚躲开冲撞'
 if(win&&!practice){
  const first=!progress.bossWins[g.zone]
  const crystals=[1,2,3,5][g.zone]+(first?2:0)
  progress.bossWins[g.zone]++
  progress.crystals=(progress.crystals||0)+crystals
  if(g.zone===2)progress.crown=true
  awardXP(80)
  title=bossNames60[g.zone]+(first?' · 首胜':'已击败')
  detail=g.t.toFixed(1)+' 秒　雪晶 +'+crystals+'　经验 +80'
  if(g.zone===2&&first)detail+='<br>霜角护符 · 后续伤害 +10%'
 }
 $('result').hidden=false;$('result').innerHTML='<b>'+title+'</b><br>'+detail+'<br>'+(isTouch?'再战　离开':'Y 再战　E 离开')
}
function fight(dt){
 let g=battle,b=g.b
 if(g.end)return
 g.t+=dt;g.timer-=dt
 p.roll=max(0,p.roll-dt);p.down=max(0,p.down-dt);p.flash=max(0,p.flash-dt)
 if(p.air){p.vy-=15*dt;p.air=max(0,p.air+p.vy*dt)}
 if(g.open){
  if(!villageRide60){
   const roll=p.roll?11:0
   movePlayer63(((g.kx||0)+roll*sin(g.dir||0))*dt,((g.kz||0)+roll*cos(g.dir||0))*dt)
  }
  g.kx=(g.kx||0)*Math.exp(-9*dt);g.kz=(g.kz||0)*Math.exp(-9*dt)
  if(b.hp&&g.hp&&D(b.x,b.z)>64){leaveDuel();toast('已甩开追兵');return}
 }else{
  if(p.roll){p.x+=sin(g.dir)*dt*11;p.z+=cos(g.dir)*dt*11}
  if(g.kx||g.kz){p.x+=g.kx*dt;p.z+=g.kz*dt;g.kx*=Math.exp(-9*dt);g.kz*=Math.exp(-9*dt)}
 }
 if(!g.open&&p.z>-55.6&&keys.has('s')&&!p.down&&!p.roll){combatKey('h');return}limitRing(p,9.65)
 if(!villageRide60&&!p.action&&!p.down&&!p.roll){let k=g.queue;g.queue='';if(k||keys.has('j'))combatKey(k||'j')}
 for(let i=g.fx.length-1;i>=0;i--){
 let f=g.fx[i];f.age+=dt;f.fn(min(1,f.age/f.duration),dt,f.o)
 if(f.age>=f.duration){discard(f.o);g.fx.splice(i,1)}}
 if(!b.hp){finish34(true);return}
 b.stun=max(0,b.stun-dt);b.flash=max(0,b.flash-dt);b.dead=max(0,b.dead-dt)
 stageTick(g,dt)
 let d=D(b.x,b.z),dir=atan2(p.x-b.x,p.z-b.z),speed=(g.rage?5.2:3.4)*[1.25,.74,1,1.1][g.zone]
 b.vx=b.vz=0
 if(g.open)bossStep64(g,dt)
 else if(g.phase==='special'){resolveSpecial60(g)}else if(g.phase==='leap'){slamTick(g)}else if(g.phase==='hunt'){
 b.face=dir
 if(b.stun)g.timer+=dt
 else if(g.timer<=0){
 let idx=g.n++
 if(g.zone!==2&&idx%2===0)startSpecial60(g)
 else if(g.zone===2&&g.rage&&idx%2===0)startSlam(g)
 else{let kind=g.stage>1&&idx%3===1?'rush':idx%3===2?'quake':d<4.1?'sweep':'rush';g.repeat=g.stage>1&&kind==='rush';telegraph(kind)}
 }else if(d>3&&g.n>0){
 b.vx=sin(dir)*speed;b.vz=cos(dir)*speed;b.x+=dt*b.vx;b.z+=dt*b.vz}
 }else if(['rush','sweep','quake'].includes(g.phase)){
 b.wind=min(.78,max(.001,g.timer))
 if(g.timer<=0){
 if(g.phase==='rush')phase34('charge',chargeTime63)
 else{
 let quake=g.phase==='quake';burst(b.x,b.z,quake?0x70dfff:0xff9047,quake?8:4.6)
 if(quake&&g.stage>1)addIce(b.x,b.z,false);if(g.open&&quake)impactTerrain63(b.x,b.z,7,'quake')
 if(d<(quake?8:4.6)&&(!quake||max(p.air,villageRide60?.air||0)<.39))hurt(quake?26:19,b,quake)
 phase34('recover',.76)
 }}
 }else if(g.phase==='charge'){
 b.vx=sin(g.dirB)*chargeSpeed63;b.vz=cos(g.dirB)*chargeSpeed63
 const travel=min(dt,max(0,g.timer+dt))
 const blocked=g.open&&!advanceFoe63(b,b.vx*travel,b.vz*travel,.8)
 if(!g.open){b.x+=b.vx*dt;b.z+=b.vz*dt}
 if(g.open)impactTerrain63(b.x,b.z,1.9,'charge')
 if(D(b.x,b.z)<1.73&&!g.hit){hurt(28,b,true);g.hit=true}
 if(blocked||limitRing(b,9)||g.timer<0||pillarCrash(b)){burst(b.x,b.z,0xffd27b,3);if(g.repeat){g.repeat=false;b.face=atan2(p.x-b.x,p.z-b.z);telegraph('rush')}else{phase34('dazed',2.4);b.stun=2.4;g.guard=0}}
 }else if(g.timer<=0)phase34('hunt',g.rage?.74:1.19)
 if(b.air<=0)recoilStep(b,dt)
 else b.recoil=null
 limitRing(b,9)
 for(let a of animals)if(a.hp){if(g.open)minion63(g,a,dt);else minion60(g,a,dt)}
 stagger64(g)
 if(!g.hp)finish34(false)
}
function paintDuel(dt){
 let g=battle,b=g.b
 if(g.rage){lights[1].position.set(b.x,floorAt(b.x,b.z)+3+b.air,b.z);lights[1].color.set(0xff351a);lights[1].intensity=31+7*sin(now*8)}
 b.ram=g.phase==='dazed'?.26:0
 b.model.update(b,{...state,rings:[]},now,dt)
 if(g.uiAt>now&&!g.end&&g.uiHp===g.hp&&g.uiBoss===b.hp)return
 g.uiAt=now+.073;g.uiHp=g.hp;g.uiBoss=b.hp
 let msg={leap:'跃击 · 进入青色安全圈',rush:'冲撞锁定 · 横向翻滚',charge:'冲撞',sweep:'爪击 · 躲开红圈',quake:'冰震 · K 跳跃或翻滚',dazed:'失衡 · 伤害提高 55%'}
 msg.special=specialHints60[g.zone]
 $('bossbar').innerHTML='<b>'+bossNames60[g.zone]+'</b>　'+(g.open?Math.round(D(b.x,b.z))+' m　':'')+b.hp+' / '+g.maxHP+' · '+['','试探','冰封','风暴'][g.stage]+bar34(b.hp/g.maxHP,g.rage?'#ff4848':'#57ddef')
 const hint=(g.hint64?g.hint64+(g.warn?'　'+max(0,g.timer).toFixed(1)+'s':''):'')||g.dragonHint|| (msg[g.phase]?msg[g.phase]+'　'+max(0,g.timer).toFixed(1)+'s':now<g.until?g.text:b.stun?'失衡':g.guard>=6?'格挡 · 蓄力重击或魔法破防':onIce(p)?'冰面 · 惯性增加':'')
 const cue=actionStatus64(g)
 $('tip34').textContent=g.end?'':(now<g.reactionEnd?g.reaction+'　':'')+(hint===cue?'':hint)
 $('action64').hidden=!cue
 $('action64').textContent=cue
 $('action64').classList.toggle('ready',!!cue&&cue.includes('处决'))
 if(villageRide60){
  $('belt').innerHTML='生命 '+g.hp+' / 100　'+(isTouch?'技能可撤离':'J 挥剑　R F T U I O 魔法　空格 蓄力跳　B 下板　H 撤离')+bar34(g.hp/100,'#53e1b4')
  return
 }
 $('belt').innerHTML=isTouch?'生命 '+g.hp+' / 100'+bar34(g.hp/100,'#53e1b4'):'生命 '+g.hp+' / 100　　J 六连斩　L 重击　Q 格挡　E 处决　空格 翻滚 '+(g.cd[' ']>now?(g.cd[' ']-now).toFixed(1):'')+'　K 跳跃　'+(g.open?'B 滑雪　':'')+'Esc 暂停　H 撤离'+(progress.cup?'　G 奶茶':'')+bar34(g.hp/100,'#53e1b4')+Object.entries(skill34).map(([k,[n]])=>'<span class="'+(g.cd[k]>now?'cd':'')+'">'+k.toUpperCase()+' '+(g.cd[k]>now?(g.cd[k]-now).toFixed(1)+'s':n)+'</span>').join('')
}
function bar34(f,c){return '<i><u style="width:'+100*f+'%;background:'+c+'"></u></i>'}
