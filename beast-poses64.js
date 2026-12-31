// Local offsets from the existing gait. Angles in radians, lengths in model space.
// Each pair is the loaded stance and the contact pose. Positive fore/rear means reach forward.
const claw=[
 {turn:.58,bank:-.27,lift:.12,pitch:-.19,lead:1.03,splay:.94,jaw:.44,tail:-.71},
 {turn:-.46,bank:.2,reach:.29,lead:1.79,splay:-.49,look:-.36,rear:-.51,tail:1.07}
]
const bite=[
 {lift:-.12,reach:-.23,pitch:.19,nod:-.49,jaw:.94,fore:.41,tailUp:.5},
 {reach:.45,pitch:.09,nod:.27,look:.16,fore:1.12,rear:-.91,tailUp:-.41}
]
const tail=[
 {turn:-.77,bank:.17,look:.67,tail:1.01,tailUp:.31,lead:.6},
 {turn:Math.PI,bank:-.14,look:-.6,tail:-.22,tailUp:-.34,fore:-.43,rear:.61}
]
const charge=[
 {lift:-.13,reach:-.14,pitch:.18,nod:.26,fore:.48,rear:.56,tailUp:.49},
 {reach:.29,pitch:.15,nod:-.17,fore:.65,rear:-.61,step:.63,jaw:.53,tailUp:-.59}
]
const slam=[
 {pitch:-.61,lift:.23,reach:-.24,fore:1.33,nod:-.21,jaw:.47,trunk:-1.26},
 {pitch:.22,reach:.21,lift:-.06,fore:.15,rear:-.78,nod:.25,tailUp:.56,trunk:-.84}
]
const frenzy=[
 {turn:-.42,bank:.23,reach:-.21,lead:.72,look:.56,jaw:.75,tail:.87},
 {turn:.25,bank:-.31,reach:.3,lift:.15,fore:.86,lead:.75,splay:.59,look:-.49,jaw:.27,rear:-.8,tail:-1.04}
]
const wolf={
 claw,bite,tail,charge,frenzy,
 sidestep:[
  {shift:-.26,bank:.28,lift:-.09,look:.38,tail:.92,fore:.27},
  {shift:.27,bank:-.38,lift:.19,turn:-.43,lead:1.25,splay:.85,rear:.65,tail:-1.23}
 ],
 leap:[
  {lift:-.16,pitch:-.12,nod:.32,fore:.52,rear:.71,tailUp:.65,jaw:.26},
  {pitch:.24,reach:.34,fore:1.56,rear:-1.24,nod:-.41,jaw:.75,tailUp:-.29}
 ],
 howl:[
  {pitch:.17,nod:.44,lift:-.09,reach:-.14,tailUp:-.53,fore:.37},
  {pitch:-.42,nod:-.89,jaw:.92,lift:.19,fore:.66,rear:.24,tailUp:.73}
 ]
}
const mammoth={
 slam,
 charge:[{...charge[0],trunk:-1.21},{...charge[1],trunk:-1.45,curl:.72,nod:.13,step:.43}],
 tusk:[
  {pitch:.14,nod:.34,turn:-.19,trunk:-1.13,curl:-.31,lift:-.07},
  {pitch:-.25,nod:-.46,reach:.35,lift:.13,trunk:-.63,curl:.59,fore:.6}
 ],
 trunk:[
  {turn:.37,look:.52,trunk:-.85,swing:1.23,curl:-.64,lead:.48},
  {turn:-.28,look:-.32,nod:-.12,trunk:-1.59,swing:-.91,curl:.38,reach:.22,bank:.15}
 ],
 stomp:[
  {bank:-.25,lead:1.09,nod:-.21,trunk:-.91,lift:.16,pitch:-.18},
  {bank:.13,lead:-.18,nod:.22,trunk:-1.8,swing:.52,reach:.08}
 ],
 bash:[
  {shift:-.23,bank:.16,turn:.53,look:-.48,trunk:-.6,swing:-.53},
  {shift:.33,bank:-.31,turn:.96,look:-.32,lead:.67,splay:.41,trunk:-.82,swing:1.11}
 ],
 quake:[
  {lift:-.12,nod:.2,trunk:-1.24,curl:-.84,fore:.47,rear:.29},
  {pitch:-.12,lift:.11,nod:-.44,trunk:-1.95,curl:-.37,fore:.23,rear:-.33}
 ],
 rock:[
  {pitch:.14,nod:.21,trunk:-.38,curl:-1.74,turn:-.36,lead:.35},
  {reach:.26,nod:-.24,trunk:-1.96,curl:.9,turn:.24,fore:.51,rear:-.48}
 ]
}
const snow={
 claw:[{...claw[0],lead:1.42},{...claw[1],pitch:.19,lead:1.43}],
 slam:[{...slam[0],fore:1.89,tailUp:-.66},{...slam[1],fore:.57,jaw:.73}],
 frenzy:[{...frenzy[0],pitch:-.28},{...frenzy[1],nod:.26,step:.49}],
 horn:[
  {pitch:.19,nod:.73,lift:-.11,reach:-.2,fore:.44,tailUp:.6},
  {pitch:-.29,nod:-.67,lift:.19,reach:.29,fore:.93,rear:-.39,jaw:.33}
 ],
 head:[
  {turn:-.43,look:-.86,bank:.19,nod:.24,tail:.85,lead:.45},
  {turn:.36,look:.77,nod:.11,bank:-.24,tail:-.94,reach:.24,step:.51}
 ],
 spin:[
  {turn:-.87,look:.42,bank:.21,tail:1.14,fore:.32},
  {turn:Math.PI,fore:1.21,splay:1.33,rear:-.86,lift:.15,tail:-.92,nod:-.34,jaw:.52}
 ],
 rush:[
  {shift:-.24,bank:.32,turn:-.27,look:.36,nod:.35,rear:.45},
  {shift:.13,bank:-.24,turn:.21,nod:.43,reach:.31,step:.91,rear:-.46,tail:-1.19}
 ],
 fissure:[
  {pitch:-.49,fore:1.59,rear:.19,lift:.19,nod:.21,tailUp:-.81},
  {pitch:.28,nod:.69,reach:.27,fore:.86,rear:-.52,tailUp:.77}
 ]
}
const dragon={
 claw:[{...claw[0],wing:.67,fold:.4},{...claw[1],wing:-.39,fold:.72}],
 bite:[{...bite[0],wing:.64},{...bite[1],pitch:.37,nod:.33,fold:1.08}],
 tail:[{...tail[0],fold:1.05},{...tail[1],fold:.93,wing:.45}],
 wing:[
  {turn:.37,fold:1.29,wing:.68,look:-.39,tail:-.76,fore:.63},
  {turn:-.31,fold:-.63,wing:-.48,look:.49,bank:.24,tail:1.16,rear:-.39}
 ],
 frost:[
  {pitch:-.21,nod:-.47,lift:.12,jaw:.28,wing:.53,fold:.6,glow:.55},
  {pitch:.18,nod:.31,reach:.22,jaw:.76,wing:-.19,fold:.24,tailUp:.37,glow:1}
 ],
 takeoff:[
  {lift:-.33,nod:.36,wing:.79,fore:.7,rear:.54,fold:.52},
  {pitch:-.29,nod:-.12,wing:-.79,fore:-.37,rear:-1.01,tailUp:-.44}
 ],
 breath:[
  {pitch:-.09,nod:-.21,wing:.43,fold:.42,jaw:.21,glow:.57},
  {reach:.16,nod:.14,wing:-.31,tailUp:.37,fore:.77,rear:-.38,glow:1}
 ],
 dive:[
  {pitch:-.21,nod:.29,wing:.74,fold:.29,fore:.39},
  {reach:.33,pitch:.16,nod:-.22,fold:.48,fore:1.47,rear:-1.16,tailUp:.23}
 ],
 ice:[
  {turn:-.35,nod:-.39,look:.31,wing:.52,jaw:.51,glow:.66},
  {turn:.17,look:-.25,nod:.42,jaw:.34,wing:.24,fold:.91,reach:.27,glow:1}
 ],
 grab:[
  {lift:.17,fold:.46,fore:-.69,rear:-.64,pitch:-.26},
  {lift:-.27,fore:1.17,rear:.84,splay:.57,wing:.64,nod:.49,jaw:.66}
 ],
 storm:[
  {turn:-.63,wing:.81,fold:1.18,tail:.57,fore:.88},
  {turn:.55,wing:-.56,fold:-.42,bank:-.35,nod:-.66,tail:-1.24,jaw:.84,glow:1}
 ]
}
const moves=[wolf,mammoth,snow,dragon]
function ease(x){
 x=Math.max(0,Math.min(1,x))
 return x*x*(3-2*x)
}

