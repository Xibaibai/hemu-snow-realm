import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import url from './assets/orrery.glb'
import {monoliths,shrine,terrain,randomSeed,distance} from './land.js'

export async function loadOrrery(){
  const {scene}=await new GLTFLoader().loadAsync(url)
  const get=name=>{
    const model=scene.getObjectByName(name)
    if(!model)throw Error('Missing astrolabe component '+name)
    return model
  }
  return {stone:get('Watchstone'),core:get('Keystone'),dial:get('Meridian')}
}

export function placeOrrery(scene,{stone,core,dial}){
  const place=new T.Group(),center=new T.Group(),frame=new T.Object3D()
  const y=terrain(shrine.x,shrine.z)
  place.position.set(shrine.x,y,shrine.z)
  place.name='星辉石阵'
  place.add(center);scene.add(place)
  stone.updateMatrixWorld(true)
  stone.traverse(o=>{
    if(!o.isMesh)return
    const mesh=new T.InstancedMesh(o.geometry,o.material,monoliths.length)
    for(const [i,p] of monoliths.entries()){
      frame.position.set(p.x-shrine.x,0,p.z-shrine.z)
      frame.rotation.y=p.yaw
      frame.scale.setScalar(p.scale)
      frame.updateMatrix()
      mesh.setMatrixAt(i,frame.matrix.clone().multiply(o.matrixWorld))
    }
    mesh.receiveShadow=mesh.castShadow=true
    place.add(mesh)
  })
  center.add(core)
  const hues=[0x52e5ff,0xff792c,0xc58aff]
  const rings=hues.map((color,i)=>{
    const ring=dial.clone()
    ring.scale.setScalar(1.97-i*.34)
    ring.traverse(o=>{
      if(!o.isMesh||o.material.name!=='Quartz')return
      o.material=o.material.clone()
      o.material.color.setHex(color)
      o.material.emissive.setHex(color)
      ring.userData.gem=o.material
    })
    center.add(ring)
    return ring
  })
  // Two offset curtains keep their depth and parallax when orbiting the stones.
  const uniforms={clock:{value:0},strength:{value:0}}
  for(let i=0;i<2;i++){
    const geo=new T.PlaneGeometry(45,14,88,1)
    const mat=new T.ShaderMaterial({
      uniforms:{...uniforms,phase:{value:i*3.6}},
      side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,forceSinglePass:true,
      vertexShader:`
      uniform float clock,phase;
      varying vec2 vUv;
      void main(){
        vUv=uv;
        vec3 p=position;
        float u=p.x*.24+phase;
        p.z+=sin(u+clock*.4)*3.7+cos(u*1.9-clock*.3)*1.35;
        p.y+=sin(u*.7-clock*.47)*1.3+p.z*.36;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader:`
      varying vec2 vUv;
      uniform float clock,phase,strength;
      void main(){
        float x=vUv.x+phase, y=vUv.y;
        float ray=sin(x*329.+clock*1.35+sin(x*54.-clock)*5.)*.19+sin(88.*x-clock*1.2)*.2+.62;
        float wave=exp(-y*3.25)*smoothstep(0.,.125,y)*smoothstep(0.,.18,vUv.x)*smoothstep(0.,.18,1.-vUv.x);
        gl_FragColor=vec4(mix(vec3(.12,1.,.8),vec3(.34,.1,1.),smoothstep(.01,.71,y)),wave*ray*strength);
        #include <colorspace_fragment>
      }`
    })
    const veil=new T.Mesh(geo,mat)
    veil.position.set(i?6:-5,13+i*2,-14-i*5)
    veil.rotation.y=i?-.59:.25
    place.add(veil)
  }
  const rand=randomSeed(629),n=220,stars=new T.BufferGeometry(),pos=new Float32Array(n*3)
  const colors=new Float32Array(n*3)
  for(let i=0;i<n;i++){
    const a=rand()*Math.PI*2,r=1.8+rand()**2*6
    pos.set([r*Math.sin(a),rand()*7,r*Math.cos(a)],i*3)
    new T.Color(i%4===0?0xffbf57:0xa5fbff).toArray(colors,i*3)
  }
  stars.setAttribute('position',new T.BufferAttribute(pos,3))
  stars.setAttribute('color',new T.BufferAttribute(colors,3))
  const flakes=new T.Points(stars,new T.PointsMaterial({size:.064,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  place.add(flakes)
  let last=-1,flash=0
  return (dt,time,game,quality)=>{
    const d=distance(shrine,game.player)
    place.visible=d<(quality==='low'?85:136)
    if(!place.visible)return
    const level=game.seal
    if(last>=0&&last<level)flash=1
    last=level
    flash=Math.max(0,flash-dt*1.12)
    uniforms.clock.value=time
    uniforms.strength.value=(level===3?.9:.09+level*.12)*T.MathUtils.smoothstep(94-d,0,66)
    center.position.y=4.65+.22*Math.sin(time*1.6)
    core.rotation.y=time*.79
    for(const [i,ring] of rings.entries()){
      const active=i<level,speed=(active?.8:.24)*(i===1?-1:1)
      ring.rotation.set(.48+i*.77+time*speed*.52,time*speed+i*1.04,.76*i+time*.2)
      ring.userData.gem.emissiveIntensity=(active?1.25:.08)+flash*1.7
    }
    flakes.geometry.setDrawRange(0,quality==='low'?75:n)
    flakes.rotation.y=time*.23
    flakes.position.y=.33*Math.sin(time*.85)
    flakes.material.opacity=.55+flash*.45
  }
}
