// One player, one boss and up to three pack members. Evaluate on the receiver
// itself so there are no floating decals or extra transparent draw calls.
const slots=5
export function createContacts64(T,uniforms){
 const contacts=Array.from({length:slots},()=>new T.Vector4())
 uniforms.snowContacts={value:contacts}
 uniforms.snowContactCount={value:0}
 uniforms.snowSun={value:0}
 let count=0
 function put(actor,radius,air){
  const spread=radius*(1+Math.min(.7,air*.23))
  contacts[count++].set(actor.x,actor.z,1/(spread*spread),.49/(1+air*1.55))
 }
 function foe(actor,boss,p){
  if(count>=slots||actor.hp<=0||actor.model?.root.visible===false)return
  if(Math.hypot(actor.x-p.x,actor.z-p.z)>38)return
  put(actor,boss?2.28:1.23,Math.max(0,actor.air||0,actor.lift||0))
 }
 return function update(p,battle,animals,wild,watchers,riding,sun){
  count=0
  if(!riding&&!p.carve?.roof){
   const jump=p.motion?p.motion.y-p.motion.shadowY:0
   put(p,p.carve?1.04:.89,Math.max(0,jump||0,p.carve?.air||0,p.air||0))
  }
  if(battle){
   foe(battle.b,true,p)
   for(const a of animals)foe(a,false,p)
  }else{
   for(const a of watchers)foe(a,true,p)
   for(const a of wild)foe(a,false,p)
  }
  uniforms.snowContactCount.value=count
  uniforms.snowSun.value=Math.min(1,Math.max(0,(sun-.45)/1.55))
 }
}

export const contactUniforms64=`
 uniform vec4 snowContacts[${slots}];
 uniform int snowContactCount;
 uniform float snowSun;
`

// Use max instead of multiplying together when several opponents surround
// the player. The narrow core and broad falloff both follow the snow surface.
export const contactLight64=`
 float occlusion64=0.;
 for(int i=0;i<snowContactCount;i++){
  vec4 actor64=snowContacts[i];
  vec2 offset64=snowLocation.xz-actor64.xy;
  float weight64=max(0.,1.-dot(offset64,offset64)*actor64.z);
  weight64*=weight64;
  occlusion64=max(occlusion64,actor64.w*weight64*(.52+.48*weight64*weight64));
 }
 outgoingLight*=1.-occlusion64*vec3(1.,.92,.79);
`

// Jitter a sparse set of crystals in world space. Fade before the cells get
// too small to resolve. Touch uses only a single hash and a larger grain.
export function sparkle64(touch){
 return `
 float snowPixel=max(fwidth(snowLocation.x),fwidth(snowLocation.z));
 float crystalMask=snowSun*loose64*(1.-smoothstep(.038,.115,snowPixel));
 if(crystalMask>.01){
  vec2 grid64=snowLocation.xz*${touch?'4.2':'5.8'};
  vec3 seed64=fract(vec3(floor(grid64).xyx)*vec3(.1031,.1030,.0973));
  seed64+=dot(seed64,seed64.yzx+33.33);
  vec3 random64=fract((seed64.xxy+seed64.yzz)*seed64.zyx);
  vec2 spot64=fract(grid64)-(.23+.54*random64.xy);
  float facet64=1.-abs(fract(random64.z*43.+dot(normalize(vViewPosition),vec3(1.3,1.8,2.4)))-.5)*2.;
  float snowGlint=smoothstep(.82,1.,random64.z)*smoothstep(.77,1.,facet64)*(1.-smoothstep(.001,.042,dot(spot64,spot64)));
  outgoingLight+=vec3(.62,.76,.90)*snowGlint*crystalMask;
 }
 `
}
