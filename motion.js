import baked from './combat-art/poses.json'
import * as T from 'three'
// Authored poses: hips (height, forward), spine pitch/yaw/bank,
// sword hand and supporting hand in character space, blade azimuth/elevation.
// The third key is always the damage event. Playback is scaled on each side.
const rest=[.55,0,0,0,0, .46,.72,.26,-.46,.72,.26, .98,.52]
function clip(name,anticipate,hit,follow){
 const times=[0,.29,.5,.69,1],samples=[rest,anticipate,hit,follow,rest]
 const tracks=[]
 for(let i=0;i<13;i++)tracks.push(new T.NumberKeyframeTrack('.pose['+i+']',times,samples.map(p=>p[i]),T.InterpolateSmooth))
 const animation=new T.AnimationClip(name,1,tracks)
 return animation.tracks.map(t=>t.createInterpolant())
}
// Blender's contact is frame 18. Time-warp each side independently, including
// early release and the transition from a held guard into the downswing.
function sampleRig(m,hurt,pose){
 const frames=hurt?baked.hurt:m.heavy?baked.heavy:[baked.cut,baked.reverse,baked.breaker][m.combo||0]
 const start=m?.heavy?13*m.charge:0
 const frame=hurt?6+36*(1-hurt/.34):m.charging?start:m.age<m.hit?
  start+(18-start)*m.age/m.hit:18+24*(m.age-m.hit)/(m.duration-m.hit)
 const t=Math.max(0,Math.min(42,frame)),i=Math.floor(t),a=frames[i],b=frames[Math.min(42,i+1)]
 for(let j=0;j<20;j++)pose[j]=(a[j]+(b[j]-a[j])*(t-i))*.001
 pose.weight=Math.min(1,t/3,(42-t)/6)
 pose.plant=pose.weight
}
const nova=clip('ice',
 [.58,-.08,-.36,-.47,.14,.55,1.48,.03,-.17,1.26,.36,1.32,1.39],
 [.31,.16,.65,.21,-.18,.49,.35,.67,-.69,.56,.08,.35,-.23],
 [.35,.12,.48,.42,-.21,.65,.44,.47,-.82,.9,.06,.86,.03])
const bolt=clip('invoke',
 [.43,-.12,-.22,-.84,.22,.7,1.24,-.28,-.07,.87,.49,2.29,.96],
 [.53,.18,.3,.54,-.1,.28,1.11,.79,-.64,.86,-.19,.04,.14],
 [.54,.14,.21,.68,-.18,.02,1.19,.73,-.69,.95,-.17,-.33,.34])
const gestures={
 f:clip('ignite',
 [.39,-.13,.12,-.48,.16,.57,.49,.13,-.35,.51,.33,1.88,-.45],
 [.59,.12,-.28,.46,-.14,.6,1.54,.19,-.54,1.39,.31,.56,1.34],
 [.54,.06,-.16,.67,-.12,.41,1.35,.44,-.64,1.12,.26,.24,.91]),
 u:clip('scythe',
 [.4,-.05,.22,-1.15,.25,.63,.78,-.47,-.28,.97,.58,2.63,.14],
 [.46,.15,.24,.18,-.1,.46,1,.81,-.71,.86,-.26,.12,.02],
 [.41,.12,.31,1.23,-.28,-.52,1.03,.42,-.51,.68,-.37,-2.22,.24]),
 i:clip('call down',
 [.57,-.14,-.45,-.34,.08,.41,1.51,-.27,-.34,1.34,.21,.47,1.89],
 [.32,.18,.7,.27,-.22,.36,.47,.85,-.46,.55,.72,.1,-.45],
 [.36,.18,.54,.46,-.18,.22,.34,.75,-.47,.47,.69,-.19,-.53]),
 o:clip('compress',
 [.53,-.12,-.29,0,0,.81,1.21,-.19,-.81,1.21,-.19,1.54,.48],
 [.39,.16,.38,0,0,.16,.99,.72,-.16,.99,.72,.02,.28],
 [.46,.04,.16,0,0,.13,.84,.43,-.13,.84,.43,.26,.71])
}
export function motionLayer(){
 let current,from=rest,elapsed=1,vel=0,lastSpeed=0
 const pose=rest.slice();pose.lag=0;let hurt=0
 return (action,dt,speed,turn,flash)=>{
  if(flash>=.129)hurt=.34
  else hurt=Math.max(0,hurt-dt)
  if(action)hurt=0
  if(action!==current){current=action;from=pose.slice();elapsed=0}
  elapsed+=dt
  const m=action,rig=m?.k==='j'||hurt>0,tracks=rig?null:m?.k==='r'?nova:m&&m.k!==' '?(gestures[m.k]||bolt):null
  const t=tracks?Math.min(1,m.age<m.hit?.5*m.age/m.hit:.5+.5*(m.age-m.hit)/(m.duration-m.hit)):0
  const blend=Math.min(1,elapsed/(tracks?.065:.115))
  for(let i=0;i<13;i++){
   const value=tracks?tracks[i].evaluate(t)[0]:rest[i]
   pose[i]=from[i]+(value-from[i])*blend*blend*(3-2*blend)
  }
  // Damped follow-through from changes of speed and heading.
  const target=Math.max(-1,Math.min(1,(speed-lastSpeed)*.26+turn*.61))
  lastSpeed=speed
  let left=dt
  while(left>0){
   let h=Math.min(left,.012)
   vel+=((target-pose.lag)*141-vel*14)*h;pose.lag+=vel*h;left-=h
  }
  pose.weight=tracks?Math.min(1,8*t,5*(1-t)):Math.max(0,1-blend)
  pose.plant=0;pose[19]=0
  if(rig)sampleRig(m,hurt,pose)
  return pose
 }
}
