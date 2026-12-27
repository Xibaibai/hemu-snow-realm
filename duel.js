let battle=null,guardian,arena
const skill34={r:['冰霜新星',4,0x74e8ff],f:['火焰旋涡',5,0xff6717],t:['连锁闪电',3,0x73faff],u:['风暴之刃',3,0x7dffce],i:['陨星',7,0xff922f],o:['重力井',6,0xab68ff]}
const foes=()=>[battle.b,...animals].filter(b=>b.hp>0)
function limitRing(a,r){
 let l=hypot(a.x,a.z+65)
 if(l<=r)return false
 a.x*=r/l;a.z=-65+(a.z+65)*r/l;return true
}
function ring34(parent,r,color,opacity=.84,w=.08){
 let m=new T.Mesh(new T.RingGeometry(r-w,r,96),new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide}))
 m.rotation.x=-A;m.position.y=.11;parent.add(m);return m
}
function beginDuel(){
 hits.clear();outsideStop=0;kick.age=1;clearWaves();if(battle)leaveDuel()
 const entry=[p.x,p.z];trial();clearElements();drag=null;look=false;keys.clear();p.action=null;relocate(...(hypot(entry[0],entry[1]+65)<10?entry:[0,-59]))
 angle=0;pitch=.923;zoom=35;focus.set(0,1,-65)
 guardian??=wolf(scene,true)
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
 const b={model:guardian,x:0,z:-69,hp:1080,dead:0,stun:0,flash:0,air:0,vx:0,vz:0,leap:0,wind:0,face:0}
 battle={base:now,ice:[],stage:1,freeze:0,shake:0,guard:0,b,hp:100,t:0,phase:'hunt',timer:1.45,n:0,cd:{},combo:0,last:-2,fx:[],text:'横向翻滚，诱使雪兽撞上岩壁',until:now+1.4,inv:0,queue:''}
 for(let [i,a] of animals.entries())Object.assign(a,{recoil:null,lift:0,hp:i===2?0:24,x:i===0?-5:5,z:-66,stun:0,flash:0,dead:0,air:0,delay:1.5+i,wind:0,vx:0,vz:0})
 Object.assign(p,{air:0,flash:0,roll:0,down:0,vy:0})
 if(practice){
  battle.timer=4;zoom=24;pitch=.59;relocate(0,-65.8);p.face=PI
  battle.text=isTouch?'按住重击，蓄满松开':'按住 J 三连斩 · 按住 L 蓄力，松开破防'
  battle.until=now+3.5
 }
 $('duel').hidden=false;$('result').hidden=true;document.body.classList.add('dueling')
}
function discard(o){
 scene.remove(o);o.traverse(m=>{if(m.material)release39(m.material);if(m.userData.dispose)m.geometry.dispose()})
}
function leaveDuel(){
 cancelCharge()
 hits.clear();kick.age=1
 clearWaves()
 for(let l of lights.slice(0,3))l.intensity=0
 for(let a of battle.fx)discard(a.o);thawAll()
 clearElements();guardian.root.visible=arena.visible=false;for(let a of animals){a.hp=a.dead=a.air=0}
 battle=null;keys.clear();Object.assign(p,{air:0,roll:0,down:0,flash:0,action:null})
 document.body.classList.remove('dueling');$('duel').hidden=true
}
function say34(text,duration=.8){battle.text=text;battle.until=now+duration}
function combatKey(k){
 let g=battle
 if((k==='h'||k==='e')&&(g.end||p.z>-58)){if(practice){location.hash='home';location.reload();return}leaveDuel();angle=0;pitch=.7;zoom=26;nav=stops[11];homeward=true;toast('沿河谷回到桥头');return}
 if(k==='escape'&&!g.end){
 cancelCharge();g.pause=!g.pause;keys.clear();$('result').hidden=!g.pause;$('result').innerHTML='<b>暂停</b><br>Esc 继续　Y 重试　南行撤离';return}
 if(g.pause||g.end)return
 if('wasd'.includes(k)||k==='shift'){keys.add(k);return}
 if(p.down||p.roll)return
 if(k===' '&&!p.air&&!(g.cd[k]>now)){
 g.cd[k]=now+1.12;p.roll=.39;chime('u');g.inv=now+.39;p.action=null;g.queue=''
 let x=+keys.has('d')-keys.has('a'),z=+keys.has('s')-keys.has('w')
 g.dir=x||z?atan2(x,z):p.face+PI;p.face=g.dir;return}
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
 if(heavy){g.combo=2;g.last=-2;p.action=swordAction(2,true);return}
 if(k==='j'){
 g.combo=now-g.last<.86?(g.combo+1)%3:0;g.last=now
 let d=D(target.x,target.z),reach=target===g.b?3.12:1.9
 g.advance=d<3.65?min(.75,max(0,d-reach)):0
 }else g.cd[k]=now+skill34[k][1]
 if(k==='j'){p.action={...swordAction(g.combo),advance:g.advance};swingSound();return}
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
 if(!b.hp&&!large){g.hp=min(100,g.hp+8);say34('雪狼消散 · 回复 8')}
}
function hurt(n,a,strong=false){
 let g=battle;if(g.inv>now||g.end)return
 punch(p,min(n,g.hp),strong?2:1,atan2(p.x-a.x,p.z-a.z),true,strong?.09:.05);g.hp=max(0,g.hp-n);p.flash=.13;g.inv=now+.83;g.queue='';p.action=null
 let t=atan2(p.x-a.x,p.z-a.z);g.kx=sin(t)*13;g.kz=cos(t)*13
 if(strong){p.vy=5;p.air=.01;p.down=.85}
 say34('受击  −'+n,.52)
}
function effect(x,z,duration,fn){
 let o=group(scene,x,0,z);battle.fx.push({o,duration,fn,age:0});return o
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

 if(k==='r'){iceWave();return}
 unleash(k)
}
function phase34(phase,t){
 let g=battle;g.phase=phase;g.timer=t;g.b.wind=0
 if(g.warn){discard(g.warn);g.fx=g.fx.filter(a=>a.o!==g.warn);g.warn=null}
}
function telegraph(kind){
 let g=battle,b=g.b,d=(kind==='rush'?1.2:kind==='sweep'?.83:1.35)*(g.rage?.76:1)
 phase34(kind,d);g.dirB=b.face;g.hit=false
 let o=g.warn=effect(b.x,b.z,d+.2,()=>{});o.rotation.y=b.face
 let mat=new T.MeshBasicMaterial({color:0xff392b,transparent:true,opacity:.38,side:T.DoubleSide,depthWrite:false})
 if(kind==='rush'){
 box(o,mat,0,.14,10,3.4,.02,20).castShadow=false
 for(let s of [-1,1])box(o,new T.MeshBasicMaterial({color:0xffb14b}),s*1.7,.16,10,.06,.02,20)
 }else{
 let radius=kind==='sweep'?4.6:8
 let m=mesh(o,new T.CircleGeometry(radius,64),mat,0,.14,0);m.rotation.x=-A;m.castShadow=false;m.userData.dispose=true
 ring34(o,radius,0xffad4e).userData.dispose=true
 }}
