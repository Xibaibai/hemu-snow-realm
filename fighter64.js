const cutNames64={
 slash:'一式 · 斜斩',backhand:'二式 · 回锋',spin:'三式 · 回旋',thrust:'四式 · 突刺',leap:'五式 · 跳劈',whirl:'六式 · 旋风',
 dash:'拔刀斩',forward:'跨步刺',side:'横移斩',retreat:'后撤斩',air:'空旋斩',plunge:'坠地劈',counter:'翻滚反击',heavy:'重击 · 破雪',execute:'破势 · 终结'
}
function clearDefense64(){
 p.block64=false;p.parry64=p.hurt64=p.hurtDir64=0
}
function defend64(g){
 if(villageRide60||p.roll||p.air||p.down||p.block64||p.action?.move==='execute')return
 if(p.action&&!p.action.charging&&!p.action.cast)return
 cancelCharge()
 p.action=null;g.queue='';g.last=-2
 keys.add('q');p.block64=true
 if(!(g.nextGuard64>now)){g.blockAt64=now;g.nextGuard64=now+.48}
 else g.blockAt64=-1
 const target=foes().sort((a,b)=>D(a.x,a.z)-D(b.x,b.z))[0]
 if(target)p.face=atan2(target.x-p.x,target.z-p.z)
}
function defenseTick64(dt){
 if(!keys.has('q'))p.block64=false
 p.parry64=max(0,(p.parry64||0)-dt/.38)
 p.hurt64=max(0,(p.hurt64||0)-dt/.35)
}
function flash64(g,label,color){
 reaction60(label);g.reactionEnd=now+.78
 burst(p.x,p.z,color,2.12);chime('hit')
}
function incoming64(g,a,from){
 const angle=from-p.face
 const result=defense64({roll:p.roll,inv:g.inv>now,block:p.block64&&keys.has('q'),age:now-g.blockAt64,angle})
 if(result==='perfect'&&!g.evaded64){
  g.evaded64=true;g.slow64=.42
  flash64(g,'完美闪避',0x72dffc)
 }
 if(result==='parry'){
  g.inv=now+.43;p.parry64=1;g.freeze=max(g.freeze,.065)
  flash64(g,'完美弹反',0xffda74)
  if(a===g.b){
   if(!a.air)g.stagger64=1.75
  }else{a.stun=1.25;a.delay=1.8}
 }else if(result==='hurt'){
  p.hurt64=1;p.hurtDir64=angle
 }
 return result
}
function stagger64(g){
 const b=g.b
 if(!g.stagger64||!b.hp)return
 if(g.open)cancelBoss64(g)
 phase34('dazed',g.phase==='dazed'?max(g.timer,g.stagger64):g.stagger64)
 g.stagger64=0;g.executed64=false
 g.hint64=g.dragonHint='';g.guard=0
 b.stun=g.timer;b.recoil=null
 burst(b.x,b.z,0xffce86,2.9)
}
function execute64(g){
 const b=g.b,d=D(b.x,b.z)
 if(!canExecute64(g,d)||p.down||p.air||p.roll||p.action?.move==='execute')return
 cancelCharge()
 g.executed64=true;g.queue='';g.last=-2;g.inv=now+.49
 g.timer=max(.55,g.timer)
 p.block64=false;keys.delete('q')
 p.face=atan2(b.x-p.x,b.z-p.z)
 p.action={...swordAction(0,false,'execute'),advance:limit(d-2.65,0,1.95)}
 swingSound()
}
function startCut64(g,target,heavy){
 const counter=!heavy&&!p.air&&g.counterUntil64>now
 const combo=heavy||counter||p.air||now-g.last>=.92?0:(g.combo+1)%6
 const m=selectSword64(combo,keys,p.air>0,counter,heavy)
 g.counterUntil64=0;g.combo=m.combo;g.last=heavy||p.air?-2:now
 const d=D(target.x,target.z),reach=target===g.b?3.12:1.9
 if(!m.advance&&!m.heavy)m.advance=d<4.1?limit(d-reach,0,.82):0
 if(m.advance>0&&!m.side)m.advance=min(m.advance,max(0,d-reach+.34))
 if(m.move==='plunge')p.vy=min(p.vy,-p.air/m.hit)
 p.action=m
 if(!m.charging)swingSound()
}
function actionStatus64(g){
 if(villageRide60||g.end||g.pause)return ''
 if(canExecute64(g,D(g.b.x,g.b.z))&&!p.air&&!p.down&&!p.roll)return isTouch?'点「处决」':'E 处决'
 if(g.phase==='dazed'&&!g.executed64)return '靠近首领 · 可处决'
 if(p.block64)return '格挡中'
 if(g.counterUntil64>now&&!p.roll)return isTouch?'剑击反击':'J 翻滚反击'
 if(p.action?.move)return cutNames64[p.action.move]
 return ''
}