// Restore rest transforms before the normal gait, even when the rig switches actors.
export function bossRig64(zone,{body,head,legs,paws=[],jaw,tail,tip,trunk,wings=[],throat}){
 // The parent update already positions the body every frame, including flight altitude.
 const joints=[head,jaw,tail,tip,trunk,...legs,...paws,...wings].filter(Boolean)
 const rest=joints.map(o=>[o.position.clone(),o.quaternion.clone()])
 return {
  reset(){
   joints.forEach((o,i)=>{
    o.position.copy(rest[i][0])
    o.quaternion.copy(rest[i][1])
   })
  },
  apply(a){
   const move=a.move64,keys=moves[zone][move]
   if(!Array.isArray(keys)||!a.hp||a.stun)return
   const p=a.progress64,hit=a.hit64,side=a.side64<0?-1:1
   if(!(p>0&&p<1&&hit>0&&hit<1))return
   const u=p/hit,v=(p-hit)/(1-hit)
   // Anticipate, hold briefly, drive through contact, then settle with delayed extremities.
   const burst=ease((u-.72)/.28),load=ease(u/.68)*(1-burst)
   const force=burst*(1-ease(v)),follow=Math.sin(Math.PI*ease(v))
   const k=name=>(keys[0][name]||0)*load+(keys[1][name]||0)*force
   const spinning=move==='tail'||move==='spin'
   const turn=spinning?k('turn')+2*Math.PI*ease(v):k('turn')
   const pitch=k('pitch')+.1*follow,bank=k('bank')*side
   body.rotation.x+=pitch
   body.rotation.y+=turn*side
   body.rotation.z+=bank
   // Rotate around the sternum instead of swinging the chest around the ground origin.
   body.position.x+=k('shift')*side+.7*Math.sin(bank)
   body.position.y+=k('lift')+.7*(1-Math.cos(pitch))-.057*follow
   body.position.z+=k('reach')-.7*Math.sin(pitch)+.08*follow
   head.rotation.x+=k('nod')+.16*follow
   head.rotation.y+=side*k('look')
   head.rotation.z-=bank*.67
   if(jaw)jaw.rotation.x+=k('jaw')
   if(throat)throat.material.opacity=Math.max(throat.material.opacity,k('glow'))
   if(tail){
    tail.rotation.x+=k('tailUp')-.21*follow
    tail.rotation.y=tail.rotation.y*(1-force)+side*(k('tail')+.39*follow)
    tip.rotation.y=side*(.44*k('tail')-.52*follow)
    tip.rotation.x=.56*k('tailUp')
   }
   if(trunk){
    trunk.rotation.x+=k('trunk')-.31*follow
    trunk.rotation.z+=side*k('swing')
    tip.rotation.x=k('curl')+.57*follow
    tip.rotation.z=side*(.5*k('swing')-.31*follow)
   }
   legs.forEach((leg,i)=>{
    const front=i%2===1,s=i<2?-1:1,lead=front&&s===side
    const step=k('step')*s*side*(front?1:-1)
    const reach=(front?k('fore'):k('rear'))+step+(lead?k('lead'):0)
    leg.rotation.x-=reach
    if(lead||move==='spin'||move==='grab')leg.rotation.z+=s*k('splay')
    if(paws[i])paws[i].rotation.x=.39*reach-.42*follow
   })
   wings.forEach((wing,i)=>{
    const s=i?1:-1
    wing.rotation.y+=s*k('fold')
    wing.rotation.z+=s*(k('wing')-.37*follow)
    wing.rotation.x+=s*bank-.21*follow
   })
  }
 }
}
