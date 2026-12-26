import * as T from 'three'

const {sin,cos,PI,hypot,random}=Math
const limit=10

// A hand-shaped, asymmetric ice chip. The pale crest and dark underside
// remain distinct in shadow, even with the low graphics preset.
function chipShape(){
  const points=[[-.66,.03,-.26],[-.16,-.14,.42],[.51,.16,.25],[.45,.06,-.38]]
  const crown=[.16,1,.05],heel=[-.24,-.63,-.08],positions=[],colors=[]
  const tint=new T.Color()
  const paint=hex=>colors.push(...tint.setHex(hex).toArray())
  for(let i=0;i<4;i++){
    const a=points[i],b=points[(i+1)%4]
    positions.push(...a,...b,...crown,...b,...a,...heel)
    const face=[0x94edff,0x4284bc,0xeafdff,0x77b5de][i]
    paint(face);paint(face);paint(0xffffff)
    paint(face);paint(0x739eca);paint(0x164b8f)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

export function createImpacts(scene,height,sparks){
  const facets=new T.InstancedMesh(chipShape(),new T.MeshPhongMaterial({
    vertexColors:true,flatShading:true,shininess:48,specular:0xd3faff,
    emissive:0x072445,side:T.DoubleSide
  }),limit*12)
  facets.name='Melee · shattered rime'
  facets.instanceMatrix.setUsage(T.DynamicDrawUsage)
  facets.frustumCulled=false
  facets.visible=false
  scene.add(facets)
  const part=new T.Object3D(),eye=new T.Vector3(),flow=new T.Vector3()
  const pool=Array.from({length:limit},()=>({
    age:1,particles:Array.from({length:36},()=>({}))
  }))
  let cursor=0

  function impact({target,heavy},player){
    if(!player||target===player||target.hitElement||!player.action.startsWith('slash'))return
    const event=pool[cursor]
    cursor=(cursor+1)%limit
    const dx=target.x-player.x,dz=target.z-player.z,d=hypot(dx,dz)
    const nx=d>.01?dx/d:-sin(player.yaw),nz=d>.01?dz/d:-cos(player.yaw)
    const size=target.size||.65,reach=Math.min(d*.46,size*.82)
    const sign=player.action==='slash2'?-1:1
    // Emit from the facing side of the enemy, then sweep along the strike.
    const x=target.x-nx*reach,z=target.z-nz*reach
    const y=target.y+Math.min(1.65,size*1.19+.1)
    const count=heavy?36:22
    Object.assign(event,{x,y,z,age:0,fresh:true,heavy,sign,count})
    for(let i=0;i<count;i++){
      const angular=(random()-.5)*(heavy?3.2:2.35)
      const tangent=sign*(i%5?-1:1)*cos(angular)
      const normal=sin(angular)-.24
      const chip=i%3===0
      const speed=(chip?1.7:4.2)*(1+random()*1.9)*(heavy?1.24:1)
      Object.assign(event.particles[i],{
        x,y,z,chip,bounced:false,
        vx:(-nz*tangent+nx*normal)*speed,
        vy:(chip?1.2+random()*3.2:speed*(-sign*.19+(random()-.45)*.94)),
        vz:(nx*tangent+nz*normal)*speed,
        scale:(.038+random()*.076)*(heavy?1.38:1),
        life:chip?.34+random()*.25:.10+random()*.18,
        angle:random()*PI*2,spin:(random()-.5)*46
      })
    }
  }

  function update(dt,time,camera){
    facets.count=0
    for(const event of pool){
      if(event.age>=.6)continue
      if(dt>.6){event.age=1;continue}
      // An event can be emitted inside a combat substep. Show its exact
      // contact pose once even when a display frame spans several substeps.
      const step=event.fresh?0:dt
      event.fresh=false
      event.age+=step
      const {x,y,z,sign,heavy,count,age:t}=event
      const hot=Math.exp(-t*23),w=heavy?1.38:1
      if(t<.16){
        sparks.add(x,y,z,.79*w,.76*w,0,0xff8e24,hot*.44,0)
        sparks.add(x,y,z,1.35*w,.34*w,sign*.42,0xffc469,hot*.96,1)
        sparks.add(x,y,z,.94*w,.17*w,-sign*.86,0x7cdaff,hot*.92,1)
      }
      for(let i=0;i<count;i++){
        const p=event.particles[i]
        if(t>=p.life)continue
        const g=p.chip?21:12
        p.x+=p.vx*step;p.z+=p.vz*step
        p.y+=(p.vy-.5*g*step)*step
        p.vy-=g*step
        if(p.chip){
          if(p.vy<0){
            const floor=height(p.x,p.z)+.025
            if(p.y<floor){
              if(p.bounced){p.life=0;continue}
              p.y=floor
              p.vy*=-.29;p.vx*=.6;p.vz*=.6
              p.bounced=true
            }
          }
          const size=p.scale*Math.min(1,t*34+.2,(1-t/p.life)*4)
          part.position.set(p.x,p.y,p.z)
          part.rotation.set(p.angle+p.spin*t,p.spin*t*.74,p.angle*2+t*8)
          part.scale.set(size*.77,size*1.42,size)
          part.updateMatrix()
          facets.setMatrixAt(facets.count++,part.matrix)
        }else{
          let angle=sign*.45
          if(camera){
            eye.set(p.x,p.y,p.z).applyMatrix4(camera.matrixWorldInverse)
            flow.set(p.vx,p.vy,p.vz).transformDirection(camera.matrixWorldInverse)
            angle=Math.atan2(flow.z*eye.y-flow.y*eye.z,flow.z*eye.x-flow.x*eye.z)
          }
          const fade=1-t/p.life
          const width=p.scale*(.18+.12*fade)
          const length=width*(2+9*Math.min(1,t*42))
          sparks.add(p.x,p.y,p.z,length,width,angle,i%4?0xffaf39:0x7cdeff,fade*.96,2)
        }
      }
    }
    facets.visible=facets.count>0
    if(facets.visible)facets.instanceMatrix.needsUpdate=true
  }
  return {impact,update}
}
