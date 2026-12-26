import * as T from 'three'
import {createWoodland} from './woodland.js'
import {water,snowfields} from './valley.js'
import {houses,bridges,fences,lanterns,trees,terrain,river,shore,lake,road,randomSeed,smooth,clamp,crystals,height,inPlaza,trailDistance} from './land.js'
import {buildVillage} from './village.js'
import {placeCabins,placeProps} from './cabins.js'
import {sky} from './sky.js'
import {placeDressing} from './dressing.js'
import snowURL from './assets/snow-normal.png'
import rockURL from './assets/rock-color.png'
import rockNormalURL from './assets/rock-normal.png'
import iceURL from './assets/ice-normal.png'
function surfaceTexture(url,repeat=1,srgb=false){
  const t=new T.TextureLoader().load(url)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.repeat.set(repeat,repeat)
  t.anisotropy=4
  if(srgb)t.colorSpace=T.SRGBColorSpace
  return t
}
const {sin,cos,PI,abs,hypot}=Math
const rand=randomSeed(379921), tau=PI*2
const color=value=>new T.Color(value), V=(...args)=>new T.Vector3(...args)
function noiseTexture(){
  const n=256,bytes=new Uint8Array(n*n)
  for(let i=0;i<bytes.length;i++) bytes[i]=rand()*256
  const t=new T.DataTexture(bytes,n,n,T.RedFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter
  t.generateMipmaps=t.needsUpdate=true
  return t
}
function groundCover(scene,boulders,dressing) {
  const stones=[[],[],[]],stonePart=new T.Object3D()
  const rock=new T.DodecahedronGeometry(.5), stalk=new T.ConeGeometry(.5,1,3)
  const mat=new T.MeshLambertMaterial()
  const batch=new Map(),part=new T.Object3D()
  function add(g,x,y,z,w,h,d,c,angle=0){
    if(!batch.has(g))batch.set(g,[])
    part.position.set(x,y,z);part.rotation.set(0,rand()*tau,angle)
    part.scale.set(w,h,d);part.updateMatrix()
    batch.get(g).push([part.matrix.clone(),color(c)])
  }
  function stone(x,z,w){
    if(inPlaza(x,z)||trailDistance(x,z)<1.5+w*.55)return
    const y=terrain(x,z),h=w*(.4+rand()*.48)
    if(boulders){
      stonePart.position.set(x,y,z)
      stonePart.rotation.y=rand()*tau
      stonePart.scale.set(w,h,w*.86)
      stonePart.updateMatrix()
      stones[Math.floor(rand()*3)].push(stonePart.matrix.clone())
      return
    }
    add(rock,x,y,z,w,h,w*.86,rand()<.5?0x586985:0x857677)
    add(rock,x,y+h*.26,z,w*1.07,h*.77,w*.92,0xf6f9ff)
  }
  function tuft(x,z,k) {
    const c=rand()<.67?0xb7753b:0x91654a
    for(let i=0;i<k;i++){
      const a=x+rand()*.53-.26,b=z+rand()*.48-.24,h=rand()*.39+.12
      add(stalk,a,terrain(a,b)+h*.36,b,.036,h,.048,c,rand()*1.5-.75)
    }
  }
  for(let i=0;i<850;i++){
    const x=rand()*290-145,z=rand()*295-145
    if(abs(x-road(z))<3||shore(x,z)<9||lake(x,z)<18)continue
    if(i<340) stone(x,z,.48+rand()**2*4.2)
    else if(!dressing)tuft(x,z,6)
  }
  for(let i=0;i<270;i++){
    const x=rand()*312-156,z=river(x)+(rand()>.5?1:-1)*(5.3+rand()*3.6)
    if(bridges.every(b=>abs(b.x-x)>3.3))stone(x,z,.55+rand()*2.4)
  }
  for(let i=0;i<200;i++){
    const z=rand()*95-27
    if(z<16&&z>-6)continue
    const x=road(z)+(rand()>.5?1:-1)*(2.4+rand()*5.1)
    if(i%6===0)stone(x,z,rand()*.95+.17)
    else if(dressing)continue
    else if(i%3===0)add(rock,x,terrain(x,z)-.38,z,2+rand()*2,1.16,1.84,0xf9fbff)
    else tuft(x,z,7)
  }
  if(!dressing)for(const [a,b,c,d] of fences)for(let i=0;i<6;i++){
    const x=a+(c-a)*rand(),z=b+(d-b)*rand()
    add(rock,x,terrain(x,z)-.26,z,1.33+rand(),.77+rand()*.36,1.7,0xf7faff)
  }
  // Compact by model and material, with only nearby rocks in the shadow pass.
  const groups=[]
  if(boulders)stones.forEach((items,i)=>{
    const meshes=boulders[i].map(({geometry,material})=>{
      const mesh=new T.InstancedMesh(geometry,material,items.length)
      mesh.castShadow=mesh.receiveShadow=true
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      scene.add(mesh)
      return mesh
    })
    groups.push({items,meshes})
  })
  for(const [g,arr] of batch) {
    const m=new T.InstancedMesh(g,mat,arr.length)
    arr.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,c)})
    m.receiveShadow=true;m.castShadow=g===rock
    scene.add(m)
  }
  let lastX=Infinity,lastZ=Infinity,lastSetting
  return ({x,z},quality)=>{
    if(quality===lastSetting&&(lastX-x)**2+(lastZ-z)**2<6.25)return
    lastX=x;lastZ=z;lastSetting=quality
    const limit=quality==='low'?52:quality==='ultra'?105:76
    for(const {items,meshes} of groups){
      let n=0
      for(const matrix of items){
        const e=matrix.elements
        if((e[12]-x)**2+(e[14]-z)**2>limit*limit)continue
        for(const mesh of meshes)mesh.setMatrixAt(n,matrix)
        n++
      }
      for(const mesh of meshes){
        mesh.count=n;mesh.visible=n>0
        mesh.instanceMatrix.needsUpdate=true
        if(n)mesh.computeBoundingSphere()
      }
    }
  }
}
export function glowMap(){
  const size=64,pix=new Uint8Array(size*size*4).fill(255)
  for(let i=0;i<size*size;i++)pix[4*i+3]=255*clamp(1-hypot(i%size-31.5,(i>>6)-31.5)/32)**2
  const t=new T.DataTexture(pix,size,size)
  t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true
  return t
}
function snowfall(scene,map){
  const g=new T.BufferGeometry(),arr=new Float32Array(980*3)
  const mat=new T.PointsMaterial({map,color:0xffffff,size:.132,transparent:true,opacity:.97,depthWrite:false})
  for(let i=0;i<arr.length;i+=3) {
    arr[i]=rand()*42-21;arr[i+1]=rand()*23;arr[i+2]=rand()*42-21
  }
  g.setAttribute('position',new T.BufferAttribute(arr,3))
  const m=new T.Points(g,mat)
  m.frustumCulled=false;scene.add(m)
  return (dt,time,p)=>{
    for(let i=0;i<arr.length;i+=3){
      arr[i]+=dt*(.4+.29*sin(time+i))
      arr[i+1]-=dt*(.53+.57*cos(time*.26+i)**2)
      if(arr[i+1]<p.y-3)arr[i+1]+=23
      if(arr[i+1]>p.y+20)arr[i+1]-=23
      if(arr[i]-p.x>21)arr[i]-=42
      if(arr[i]-p.x< -21)arr[i]+=42
      if(arr[i+2]-p.z>21)arr[i+2]-=42
      if(arr[i+2]-p.z< -21)arr[i+2]+=42
    }
    g.attributes.position.needsUpdate=true
  }
}
function pickups(scene,map,dressing){
  const gem=new T.OctahedronGeometry(.31),trim=new T.TorusGeometry(.45,.015,5,26)
  const gold=new T.MeshBasicMaterial({color:0xffd274})
  const core=new T.MeshPhongMaterial({color:0x19ffc9,emissive:0x04a09e,flatShading:true,shininess:95})
  const aura=new T.SpriteMaterial({map,color:0x36e8ff,transparent:true,opacity:.34,depthWrite:false,blending:T.AdditiveBlending})
  const items=crystals.map(c=>{
    const g=new T.Group()
    const crystal=new T.Mesh(gem,core);crystal.scale.y=1.68
    const band=new T.Mesh(trim,gold);band.rotation.x=.89
    const light=new T.Sprite(aura);light.scale.setScalar(2.85)
    g.add(light)
    if(!dressing)g.add(crystal,band)
    g.position.set(c.x,height(c.x,c.z)+1,c.z)
    scene.add(g)
    return g
  })
  return (time,taken)=>items.forEach((o,i)=>{
    o.visible=!taken.has(i)
    if(o.visible){o.rotation.y=time*1.7+i;o.children.forEach(c=>c.position.y=.19*sin(time*2.65+i))}
  })
}
export function createWorld(scene,cabins=null,forestModels=null,props=null,boulders=null,dressing=null,destruction=null,buildings=null){
  scene.background=color(0x97d4fa)
  scene.fog=new T.FogExp2(0xbdd8fa,.0091)
  const ambient=new T.HemisphereLight(0xaecaff,0xc4b4d9,1.97)
  const sun=new T.DirectionalLight(0xffd8a4,2.91)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-29,right:29,top:29,bottom:-29,near:1,far:145})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.00028;sun.shadow.normalBias=.037
  scene.add(sun,sun.target,ambient)
  const rim=new T.DirectionalLight(0xfff5ef,.59);rim.position.set(3,3,6)
  scene.add(rim)
  const shell=sky(scene),noise=noiseTexture(),map=glowMap()
  const fogDay=scene.fog.color.clone(),fogDusk=color(0xffc39c),fogNight=color(0x445584)
  const daylight=sun.color.clone(),evening=color(0xffa559),moon=color(0x9dbafa)
  // Sunlit ice in the air catches the low morning sun.
  const haze=new T.Sprite(new T.SpriteMaterial({map,color:0xffae55,transparent:true,opacity:.38,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,fog:false}))
  haze.scale.set(310,310,1);haze.renderOrder=20
  scene.add(haze)
  const surfaces={
    snow:surfaceTexture(snowURL,9),
    rock:surfaceTexture(rockURL,1,true),
    rockNormal:surfaceTexture(rockNormalURL),
    water:surfaceTexture(iceURL,24),
    ice:surfaceTexture(iceURL,4)
  }
  const landLOD=snowfields(scene,noise,surfaces,destruction)
  const waterTime=water(scene,noise,surfaces)
  const cabinRenderer=cabins?placeCabins(scene,cabins,houses,terrain):null
  if(cabinRenderer)buildings?.setRenderer(cabinRenderer)
  if(props)placeProps(scene,props,bridges,lanterns,terrain)
  const dress=dressing?placeDressing(scene,dressing):null
  const village=buildVillage(scene,terrain,houses,bridges,dress?[]:fences,lanterns,!!cabins,!!props)
  const woods=createWoodland(scene,forestModels,trees)
  const rocks=groundCover(scene,boulders,dressing)
  const snow=snowfall(scene,map),gems=pickups(scene,map,dressing)
  // Reuse the depth texture between nearby frames. Keep the light and its
  // projection together until the next refresh, including during hit stop.
  const lightOffset=V(-43,44,-31)
  let lastShadowTime=-1,lastQuality
  function lightAt(p,t,quality){
    const target=sun.target.position
    const balanced=quality==='balanced'
    const moved=Math.abs(target.x-p.x)+Math.abs(target.y-p.y)+Math.abs(target.z+3-p.z)
    const refresh=quality!==lastQuality||quality==='ultra'||t<lastShadowTime||
      moved>(balanced?.38:.18)||t-lastShadowTime>(balanced?.063:.043)
    sun.shadow.autoUpdate=false
    if(!refresh)return
    if(lastQuality!==quality){
      const size=balanced?1024:2048
      if(sun.shadow.mapSize.x!==size){
        sun.shadow.map?.dispose()
        sun.shadow.map=null
        sun.shadow.mapSize.set(size,size)
        sun.shadow.normalBias=balanced?.061:.037
      }
      lastQuality=quality
    }
    lastShadowTime=t
    target.set(p.x,p.y,p.z-3)
    sun.position.copy(target).add(lightOffset)
    sun.shadow.needsUpdate=true
  }
  function update(dt,t,player,camera,taken,quality){
    shell.position.copy(camera.position)
    shell.material.uniforms.time.value=t
    const polar=1-smooth(17,67,hypot(player.x+103,player.z+111))
    const dusk=1-smooth(12,62,hypot(player.x+99,player.z-65))
    shell.material.uniforms.polar.value=polar
    shell.material.uniforms.afterglow.value=dusk
    scene.fog.color.copy(fogDay).lerp(fogDusk,dusk*.72).lerp(fogNight,polar)
    sun.color.copy(daylight).lerp(evening,dusk).lerp(moon,polar)
    sun.intensity=2.91-1.91*polar
    ambient.intensity=1.97-1.25*polar-.28*dusk
    rim.intensity=.59+.28*polar
    haze.material.opacity=.38*(1-polar)+dusk*.14
    haze.position.copy(camera.position).add(V(-157,56,-325))
    lightAt(player,t,quality)
    waterTime.time.value=t
    waterTime.advance(dt,player,quality)
    surfaces.water.offset.x=t*.021
    surfaces.water.offset.y=t*.009
    village(dt,t)
    cabinRenderer?.cull(camera,player,quality)
    landLOD(camera.position,quality)
    rocks(camera.position,quality)
    woods(camera,t,quality,player)
    snow(dt,t,player)
    dress?.(t,taken,player)
    gems(t,taken)
  }
  update.ripple=waterTime.impact
  update.resetRipples=waterTime.reset
  return update
}
