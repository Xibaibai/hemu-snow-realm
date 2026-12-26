import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import millURL from './assets/mill.glb'
import {terrain,river,randomSeed} from './land.js'

const omega=.48

export async function loadMill(){
  const {scene}=await new GLTFLoader().loadAsync(millURL)
  const wheel=scene.getObjectByName('MillWheel')
  if(!wheel||!scene.getObjectByName('Watermill'))throw Error('Missing mill or waterwheel')
  const lit=[]
  scene.traverse(o=>{
    if(!o.isMesh)return
    if(o.material.map)o.material.map.anisotropy=4
    o.material.side=T.FrontSide
    if(!o.material.emissive?.getHex()){
      lit.push(o)
      o.receiveShadow=true
    }
  })
  return {root:scene,wheel,lit}
}

// The +X river current carries each paddle through the water. A fixed set
// of droplets leaves with the rim velocity and returns under gravity.
function wheelSpray(scene,origin){
  const rand=randomSeed(39348)
  const frame=new T.Object3D()
  const radius=2.845,gravity=9.81,ink=new T.Color()
  const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial({color:0xb9f2ff,transparent:true,opacity:.81,depthWrite:false}),64)
  const rings=new T.InstancedMesh(new T.RingGeometry(.93,1,26).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xbaefff,transparent:true,opacity:.54,depthWrite:false,
      blending:T.AdditiveBlending}),24)
  for(const mesh of [drops,rings]){
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.position.set(origin.x,0,origin.z)
    mesh.boundingSphere=new T.Sphere(new T.Vector3(1.8,.6,0),4.4)
    scene.add(mesh)
  }
  drops.name='Mill · spray'
  rings.name='Mill · current'
  const contact=Math.acos(Math.min(1,origin.y/radius))
  const interval=Math.PI*2/(24*omega)
  const jets=Array.from({length:drops.count},(_,i)=>{
    const a=contact+rand()**2*.91
    const x=Math.sin(a)*radius,y=origin.y-Math.cos(a)*radius
    const vx=Math.cos(a)*radius*omega+rand()*.44
    const vy=Math.sin(a)*radius*omega+rand()*.47
    const flight=(vy+Math.sqrt(vy*vy+2*gravity*y))/gravity
    // Four staggered blades cover the full ballistic flight and ring lifetime.
    const phase=(a-Math.PI/24)/omega+(i%4)*interval
    return {x,y,z:rand()*1.47-.735,vx,vy,flight,phase,size:.011+rand()*.017}
  })
  return (time,distance,low)=>{
    const near=distance<(low?26:47)
    drops.visible=rings.visible=near
    if(!near)return
    drops.count=low?24:64
    rings.count=low?8:24
    const period=interval*4
    let wet=0,foam=0
    for(let i=0;i<drops.count;i++){
      const {x,y,z,vx,vy,flight,phase,size}=jets[i]
      const t=(time+period*2-phase)%period
      if(t<flight){
        frame.position.set(x+t*vx,y+vy*t-gravity*t*t*.5,z)
        frame.rotation.z=-Math.atan2(vx,vy-gravity*t)
        frame.scale.set(size,size*(1.6+.54*Math.abs(vy-gravity*t)),size)
        frame.updateMatrix()
        drops.setMatrixAt(wet++,frame.matrix)
      }
      const age=t-flight
      if(i<rings.count&&age>=0&&age<.96){
        const r=.048+.42*age
        frame.rotation.set(0,0,0)
        frame.position.set(x+flight*vx+age*.54,.021,z)
        frame.scale.set(r*1.5,1,r*.69)
        frame.updateMatrix()
        rings.setMatrixAt(foam,frame.matrix)
        rings.setColorAt(foam++,ink.setScalar((1-age)**2))
      }
    }
    drops.count=wet
    rings.count=foam
    drops.instanceMatrix.needsUpdate=rings.instanceMatrix.needsUpdate=true
    if(foam)rings.instanceColor.needsUpdate=true
  }
}

// The sluice feeds the upstream side of the wheel. Each column leaves the
// boards horizontally, then accelerates down until it reaches the blades.
function sluice(root){
  const mesh=new T.PlaneGeometry(1,1,16,10)
  const points=mesh.attributes.position
  const colors=new T.BufferAttribute(new Float32Array(points.count*3),3)
  mesh.setAttribute('color',colors)
  const water=new T.Mesh(mesh,new T.MeshBasicMaterial({
    transparent:true,opacity:.8,vertexColors:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true
  }))
  water.name='Mill · sluice'
  water.position.set(-2.27,4.25,7.46)
  root.add(water)
  return time=>{
    for(let i=0;i<points.count;i++){
      const u=i%17/16-.5,v=Math.floor(i/17)/10
      const dt=v*.44
      const wave=Math.sin(58*u+23*(dt-time))*.03+Math.cos(47*u-13*time)*.013
      const foam=.11+.23*Math.sin(u*34+time*4)**2+.15*Math.cos(47*u-19*(dt-time))**6
      points.setXYZ(i,u*(.9-.15*v)+wave*v, wave-4.905*dt*dt,dt*1.23-.025)
      colors.setXYZ(i,.18+foam,.49+foam,.62+foam)
    }
    points.needsUpdate=colors.needsUpdate=true
  }
}

export function placeMill(scene,{root,wheel,lit}){
  const x=-78,z=river(x)-12
  root.position.set(x,terrain(x,z),z)
  scene.add(root)
  const center=wheel.getWorldPosition(new T.Vector3())
  const spray=wheelSpray(scene,center)
  const flow=sluice(root)
  flow(0)
  const glow=new T.Sprite(new T.SpriteMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:0xff8428,opacity:.51
  }))
  const map=new Uint8Array(32*32*4).fill(255)
  for(let i=0;i<1024;i++){
    map[4*i+3]=255*Math.max(0,1-Math.hypot(i%32-15.5,(i>>5)-15.5)/16)**2
  }
  const light=new T.DataTexture(map,32,32)
  light.magFilter=light.minFilter=T.LinearFilter
  light.needsUpdate=true
  glow.material.map=light
  glow.position.set(3.83,2.33,7.21)
  glow.material.depthTest=true
  glow.material.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('mvPosition.xy += rotatedPosition;',
      'mvPosition.xy += rotatedPosition; mvPosition.z += .29;')
  }
  root.add(glow)
  let cast=false
  return (dt,time,player,quality)=>{
    const distance=Math.hypot(player.x-x,player.z-z)
    root.visible=distance<(quality==='low'?104:161)
    const shadows=quality!=='low'&&distance<39
    if(shadows!==cast){
      for(const part of lit)part.castShadow=shadows
      cast=shadows
    }
    wheel.rotation.z=time*omega
    glow.scale.setScalar(2.7+.08*Math.sin(time*3.1))
    spray(time,distance,quality==='low')
    if(distance<38)flow(time)
  }
}
