import actions from './motion-art/poses.json' with {type:'json'}

const {sin,cos,min,max,PI,round}=Math
const sat=n=>max(0,min(1,n))
const smooth=n=>sat(n)**2*(3-2*sat(n))
const loops={idle:.28,hang:.67,shimmy:1.45,slide:1.2,fall:.89}
const tau=2*PI

// The gait follows distance; other poses are synchronised with controller time.
// Preserve the previous sample when changing clips, including direction changes.
export function createLocomotion(){
 const pose=new Float32Array(20),from=new Float32Array(20)
 let clip='',elapsed=0
 return (m,dt,phase,relativeYaw,run)=>{
  if(!m){clip='';return null}
  let key=m.state
  if(key==='walk')key='walk'+((round(4*relativeYaw/PI)+8)%8)
  if(key==='turn')key=m.turn<0?'left':'right'
  if(!Object.hasOwn(actions,key))key='idle'
  const gait=key.startsWith('walk')||key==='run'||key==='sprint'
  const progress=sat(m.age/(m.duration>0?m.duration:.42))
  const time=gait?phase/tau%1:loops[key]?m.age*loops[key]%1:progress
  if(key!==clip){
   from.set(pose)
   elapsed=clip?0:1
   clip=key
  }
  const frames=actions[key],f=time*42,i=Math.floor(f)
  const a=frames[i],b=frames[min(42,i+1)]
  elapsed+=dt
  const transition=gait ? .12 : key==='land'||key==='jump' ? .064 : .095
  const blend=smooth(elapsed/transition)
  for(let j=0;j<20;j++){
   const v=(a[j]+(b[j]-a[j])*(f-i))*.001
   pose[j]=from[j]+(v-from[j])*blend
  }
  if(gait){
   pose[2]+=max(-.24,min(.27,m.slope||0))*.76
   pose[4]-=max(-.19,min(.19,(m.turn||0)*.034))*run
   if(!key.startsWith('walk')){
    // Keep soles aligned with travel while the shoulders catch a fast turn.
    for(const j of [13,16]){
     const step=pose[j+2]
     pose[j]+=sin(relativeYaw)*step
     pose[j+2]=cos(relativeYaw)*step
    }
   }
  }
  const hanging=key==='hang'||key==='shimmy'
  const reaching=hanging||key==='climb'||key==='vault'
  if(reaching&&Number.isFinite(m.handY)&&Number.isFinite(m.handZ)){
   const support=hanging?1:key==='climb'?1-smooth((progress-.39)/.31):
     smooth(progress/.23)*(1-smooth((progress-.35)/.22))
   for(const j of [5,8]){
    // Paw targets are local to a 0.95 scale root. Release the leading paw first.
    const drag=key==='shimmy'?max(0,sin(time*tau)*(j===5?1:-1)*(m.side||1))*.067:0
    pose[j+1]+=(max(.18,min(1.64,m.handY/.95))-drag-pose[j+1])*support
    pose[j+2]+=(max(-.11,min(.55,m.handZ/.95))+drag-pose[j+2])*support
   }
  }
  pose.progress=progress
  pose.reaching=reaching
  pose.stow=reaching||key==='roll'||key==='slam'||key==='recover'
  return pose
 }
}
