// Targets in ranger's local space (+Z forward). Spine height, reach, pitch,
// twist, bank, sword paw XYZ, free paw XYZ, blade heading and elevation.
// The last parameters describe a stance: lead, spread, weight shift, raised soles.
function key(h,z,p,y,b,rx,ry,rz,lx,ly,lz,az,el,lead=0,width=.2,x=0,left=0,right=0){
 return [h,z,p,y,b,rx,ry,rz,lx,ly,lz,az,el,-width,.104+left,-lead||0,width,.104+right,lead,x]
}
const rest=key(.55,0,0,0,0,.46,.72,.26,-.46,.72,.26,.98,.52)
const high=key(.53,-.09,-.26,.56,.11,.62,1.48,-.19,-.23,.98,.46,1.84,1.25,-.16,.26,.05,0,.1)
const cross=key(.4,-.09,.23,-.93,.19,-.21,.85,.66,-.55,.89,-.21,-1.94,.17,.14,.29,-.09)
const draw=key(.38,-.12,.17,.92,-.14,.4,.69,-.53,-.22,.98,.53,2.48,-.17,-.23,.28,.08)
const low=key(.31,.17,.59,-.76,.23,-.24,.42,.59,-.57,.82,-.26,-1.59,-.21,.29,.31,-.07)
const open=key(.49,.06,-.08,.55,-.31,.81,1.08,-.18,-.57,.84,.39,1.85,.49,-.19,.28,.09)
const plunge=key(.29,.18,.63,-.35,-.12,.22,.45,.82,-.47,.71,.14,.06,-.59,.31,.27)
const crouch=key(.32,-.08,.45,.49,.18,.65,.46,-.23,-.43,.78,.55,2.29,-.14,-.21,.34)
const guard=key(.4,-.05,.19,-.34,.06,.28,.86,.61,-.02,.81,.51,-1.23,.69,.2,.31,-.03)
const deflect=key(.5,.12,-.11,-.68,-.17,.01,1.15,.8,-.69,.68,-.04,-.83,.97,.3,.28,-.06,0,.07)
// Wind-up, impact, and overshoot. Turns are applied to the entire rig,
// including the toe targets. Complete turns leave the next clip facing +Z.
const clips={
 slash:[high,key(.42,.13,.31,-.42,.13,.25,.99,.84,-.62,.83,-.11,-.13,.06,.24,.28),low],
 backhand:[cross,key(.46,.09,.16,-.13,-.21,.33,.88,.73,-.63,.91,.14,.16,-.02,-.22,.3,.05),open],
 spin:[draw,key(.39,.04,.26,-.5,-.19,.51,.87,.68,-.73,.89,-.19,.02,.09,.12,.31,0,.14),low,-1],
 thrust:[draw,key(.4,.21,.37,-.67,.09,.13,.95,1.04,-.68,.86,-.29,0,0,.34,.25,0,.09),guard],
 leap:[high,key(.34,.14,.59,-.27,.12,.21,.78,.89,-.52,.93,-.34,.03,-.31,.3,.25,0,.19),plunge],
 whirl:[crouch,key(.5,0,-.1,-.23,.28,.61,1.19,.51,-.81,.93,-.18,-.08,.12,.09,.33,0,.07,.14),open,2],
 forward:[guard,key(.33,.23,.52,-.74,.19,.15,.83,1.12,-.67,.66,-.2,.02,.04,.39,.24,0,.14),plunge],
 side:[cross,key(.4,.08,.21,-.2,-.36,.55,.97,.65,-.69,.79,.04,.27,.03,.1,.43,.17,.11),open],
 retreat:[low,key(.48,-.17,-.31,-.48,.2,.26,1.13,.56,-.67,.67,-.31,-.24,.52,-.31,.28,0,.15),high],
 dash:[cross,key(.31,.22,.58,-.48,-.26,.48,.77,.87,-.56,.57,-.32,.39,.02,.36,.29,.05,.13),draw],
 air:[open,key(.47,.05,.43,-.44,.52,.48,.9,.75,-.81,1.08,-.23,.17,-.33,.21,.32,.04,.28,.13),cross,-1],
 plunge:[high,plunge,key(.24,.16,.81,-.41,.13,.04,.31,.69,-.55,.33,.47,0,-.84,.32,.29)],
 counter:[crouch,key(.52,.11,-.21,-.44,-.13,.32,1.24,.63,-.62,.54,-.13,-.14,.76,.29,.28),high],
 heavy:[high,key(.32,.16,.54,-.49,.04,.16,.71,.89,-.04,.73,.67,-.09,-.24,.34,.32),low],
 execute:[draw,key(.33,.2,.47,-.85,.11,.02,.82,1.07,-.19,.87,.71,0,-.06,.36,.29),cross],
 r:[key(.53,-.03,-.22,-.29,.07,.43,1.37,.57,-.1,1.21,.56,.16,-1.02,-.14,.26),
    key(.29,.13,.56,-.24,.08,.14,.59,.78,-.06,.7,.66,.05,-1.48,.23,.34),plunge],
 f:[draw,key(.54,.09,-.19,-.32,-.25,.52,1.31,.51,-.67,.59,-.27,.12,.83,.25,.27,0,.08),high,1],
 t:[guard,key(.61,-.06,-.33,.07,.17,.52,1.56,.06,-.75,.71,.14,.49,1.51,.12,.29),
    key(.48,0,-.17,.26,.09,.62,1.35,.21,-.61,.84,.31,.88,1.22,.18,.31)],
 u:[cross,key(.43,.06,.08,-.44,.37,.69,1.03,.51,-.81,1.25,-.31,.23,.05,-.1,.37,0,.21),draw,-1],
 i:[key(.53,-.11,-.39,.09,.02,.61,1.44,.13,-.61,1.45,.14,1.33,1.24,.15,.22),
    key(.51,.02,-.17,-.27,-.13,.79,1.18,.17,-.51,1.42,.31,1.54,.65,.18,.24,0,.17,.07),plunge],
 o:[open,key(.41,.12,.31,.47,-.12,.63,.79,-.32,-.09,1.03,.92,2.39,.06,-.27,.31),
    key(.37,.03,.14,.39,.11,.61,.65,-.28,-.19,.95,.51,2.19,.18,-.23,.3)]
}
const sat=x=>Math.max(0,Math.min(1,x))
const ease=x=>sat(x)**2*(3-2*sat(x))
const mix=(a,b,t)=>a.map((v,j)=>t===1?b[j]:v+(b[j]-v)*t)
function pose(values,weight){
 return Object.assign(values,{weight,plant:weight,spin:0,lift:0,fist:0,lag:0,gaze:0})
}
export function heroPose64(p){
 if(p.fallen||p.roll||p.down)return null
 const m=p.action
 if(!m){
  if(p.hurt64>0){
   const w=ease(p.hurt64),side=Math.sin(p.hurtDir64||0),front=Math.cos(p.hurtDir64||0)
   const recoil=key(.34,-.15*front,-.49*front,.42*side,.51*side,.77,.67,-.18,-.75,.94,-.06,1.96,.2,-.2*front,.32,-.14*side)
   return pose(mix(rest,recoil,w),w)
  }
  if(p.block64||p.parry64>0){
   const parry=ease(p.parry64||0),w=p.block64?1:parry
   return pose(mix(rest,mix(guard,deflect,parry),w),w)
  }
  return null
 }
 const name=m.k==='j'?m.move:m.k
 if(!Object.hasOwn(clips,name))return null
 const [wind,hit,follow,turns=0]=clips[name]
 const before=sat(m.age/Math.max(.001,m.hit)),after=sat((m.age-m.hit)/Math.max(.001,m.duration-m.hit))
 const charge=name==='heavy'?sat(m.charge||0):0
 const prep=m.charging?charge:charge+(1-charge)*ease(before/.52)
 const swing=ease((before-.46)/.54),carry=ease(after/.36),recover=ease((after-.35)/.65)
 const weight=prep*(1-recover)
 const values=mix(mix(mix(mix(rest,wind,prep),hit,swing),follow,carry),rest,recover)
 const out=pose(values,weight)
 if(name==='side'&&m.side<0&&weight){
  out[19]*=-1;out[4]*=-1;out[11]-=2*hit[11]*swing*(1-carry)
  const y=out[14];out[14]=out[17];out[17]=y
 }
 out.spin=turns*2*Math.PI*(turns===2?ease(before)+ease(after/.7):ease((before-.13)/.87))
 out.lag=.6*(wind[3]-hit[3])*swing*(1-carry)+.48*(hit[3]-follow[3])*carry*(1-recover)
 if(name==='leap')out.lift=.54*ease(before/.51)*(1-ease((before-.51)/.49))
 if(name==='i')out.lift=.66*prep*(1-carry)
 if(name==='o')out.fist=swing*(1-recover)
 if(name==='t'||name==='i')out.gaze=-.47*prep*(1-carry)
 return out
}
