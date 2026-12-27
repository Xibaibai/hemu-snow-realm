// Timings are simulation seconds. Charge and release are separate animation phases.
export function swordAction(combo=0,heavy=false){
 return {k:'j',combo:heavy?2:combo,heavy,charging:heavy,charge:0,age:0,cast:false,
  hit:heavy?.155:[.116,.139,.235][combo],duration:heavy?.64:[.31,.34,.52][combo]}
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
 const force=m.heavy?m.charge:0,fin=m.combo===2
 const reach=(large?3.65:2.72)+force*.57
 if(range>reach||Math.cos(offset)<(m.heavy?.06:fin?-.28:.08))return null
 const breaks=m.heavy&&force>=.85
 const blocked=guarded&&!breaks
 const power=m.heavy?10+force*33:[6,8,14][m.combo]
 const tier=blocked?0:breaks?2:fin?1:0
 return {damage:power*(blocked?.19:1),tier,breaks,blocked,
  stop:blocked?.025:breaks?.11:fin?.087:m.combo===1?.049:.035,
  impulse:(large?.12:1)*(blocked?.5:breaks?15:fin?9:2.1)}
}