function finish34(win){
 cancelCharge()
 let g=battle;restoreWeather();g.end=true;p.action=null;g.queue='';keys.clear()
 if(win&&!practice){progress.crystals=(progress.crystals||0)+3;progress.crown=true;save()}
 $('result').hidden=false;$('result').innerHTML=win&&practice?'<b>试剑完成</b><br>'+g.t.toFixed(1)+' 秒 · Y 再战　E 离开':win?'<b>霜角雪兽已击败</b><br>'+g.t.toFixed(1)+' 秒　雪晶 +3　共 '+progress.crystals+' 枚<br>霜角护符已装备 · 后续伤害 +10%<br>Y 再战　E 离开':'<b>倒在霜林</b><br>等红线锁定，横向翻滚躲开冲撞<br>Y 再战　E 离开'
}
function fight(dt){
 let g=battle,b=g.b
 if(g.end)return
 g.t+=dt;g.timer-=dt
 p.roll=max(0,p.roll-dt);p.down=max(0,p.down-dt);p.flash=max(0,p.flash-dt)
 if(p.air){p.vy-=15*dt;p.air=max(0,p.air+p.vy*dt)}
 if(p.roll){p.x+=sin(g.dir)*dt*11;p.z+=cos(g.dir)*dt*11}
 if(g.kx||g.kz){p.x+=g.kx*dt;p.z+=g.kz*dt;g.kx*=Math.exp(-9*dt);g.kz*=Math.exp(-9*dt)}
 if(p.z>-55.6&&keys.has('s')&&!p.down&&!p.roll){combatKey('h');return}limitRing(p,9.65)
 if(!p.action&&!p.down&&!p.roll){let k=g.queue;g.queue='';if(k||keys.has('j'))combatKey(k||'j')}
 for(let i=g.fx.length-1;i>=0;i--){
 let f=g.fx[i];f.age+=dt;f.fn(min(1,f.age/f.duration),dt,f.o)
 if(f.age>=f.duration){discard(f.o);g.fx.splice(i,1)}}
 if(!b.hp){finish34(true);return}
 b.stun=max(0,b.stun-dt);b.flash=max(0,b.flash-dt);b.dead=max(0,b.dead-dt)
 stageTick(g,dt)
 let d=D(b.x,b.z),dir=atan2(p.x-b.x,p.z-b.z),speed=g.rage?5.2:3.4
 b.vx=b.vz=0
 if(g.phase==='leap'){slamTick(g)}else if(g.phase==='hunt'){
 b.face=dir
 if(b.stun)g.timer+=dt
 else if(g.timer<=0){
 let idx=g.n++;if(g.rage&&idx%2===0)startSlam(g);else{let kind=g.stage>1&&idx%3===1?'rush':idx%3===2?'quake':d<4.1?'sweep':'rush';g.repeat=g.stage>1&&kind==='rush';telegraph(kind)}
 }else if(d>3&&g.n>0){
 b.vx=sin(dir)*speed;b.vz=cos(dir)*speed;b.x+=dt*b.vx;b.z+=dt*b.vz}
 }else if(['rush','sweep','quake'].includes(g.phase)){
 b.wind=min(.78,max(.001,g.timer))
 if(g.timer<=0){
 if(g.phase==='rush')phase34('charge',1.65)
 else{
 let quake=g.phase==='quake';burst(b.x,b.z,quake?0x70dfff:0xff9047,quake?8:4.6)
 if(quake&&g.stage>1)addIce(b.x,b.z,false);if(d<(quake?8:4.6)&&(!quake||p.air<.39))hurt(quake?26:19,b,quake)
 phase34('recover',.76)
 }}
 }else if(g.phase==='charge'){
 b.vx=sin(g.dirB)*18;b.vz=cos(g.dirB)*18;b.x+=b.vx*dt;b.z+=b.vz*dt
 if(D(b.x,b.z)<1.73&&!g.hit){hurt(28,b,true);g.hit=true}
 if(limitRing(b,9)||g.timer<0||pillarCrash(b)){burst(b.x,b.z,0xffd27b,3);if(g.repeat){g.repeat=false;b.face=atan2(p.x-b.x,p.z-b.z);telegraph('rush')}else{phase34('dazed',2.4);b.stun=2.4;g.guard=0}}
 }else if(g.timer<=0)phase34('hunt',g.rage?.74:1.19)
 recoilStep(b,dt);limitRing(b,9)
 for(let a of animals)if(a.hp){
 let l=D(a.x,a.z);a.face=atan2(p.x-a.x,p.z-a.z);a.delay-=dt
 if(a.lift){a.lift=max(0,a.lift-dt);a.air=sin(a.lift*PI/.6)*1.4}
 a.vx=a.vz=0
 if(!a.stun&&l>1.6){a.vx=sin(a.face)*2.26;a.vz=cos(a.face)*2.26;a.x+=a.vx*dt;a.z+=a.vz*dt}
 else if(!a.stun&&a.delay<=0&&p.air<.48){hurt(6,a);a.delay=2.1}
 limitRing(a,9.75)}
 if(!g.hp)finish34(false)
}
function paintDuel(dt){
 let g=battle,b=g.b
 if(g.rage){lights[1].position.set(b.x,3,b.z);lights[1].color.set(0xff351a);lights[1].intensity=31+7*sin(now*8)}
 b.ram=g.phase==='dazed'?.26:0
 b.model.update(b,{...state,rings:[]},now,dt)
 if(g.uiAt>now&&!g.end&&g.uiHp===g.hp&&g.uiBoss===b.hp)return
 g.uiAt=now+.073;g.uiHp=g.hp;g.uiBoss=b.hp
 let msg={leap:'跃击 · 进入青色安全圈',rush:'冲撞锁定 · 横向翻滚',charge:'冲撞',sweep:'爪击 · 躲开红圈',quake:'冰震 · K 跳跃或翻滚',dazed:'撞岩眩晕 · 伤害提高 55%'}
 $('bossbar').innerHTML='<b>阿勒泰 · 霜角雪兽</b>　'+b.hp+' / 1080 · '+['','试探','冰封','风暴'][g.stage]+(g.rage?'　狂暴':'')+bar34(b.hp/1080,g.rage?'#ff4848':'#57ddef')
 $('tip34').textContent=g.end?'':msg[g.phase]?msg[g.phase]+'　'+max(0,g.timer).toFixed(1)+'s':now<g.until?g.text:b.stun?'失衡':g.guard>=3?'雪兽格挡 · 蓄力重击或魔法破防':onIce(p)?'冰面 · 惯性增加':''
 $('belt').innerHTML=isTouch?'生命 '+g.hp+' / 100'+bar34(g.hp/100,'#53e1b4'):'生命 '+g.hp+' / 100　　J 三连斩　L 蓄力破防　空格 翻滚 '+(g.cd[' ']>now?(g.cd[' ']-now).toFixed(1):'')+'　K 跳跃　Esc 暂停　南行撤离'+(progress.cup?'　G 奶茶':'')+bar34(g.hp/100,'#53e1b4')+Object.entries(skill34).map(([k,[n]])=>'<span class="'+(g.cd[k]>now?'cd':'')+'">'+k.toUpperCase()+' '+(g.cd[k]>now?(g.cd[k]-now).toFixed(1)+'s':n)+'</span>').join('')
}
function bar34(f,c){return '<i><u style="width:'+100*f+'%;background:'+c+'"></u></i>'}
