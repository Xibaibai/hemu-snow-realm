import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {clamp,lake,move,randomSeed,shore} from './land.js'
import stagURL from './assets/stag.glb'

const {sin,cos,atan2,hypot,abs,PI}=Math
const clips=['watch','graze','walk','flee']
const clearings=[
  [-97,54,1.24,1.04],[-105,58,-1.8,.89],
  [-54,-41,1.02,.96],[-62,-43,-2,.83],
  [92,-68,2.08,.91],[96,-63,-1.4,1.02]
]

export async function loadWildlife(){
  const asset=await new GLTFLoader().loadAsync(stagURL)
  const skin=asset.scene.getObjectByProperty('isSkinnedMesh',true)
  if(!skin || clips.some(name=>!asset.animations.some(clip=>clip.name===name)))
    throw Error('Missing red deer rig or animation')
  return asset
}

// Each stag has its own skeleton and animation clock. Geometry and material
// are shared by the entire herd, including across distant clearings.
export function placeWildlife(scene,asset,height){
  const rng=randomSeed(8924)
  const up=new T.Vector3(0,1,0),normal=new T.Vector3(),slope=new T.Quaternion()
  const toe=new T.Vector3(),shift=new T.Vector3(),inverse=new T.Quaternion()
  const probe={x:0,z:0}
  function walkable(x,z){
    if(shore(x,z)<10 || lake(x,z)<19)return false
    probe.x=x;probe.z=z
    move(probe,0,0,.89)
    return hypot(probe.x-x,probe.z-z)<.005
  }
  function clearPoint(x,z){
    if(walkable(x,z))return {x,z}
    for(let i=1;i<70;i++){
      const px=x+Math.sqrt(i)*sin(2.4*i),pz=z+Math.sqrt(i)*cos(2.4*i)
      if(walkable(px,pz))return {x:px,z:pz}
    }
    throw Error('No dry clearing for red deer')
  }
  const herd=clearings.map(([x,z,yaw,size],i)=>{
    const root=clone(asset.scene)
    root.name='Altai stag '+(i+1)
    root.visible=false
    root.scale.setScalar(size)
    const mesh=root.getObjectByProperty('isSkinnedMesh',true)
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    scene.add(root)
    const mixer=new T.AnimationMixer(root)
    const actions=Object.fromEntries(asset.animations.map(clip=>{
      const a=mixer.clipAction(clip)
      a.play();a.paused=true
      a.time=rng()*clip.duration
      a.weight=0
      return [clip.name,a]
    }))
    const feet=['frontL','frontR','hindL','hindR'].map(key=>root.getObjectByName(key+'3'))
    const home=clearPoint(x,z)
    const mode=i%2?'graze':'watch'
    actions[mode].weight=1
    return {root,mesh,actions,feet,mixer,home,...home,yaw,heading:yaw,size,mode,
      time:1.6+rng()*3,alert:0,think:0,speed:0,phase:rng(),stride:0}
  })

  // Probe over several strides, looking to both sides when a trunk, bank,
  // steep slope or another deer is ahead. Keep the herd close to its meadow.
  function steer(d,wanted,flight){
    const y=height(d.x,d.z),range=flight?4.2:2.4
    let best=-Infinity
    for(const turn of [0,.52,-.52,1.06,-1.06,1.65,-1.65,2.4,-2.4,PI]){
      const a=wanted+turn
      let score=cos(turn),last=y
      for(let r=.6;r<range+.01;r+=.6){
        const x=d.x-sin(a)*r,z=d.z-cos(a)*r
        const floor=height(x,z)
        if(!walkable(x,z)||abs(floor-last)>.43||hypot(x-d.home.x,z-d.home.z)>29){
          score-=(range-r+1)*1.5
          break
        }
        for(const other of herd)if(other!==d&&hypot(other.x-x,other.z-z)<1.65)score-=.86
        last=floor
      }
      if(score>best){d.heading=a;best=score}
      if(best>.99)break
    }
  }

  function roam(d,dt,p){
    const dx=p.x-d.x,dz=p.z-d.z,range=hypot(dx,dz)
    const casting=['ice','fire','storm'].includes(p.action)
    const startled=range<(casting?19:p.action.startsWith('slash')?12:p.speed>4?8.4:5)
    const toHome=hypot(d.home.x-d.x,d.home.z-d.z)
    d.think-=dt;d.time-=dt
    if(startled){
      if(!d.alert)d.think=0
      d.alert=2.4
    }else d.alert=Math.max(0,d.alert-dt)
    if(d.alert>0){
      d.mode='flee'
      if(d.think<=0){
        steer(d,atan2(dx,dz),true)
        d.think=.23
      }
      d.time=0
    }else if(d.mode==='flee'||d.time<=0||toHome>8){
      if(toHome>8||d.mode==='flee'){
        d.mode='walk'
        if(d.think<=0){
          steer(d,atan2(d.x-d.home.x,d.z-d.home.z),false)
          d.think=.47
        }
        d.time=1.2
      }else if(d.mode==='walk'){
        d.mode=range<12?'watch':'graze'
        d.actions[d.mode].time=0
        d.time=d.mode==='graze'?4.4:2.7
      }else{
        d.mode='walk'
        steer(d,d.yaw+(rng()-.5)*2.6,false)
        d.time=1.9+2.4*rng()
      }
    }
    const flight=d.mode==='flee'
    const moving=flight||d.mode==='walk'
    const turn=atan2(sin(d.heading-d.yaw),cos(d.heading-d.yaw))
    if(moving)d.yaw+=clamp(turn,-dt*(flight?6:2),dt*(flight?6:2))
    const target=moving?(flight?6.04:1.12)*d.size*Math.max(0,cos(turn)):0
    d.speed=T.MathUtils.damp(d.speed,target,flight?9:6,dt)
    const length=d.speed*dt
    const x=d.x-sin(d.yaw)*length,z=d.z-cos(d.yaw)*length
    if(length>.0001&&walkable(x,z)&&hypot(x-d.home.x,z-d.home.z)<29){
      d.x=x;d.z=z
      // Match the authored contact-phase displacement to actual distance.
      d.phase=(d.phase+length/((flight?3.22:1.08)*d.size))%1
    }else if(length>.0001){
      d.think=0;d.time=0;d.speed=0
    }
  }

  function pose(d,dt,near){
    const {root,x,z,size,yaw,mode}=d
    for(const name of clips){
      const a=d.actions[name],duration=a.getClip().duration
      a.time=(name==='walk'||name==='flee')?d.phase*duration:(a.time+dt)%duration
      a.weight=T.MathUtils.damp(a.weight,name===mode?1:0,mode==='flee'?13:7,dt)
    }
    d.mixer.update(0)
    // Tilt the whole body to the contact plane, then conform the last few
    // centimetres independently under each hoof, retaining swing clearance.
    const r=.54*size,y=height(x,z)
    normal.set(height(x-r,z)-height(x+r,z),2*r,height(x,z-r)-height(x,z+r)).normalize()
    root.position.set(x,y,z)
    root.quaternion.setFromAxisAngle(up,yaw).premultiply(slope.setFromUnitVectors(up,normal))
    if(!near)return
    root.updateMatrixWorld(true)
    for(const bone of d.feet){
      toe.set(0,.053,-.159).applyMatrix4(bone.matrixWorld)
      const plane=y-((toe.x-x)*normal.x+(toe.z-z)*normal.z)/normal.y
      const delta=clamp(height(toe.x,toe.z)-plane,-.083,.083)
      bone.parent.getWorldQuaternion(inverse).invert()
      shift.set(0,delta/size,0).applyQuaternion(inverse)
      bone.position.add(shift)
    }
  }
  return (dt,time,p,quality)=>{
    const radius=quality==='low'?42:quality==='ultra'?85:67
    for(const d of herd){
      const r=hypot(d.x-p.x,d.z-p.z)
      d.root.visible=r<radius
      if(!d.root.visible)continue
      d.mesh.castShadow=quality!=='low'&&r<31
      roam(d,dt,p)
      d.stride+=dt
      if(r>32&&d.stride<.065&&d.root.position.y!==0)continue
      pose(d,d.stride,r<25)
      d.stride=0
    }
  }
}
