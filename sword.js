// Seconds to impact, seconds to recover (total), damage, reach, minimum facing cosine, impulse tier.
const profiles={
 slash:[.116,.31,6,2.72,.08,0],
 backhand:[.139,.34,8,2.72,.08,0],
 spin:[.235,.52,14,2.72,-.28,1],
 thrust:[.177,.38,13,3.52,.68,1],
 leap:[.295,.56,19,2.92,.15,1],
 whirl:[.32,.68,26,3.33,-1,2],
 forward:[.143,.34,8,3.25,.56,0],
 side:[.16,.36,8,2.86,-.15,0],
 retreat:[.12,.37,9,3,-.1,0],
 dash:[.195,.45,15,3.14,.16,1],
 air:[.17,.41,14,2.94,-1,1],
 plunge:[.18,.53,23,3.05,-.35,2],
 counter:[.138,.39,16,3.07,-.36,1],
 heavy:[.155,.64,10,2.72,.06,1],
 execute:[.315,.78,54,3.98,.18,2]
}
const chain=['slash','backhand','spin','thrust','leap','whirl']
export function swordAction(combo=0,heavy=false,move=heavy?'heavy':chain[combo]){
 const [hit,duration]=profiles[move]
 return {k:'j',combo:heavy?2:combo,move,heavy,charging:heavy,charge:0,age:0,cast:false,hit,duration}
}
export function selectSword64(combo,keys,air=false,counter=false,heavy=false){
 if(heavy)return air?swordAction(0,false,'plunge'):swordAction(2,true)
 if(air)return swordAction(0,false,'air')
 if(counter)return {...swordAction(0,false,'counter'),advance:1.35}
 if(combo)return swordAction(combo)
 const side=+keys.has('d')-keys.has('a')
 const forward=+keys.has('w')-keys.has('s')
 if(keys.has('shift')&&(side||forward))return {...swordAction(0,false,'dash'),advance:2.25}
 if(side)return {...swordAction(0,false,'side'),side,advance:1.12}
 if(forward<0)return {...swordAction(0,false,'retreat'),advance:-1.1}
 if(forward>0)return {...swordAction(0,false,'forward'),advance:1.15}
 return swordAction(0)
}
export function advanceSword(m,dt,holding){
 if(m.charging){
  if(holding){m.charge=Math.min(1,m.charge+dt/.86);return 'hold'}
  m.charging=false
  m.age=0
  return 'release'
 }
 m.age+=dt
 if(!m.cast&&m.age>=m.hit){
  m.age=m.hit
  m.cast=true
  return 'contact'
 }
 return m.age>=m.duration?'end':'swing'
}
export function swordContact(m,range,offset,large,guarded){
 const force=m.heavy?m.charge:0
 const [,,base,reach,arc,level]=profiles[m.move]
 if(range>reach+(large?.93:0)+force*.57||Math.cos(offset)<arc)return null
 const breaks=m.heavy&&force>=.85||m.move==='execute'
 const blocked=guarded&&!breaks
 const tier=blocked?0:breaks?2:level
 return {damage:(base+force*33)*(blocked?.19:1),tier,breaks,blocked,
  stop:blocked?.025:tier===2?.11:tier?.087:m.combo===1?.049:.035,
  impulse:(large?.12:1)*(blocked?.5:tier===2?15:tier?9:2.1)}
}
export function incomingAngle64(player,attacker,origin){
 const delta=a=>Math.hypot(a.x-player.x,a.z-player.z)
 const from=delta(attacker)<.12&&origin?origin:attacker
 return delta(from)<.12?(attacker.face||0)+Math.PI:Math.atan2(from.x-player.x,from.z-player.z)
}
export function defense64({roll,inv,block,age,angle}){
 if(roll>.22)return 'perfect'
 if(inv||roll)return 'immune'
 if(!block||Math.cos(angle)<-.12)return 'hurt'
 return age>=0&&age<=.18?'parry':'block'
}
export function canExecute64(g,distance){
 return g.phase==='dazed'&&g.timer>0&&g.b.hp>0&&!g.b.air&&!g.executed64&&distance<=4.6
}
