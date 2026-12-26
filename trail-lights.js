import * as T from 'three'
import {distance} from './land.js'

// Faceted arrows with dark gold undersides stay legible against bright snow.
function guideArrow(){
  const geo=new T.BufferGeometry(),vertices=[],colors=[]
  const front=[0,0,-1.55],crown=[0,.63,-.12],back=[0,0,.34]
  for(const side of [-1,1]){
    const tip=[side*1.42,0,1],lower=[0,-.42,-.1]
    for(const [a,b,c,hex] of [[front,crown,tip,side>0?0xffab26:0xffef95],
      [tip,crown,back,0xffc641],[front,tip,lower,0xb45609],[lower,tip,back,0x8f3903]]){
      vertices.push(...a,...b,...c)
      const rgb=new T.Color(hex).toArray()
      colors.push(...rgb,...rgb,...rgb)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return geo
}
export function createTrailLights(scene,height){
  const shape=guideArrow()
  const dye=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const trail=new T.InstancedMesh(shape,dye,14),pose=new T.Object3D(),tint=new T.Color()
  trail.name='雪路引光'
  trail.frustumCulled=false
  trail.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(trail)
  return (game,time)=>{
    const path=game.trail,p=game.player
    trail.visible=!!path?.length&&!p.battle&&!!p.hp
    if(!trail.visible)return
    let n=0
    for(let i=0;i<Math.min(path.length,17)&&n<14;i++){
      const c=path[i],d=distance(p,c)
      if(d<1.8||d>21)continue
      const pulse=.5+.5*Math.sin(time*4.6-d*.97)
      const level=.134+.041*pulse
      const next=path[i+1]??c,prev=path[i-1]??p
      pose.position.set(c.x,height(c.x,c.z)+.28+.055*pulse,c.z)
      pose.scale.setScalar(level)
      pose.rotation.set(.32,Math.atan2(prev.x-next.x,prev.z-next.z),0,'YXZ')
      pose.updateMatrix()
      trail.setMatrixAt(n,pose.matrix)
      trail.setColorAt(n++,tint.setRGB(1,.63+.37*pulse,.65+.35*pulse))
    }
    trail.count=n
    trail.instanceMatrix.needsUpdate=true
    if(trail.instanceColor)trail.instanceColor.needsUpdate=true
  }
}
