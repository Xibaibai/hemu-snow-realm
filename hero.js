import * as T from 'three'
import {advanceRunPhase,runClipTime,createFootLock,clearFootLock,lockFoot} from './hero-motion.js'

// At the damage frame (32%), each authored swing should cross the forward
// axis. Preserve both clip ends, and ease the clock through that contact.
const crossing={slash1:.359,slash2:.311,slash3:.270}
function strikePhase(name,phase){
  const t=phase<.32?phase/.32:(1-phase)/.68
  return phase+(crossing[name]-.32)*t*t*(3-2*t)
}

// The original wind-up / recovery blends between opposed blade directions.
// Guide the tip around the front of the hips, keeping the authored wrist roll
// at each end and leaving the actual strike and the arm tracks intact.
function sweepClip(source){
  const clip=source.clone(),track=name=>clip.tracks.find(t=>t.name===name+'.quaternion')
  const grip=track('grip'),chain=['spine','armR','elbowR','handR'].map(track)
  if(!grip||chain.some(t=>!t))return source
  const wrist=chain.map(t=>t.createInterpolant()),local=new T.Quaternion()
  function hand(i){
    const result=new T.Quaternion()
    for(const joint of wrist)result.multiply(local.fromArray(joint.evaluate(grip.times[i])))
    return result.normalize()
  }
  const last=grip.times.length-1,reverse=source.name==='slash2'
  const a=reverse?0:Math.round(last*.61),b=reverse?Math.round(last*.21):last
  const pose=i=>hand(i).multiply(local.fromArray(grip.values,i*4)).normalize()
  const blade=q=>new T.Vector3(0,0,1).applyQuaternion(q)
  const start=pose(a),end=pose(b),from=blade(start),to=blade(end)
  for(let i=a+1;i<b;i++){
    let t=(grip.times[i]-grip.times[a])/(grip.times[b]-grip.times[a])
    t=.75*t+.25*t*t*(3-2*t)
    const yaw=T.MathUtils.lerp(Math.atan2(from.x,from.y),Math.atan2(to.x,to.y),t)
    const pitch=T.MathUtils.lerp(Math.asin(from.z),Math.asin(to.z),t)+.35*Math.sin(Math.PI*t)
    const direction=new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch))
    const twist=start.clone().slerp(end,t)
    const adjust=new T.Quaternion().setFromUnitVectors(blade(twist),direction)
    hand(i).invert().multiply(adjust).multiply(twist).normalize().toArray(grip.values,i*4)
  }
  return clip
}

