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
const cuts=[
 clip('cut',
 [.45,-.09,-.12,-.86,.18,.68,1.17,-.08,-.32,.83,.48,2.2,.63],
 [.46,.18,.36,.46,-.22,.11,.91,.83,-.66,.77,-.17,-.26,.02],
 [.44,.19,.41,.97,-.16,-.41,.64,.56,-.63,.72,-.23,-1.73,-.26]),
 clip('return',
 [.4,-.04,.25,.84,-.24,-.32,.48,.46,-.65,.74,-.16,-1.92,-.54],
 [.53,.15,.12,-.32,.19,.34,1,.79,-.36,.84,.35,.22,.39],
 [.59,.08,-.13,-.98,.26,.74,1.38,.14,-.23,.98,.53,1.96,1.03]),
 clip('breaker',
 [.48,-.14,-.42,-.45,.09,.41,1.47,-.26,-.11,1.36,.07,1.09,2.18],
 [.36,.22,.71,.16,-.19,.18,.58,.91,-.65,.76,-.11,.03,-.29],
 [.34,.17,.78,.34,-.08,.01,.39,.84,-.57,.69,-.23,-.28,-.58])]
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
 const pose=rest.slice();pose.lag=0
 return (action,dt,speed,turn)=>{
  if(action!==current){current=action;from=pose.slice();elapsed=0}
  elapsed+=dt
  const m=action,tracks=m?.k==='j'?cuts[m.combo||0]:m?.k==='r'?nova:m&&m.k!==' '?(gestures[m.k]||bolt):null
  const t=tracks?Math.min(1,m.age<m.hit?.5*m.age/m.hit:.5+.5*(m.age-m.hit)/(m.duration-m.hit)):0
  const blend=Math.min(1,elapsed/(tracks?.065:.115))
  for(let i=0;i<pose.length;i++){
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
  return pose
 }
}