// The Blender rig provides the bind pose, skin weights, and every movement.
// Combat owns the attack phase, so hit-stop also freezes the animation.
export function createHero(model,swordModel,terrainHeight=null){
  const root=model.scene,grip=root.getObjectByName('grip')
  const hand=root.getObjectByName('handL')
  // Blender's bone-local Z points up in the imported bind pose.
  swordModel.rotation.x=Math.PI/2
  grip.add(swordModel)
  root.traverse(o=>{
    if(!o.isMesh)return
    o.castShadow=true
    if(!o.isSkinnedMesh)return
    o.frustumCulled=false
    const m=o.material
    const hair=m.name.includes('hair'),fabric=m.name.includes('Velvet')
    if(!hair&&!fabric)return
    m.customProgramCacheKey=()=>hair?'hair':'silk'
    m.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 surfacePos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n surfacePos=position;')
      s.fragmentShader='varying vec3 surfacePos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 uvThread=vec2(surfacePos.x+surfacePos.y*.55,surfacePos.z);
        vec2 diamond=fract(uvThread*20.)-.5;
        float lozenge=abs(abs(diamond.x)+abs(diamond.y)-.35);
        float detail=1.-smoothstep(.12,.6,max(fwidth(uvThread.x),fwidth(uvThread.y))*20.);
        diffuseColor.rgb*=1.+detail*.18*(1.-smoothstep(.02,.08,lozenge));
      `).replace('#include <opaque_fragment>',`
        float velvet=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        outgoingLight+=vec3(.23,.38,.54)*velvet*${hair?'.56':'.17'};
        #include <opaque_fragment>
      `)
    }
  })
  const mixer=new T.AnimationMixer(root),actions=new Map()
  for(const clip of model.animations){
    const action=mixer.clipAction(crossing[clip.name]?sweepClip(clip):clip)
    action.paused=true
    action.play()
    action.weight=0
    actions.set(clip.name,action)
  }
  // Play the recovery keys after the cast unlocks, without delaying the next input.
  const spells=new Set(['ice','fire','storm'])
  const seconds={slash1:.35,slash2:.4,slash3:.54,dash:.25,guard:.56,riposte:.64,
    ice:.4,fire:.46,storm:.58,hurt:.17,jump:.72,dead:.85}
  let run=0,stride=0,air=0,previous='idle',release=0
  let turn=0,lastYaw=null,lastX=null,lastZ=null,side=0,lean=0
  const spine=root.getObjectByName('spine')
  const legs=['L','R'].map(k=>['thigh','calf','foot'].map(n=>root.getObjectByName(n+k)))
  const footLocks=legs.map(()=>createFootLock())
  const hair=[root.getObjectByName('locks'),root.getObjectByName('tips')]
  const silk=['L','R'].map(k=>root.getObjectByName('silk'+k))
  const flowing=[...hair,...silk]
  const driven=[spine,grip,...legs.flat(),...hair,...silk].filter(Boolean)
  const authored=driven.map(b=>b.quaternion.clone())
  const v=()=>new T.Vector3(),q=()=>new T.Quaternion()
  const hip=v(),knee=v(),ankle=v(),target=v(),axis=v(),pole=v(),desired=v(),current=v()
  const kneeGoal=v(),ankleGoal=v(),normal=v(),tilt=q(),rollAxis=v().set(0,0,1)
  const aWorld=q(),bWorld=q(),delta=q(),up=new T.Vector3(0,1,0)
  const secondary=Array.from({length:4},()=>({x:0,z:0,vx:0,vz:0}))
  const bend=new T.Euler(),rotation=q()
  const blade={base:v(),tip:v(),phase:0,action:'idle'}
  function sampleBlade(p){
    grip.updateWorldMatrix(true,false)
    blade.action=p.action
    blade.phase=p.phase
    blade.base.setFromMatrixPosition(grip.matrixWorld)
    blade.tip.set(0,0,1.4).applyMatrix4(grip.matrixWorld)
    if(!terrainHeight||p.action==='dead'||p.airborne)return
    // Keep the steel above a rising snowbank without lengthening it.
    const floor=terrainHeight(blade.tip.x,blade.tip.z)+.065
    if(!(blade.tip.y<floor))return
    current.subVectors(blade.tip,blade.base)
    const length=current.length()
    if(length<.1)return
    current.divideScalar(length)
    let y=T.MathUtils.clamp((floor-blade.base.y)/length,-.98,.98)
    // Pitch changes the horizontal reach too. Re-sample the new endpoint on
    // a steep bank instead of using the height below the original endpoint.
    for(let i=0;i<3;i++){
      desired.set(current.x,0,current.z)
      if(desired.lengthSq()<1e-6)desired.set(0,0,-1)
      desired.setLength(Math.sqrt(1-y*y)).y=y
      blade.tip.copy(blade.base).addScaledVector(desired,length)
      const dy=terrainHeight(blade.tip.x,blade.tip.z)+.065-blade.tip.y
      if(!(dy>.003)||y>=.98)break
      y=Math.min(.98,y+dy/length)
    }
    grip.getWorldQuaternion(aWorld)
    grip.parent.getWorldQuaternion(bWorld).invert()
    delta.setFromUnitVectors(current,desired)
    grip.quaternion.copy(bWorld).multiply(delta).multiply(aWorld).normalize()
  }
  function follow(dt){
    const wave=Math.sin(stride*Math.PI*2)*run
    const targets=[
      [-.10*run+.025*wave, -.022*turn-.035*side],
      [.65*secondary[0].x, .7*secondary[0].z],
      [-.13*run+.035*wave, -.027*turn+.035*side],
      [-.13*run-.035*wave, -.027*turn-.035*side]
    ]
    // Small substeps keep the spring stable after a slow frame.
    const steps=Math.max(1,Math.ceil(Math.min(dt,.08)/.016))
    const h=Math.min(dt,.08)/steps
    for(let i=0;i<steps;i++)for(let j=0;j<secondary.length;j++){
      const s=secondary[j],t=targets[j]
      s.vx+=(48*(t[0]-s.x)-10*s.vx)*h
      s.vz+=(48*(t[1]-s.z)-10*s.vz)*h
      s.x+=s.vx*h;s.z+=s.vz*h
    }
    for(let j=0;j<flowing.length;j++){
      const b=flowing[j],s=secondary[j]
      if(!b||!s)continue
      rotation.setFromEuler(bend.set(s.x,0,s.z))
      b.quaternion.multiply(rotation)
    }
  }
  function aim(bone,child,point){
    bone.getWorldPosition(hip)
    child.getWorldPosition(ankle)
    current.subVectors(ankle,hip).normalize()
    desired.subVectors(point,hip).normalize()
    delta.setFromUnitVectors(current,desired)
    bone.getWorldQuaternion(aWorld)
    bone.parent.getWorldQuaternion(bWorld).invert()
    bone.quaternion.copy(bWorld).multiply(delta).multiply(aWorld)
    bone.updateWorldMatrix(false,true)
  }
  function plant(p,dt){
    if(!terrainHeight||p.airborne||p.action==='dead'||!Number.isFinite(p.y)){
      footLocks.forEach(clearFootLock)
      return
    }
    root.updateWorldMatrix(true,true)
    for(let i=0;i<legs.length;i++){
      const [thigh,calf,foot]=legs[i]
      if(!thigh||!calf||!foot)continue
      thigh.getWorldPosition(hip);calf.getWorldPosition(knee);foot.getWorldPosition(ankle)
      const upper=hip.distanceTo(knee),lower=knee.distanceTo(ankle)
      if(upper<.1||lower<.1)continue
      target.copy(ankle)
      const ground=terrainHeight(ankle.x,ankle.z)
      if(!Number.isFinite(ground))continue
      // Follow the authored foot arc while compensating for local slopes.
      const offset=T.MathUtils.clamp(ground-(terrainHeight(p.x,p.z)), -.14,.14)
      if(!Number.isFinite(offset))continue
      target.y+=offset
      const lock=footLocks[i]
      if(p.speed<.1&&lock.blocked&&lock.weight<.01)clearFootLock(lock)
      const braced=i===1&&(p.action==='slash1'||p.action==='slash2')&&p.phase>.33&&p.phase<.74&&p.speed<.15
      lockFoot(lock,target,ground,dt,p.action==='idle'||braced,terrainHeight)
      axis.subVectors(target,hip)
      const distance=T.MathUtils.clamp(axis.length(),Math.abs(upper-lower)+.001,upper+lower-.001)
      axis.normalize()
      pole.subVectors(knee,hip)
      pole.addScaledVector(axis,-pole.dot(axis)).normalize()
      if(pole.lengthSq()<.1)continue
      const along=(upper*upper-lower*lower+distance*distance)/(2*distance)
      desired.copy(hip).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)))
      // aim mutates scratch vectors, so keep the solved knee and ankle separately.
      kneeGoal.copy(desired);ankleGoal.copy(target)
      aim(thigh,calf,kneeGoal)
      aim(calf,foot,ankleGoal)
      const x=ankleGoal.x,z=ankleGoal.z
      const dx=(terrainHeight(x+.12,z)-terrainHeight(x-.12,z))/.24
      const dz=(terrainHeight(x,z+.12)-terrainHeight(x,z-.12))/.24
      if(!Number.isFinite(dx)||!Number.isFinite(dz))continue
      normal.set(-dx,1,-dz).normalize()
      tilt.setFromUnitVectors(up,normal)
      foot.getWorldQuaternion(aWorld)
      foot.parent.getWorldQuaternion(bWorld).invert()
      foot.quaternion.copy(bWorld).multiply(tilt).multiply(aWorld)
      foot.updateWorldMatrix(false,true)
    }
  }
  function update(dt,time,p,resetPose=false){
    // During hit stop keep the exact blended pose, including the sword hand.
    if(dt===0&&!resetPose)return
    // Restore the sampled pose before applying the next procedural correction.
    // The mixer may skip writing a property when its sampled value is unchanged.
    driven.forEach((b,i)=>b.quaternion.copy(authored[i]))
    const name=p.action==='idle'&&p.airborne?'jump':p.action
    air=p.airborne?air+dt:0
    run=T.MathUtils.damp(run,name==='idle'?Math.min(1,p.speed/6):0,15,dt)
    stride=advanceRunPhase(stride,p.speed,dt)
    const idle=name==='idle',strike=crossing[name]!==undefined
    release=idle?(spells.has(previous)?.27:Math.max(0,release-dt)):0
    const blend=release>0&&p.speed<.1?5.5:idle?20:42
    for(const [key,a] of actions){
      const duration=a.getClip().duration
      const desired=key==='run'&&idle?run:key==='idle'&&idle?1-run:key===name?1:0
      if(key==='idle')a.time=time%duration
      if(key==='run')a.time=runClipTime(stride,duration)
      if(key===name&&!idle){
        const phase=key==='jump'?air/.72:spells.has(key)?p.phase*.69:strike?strikePhase(key,p.phase):p.phase
        a.time=Math.min(.99999,phase)*duration
      }else if(spells.has(key)&&release>0){
        a.time=(1-.31*release/.27)*duration
      }else if(key!=='idle'&&key!=='run'&&a.weight>.0001){
        // Continue the outgoing pose while its weight fades into the next action.
        a.time=Math.min(duration*.99999,a.time+dt*duration/(seconds[key]||duration))
      }
      const immediate=name==='dead'||resetPose||previous==='dead'
      a.weight=immediate?desired:T.MathUtils.damp(a.weight,desired,blend,dt)
      a.enabled=a.weight>.0001
    }
    previous=name
    mixer.update(0)
    driven.forEach((b,i)=>authored[i].copy(b.quaternion))
    const yaw=p.yaw??0
    if(lastYaw!==null&&dt>0){
      const change=Math.atan2(Math.sin(yaw-lastYaw),Math.cos(yaw-lastYaw))
      turn=T.MathUtils.damp(turn,T.MathUtils.clamp(change/dt,-5,5),9,dt)
    }
    lastYaw=yaw
    if(lastX!==null&&dt>0&&Number.isFinite(p.x)&&Number.isFinite(p.z)){
      const dx=(p.x-lastX)/dt,dz=(p.z-lastZ)/dt
      const lateral=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/8
      side=T.MathUtils.damp(side,T.MathUtils.clamp(lateral,-1,1),12,dt)
    }
    lastX=Number.isFinite(p.x)?p.x:null
    lastZ=Number.isFinite(p.z)?p.z:null
    const facingError=Math.atan2(Math.sin(yaw-root.rotation.y),Math.cos(yaw-root.rotation.y))
    const leanTarget=name==='idle'?T.MathUtils.clamp(turn*.035-side*.075+facingError*.085,-.19,.19):0
    lean=T.MathUtils.damp(lean,leanTarget,12,dt)
    if(spine){
      spine.quaternion.multiply(rotation.setFromAxisAngle(rollAxis,lean))
    }
    follow(dt)
    plant(p,dt)
    sampleBlade(p)
  }
  update(0,0,{action:'idle',speed:0,phase:0},true)
  function reset(p,time){
    run=stride=air=release=0
    turn=side=lean=0;lastYaw=lastX=lastZ=null
    for(const s of secondary)s.x=s.z=s.vx=s.vz=0
    footLocks.forEach(clearFootLock)
    previous='idle'
    root.position.set(p.x,p.y,p.z)
    root.rotation.y=p.yaw
    update(0,time,p,true)
  }
  return {root,update,reset,hand,grip,blade}
}
