import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js'
import bazaarURL from './assets/bazaar.glb'
import merchantsURL from './assets/merchants.glb'
import {terrain} from './land.js'

const crimson=0xb62630,indigo=0x255296,jade=0x077b74,ochre=0xd6782c
const streets=[
  {
    x:-50,z:53,
    stalls:[
      [-56,48,'Fruit',jade],[-51.5,48,'Samovar',indigo,['TeaKeeper',.54,1,0]],
      [-47,48,'Flatbread',crimson,['Baker',-.44,1.045,0]],
      [-56,58,'Samovar',crimson],[-51.5,58,'Flatbread',ochre],
      [-47,58,'Fruit',indigo,['TeaKeeper',.29,.965,0x473679]]
    ],
    cables:[[-56,0],[-51.5,0],[-47,0]],gate:-44.2
  },
  {
    x:56,z:62,
    stalls:[[51,57,'Samovar',ochre,['Baker',.54,1.02,0x226565]],
      [56,57,'Fruit',crimson],[61,67,'Flatbread',jade,['TeaKeeper',-.31,1.01,0x975428]]],
    cables:[[58.5,5]]
  }
]

export async function loadBazaar(){
  const loader=new GLTFLoader()
  const [{scene},merchants]=await Promise.all([loader.loadAsync(bazaarURL),loader.loadAsync(merchantsURL)])
  scene.updateMatrixWorld(true)
  const clips=Object.fromEntries(merchants.animations.map(clip=>[clip.name,clip]))
  for(const key of ['WarmHands','Greet','Nod']){
    if(!clips[key]?.tracks.length)throw Error('Missing merchant action '+key)
  }
  const library={merchants:merchants.scene,clips}
  for(const key of ['Counter','Embroidery','Felt','Fruit','Flatbread','Samovar','Garland','SnowGate']){
    const parts=[]
    scene.getObjectByName(key)?.traverse(o=>{
      if(!o.isMesh)return
      const {geometry,material}=o
      if(material.map)material.map.anisotropy=4
      // Only the hanging felt has an exposed underside.
      if(key!=='Felt')material.side=T.FrontSide
      parts.push({geometry:geometry.applyMatrix4(o.matrixWorld),material})
    })
    if(!parts.length)throw Error('Missing winter market model '+key)
    library[key]=parts
  }
  return library
}

function stallKeeper(street,provisions,library,spec,x,z,d){
  const [costume,offset,size,coat]=spec
  const rig=cloneRig(library.merchants)
  const model=rig.getObjectByName(costume)
  rig.getObjectByName(costume==='TeaKeeper'?'Baker':'TeaKeeper').removeFromParent()
  if(coat){
    // Only the dyed wool changes colour. The artist-authored shade mask
    // preserves the embroidered trim, skin tones and folds in the fabric.
    const geometry=model.geometry.clone()
    const {color,_dye}=geometry.attributes,tint=new T.Color(coat)
    for(let i=0;i<color.count;i++){
      const f=_dye.getX(i)
      if(f)color.setXYZ(i,tint.r*f,tint.g*f,tint.b*f)
    }
    model.geometry=geometry
  }
  model.material.side=T.FrontSide
  model.receiveShadow=model.castShadow=true
  rig.position.set(x+offset*d-street.position.x,0,z-.16*d-street.position.z)
  rig.rotation.y=d>0?0:Math.PI
  rig.scale.setScalar(size)
  provisions.add(rig)
  const mixer=new T.AnimationMixer(rig)
  const idle=mixer.clipAction(library.clips.WarmHands).play()
  const phase=Math.abs(Math.sin(x*32.4+z*13.1))
  idle.time=phase*idle.getClip().duration
  idle.timeScale=.83+.34*phase
  const greetings=[library.clips.Greet,library.clips.Nod].map(clip=>{
    const act=mixer.clipAction(clip)
    act.setLoop(T.LoopOnce,1)
    return act
  })
  mixer.update(0)
  let greeting=null,sequence=costume==='Baker'?1:0,near=false,cooldown=0
  return (dt,p)=>{
    const dx=p.x-x-offset*d,dz=(p.z-z)*d+.16
    if(!near&&dz>0&&dx*dx+dz*dz<17&&cooldown<=0&&!p.battle){
      near=true
      cooldown=5
      greeting=greetings[sequence++%2].reset().play()
      idle.crossFadeTo(greeting,.2,false)
    }
    if(dx*dx+dz*dz>34)near=false
    if(greeting&&greeting.time>=greeting.getClip().duration-.23){
      idle.enabled=true
      greeting.crossFadeTo(idle,.2,false)
      greeting=null
    }
    cooldown=Math.max(0,cooldown-dt)
    mixer.update(dt)
  }
}

// One transparent draw for all of a street's lamp halos and tea vapour.
// The emitters stay tied to the actual model positions as the camera orbits.
function atmosphere(points,clock){
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  geometry.setAttribute('source',new T.InstancedBufferAttribute(new Float32Array(points),4))
  geometry.instanceCount=points.length/4
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:clock},
    vertexShader:`
      uniform float time;
      attribute vec4 source;
      varying vec2 edge;
      varying vec4 tint;
      void main(){
        edge=uv*2.-1.;
        vec3 center=source.xyz;
        float size=source.w;
        if(size<0.){
          float t=fract(time*.72-size);
          center.y+=t*.66;
          center.x+=t*(.22*t+.09*sin(time*3.+size*11.));
          center.z+=t*.085*cos(time*4.+size*23.);
          size=.085+.49*t;
          tint=vec4(.76,.82,.91,.22*sin(3.14159*t));
        }else{
          tint=vec4(1.,.27,.025,.26+.022*sin(time*3.4+center.x*2.));
        }
        vec4 p=modelViewMatrix*vec4(center,1.);
        p.xy+=position.xy*size;
        p.z+=min(.22,size*.17);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 edge;
      varying vec4 tint;
      void main(){
        float f=max(0.,1.-length(edge));
        gl_FragColor=vec4(tint.rgb,tint.a*f*f);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.name='Lantern glow and steam'
  return mesh
}

export function placeBazaar(scene,library){
  const clock={value:0}
  const groups=streets.map(({x,z,stalls,cables,gate})=>{
    const street=new T.Group(),provisions=new T.Group(),particles=[],people=[]
    street.name=gate?'Winter bazaar':'New village tea stop'
    street.position.set(x,terrain(x,z),z)
    street.add(provisions)
    const transforms=new Map()
    function add(key,px,pz,yaw=0,depth=1,tint=0xffffff){
      const m=new T.Matrix4().makeRotationY(yaw)
      if(depth!==1)m.scale(new T.Vector3(1,1,depth))
      m.setPosition(px-x,0,pz-z)
      if(!transforms.has(key))transforms.set(key,[])
      transforms.get(key).push({m,tint})
    }
    for(const [px,pz,stock,dye,keeper] of stalls){
      const d=pz<z?1:-1,yaw=d===1?0:Math.PI
      if(keeper)people.push(stallKeeper(street,provisions,library,keeper,px,pz,d))
      add('Counter',px,pz,yaw)
      add('Felt',px,pz,yaw,1,dye)
      add('Embroidery',px,pz,yaw)
      add(stock,px,pz,yaw)
      for(const s of [-1,1])particles.push(px-x+s*1.36,2.04,pz-z+d*1.18,1.26)
      if(stock==='Samovar'){
        for(let i=1;i<=9;i++)particles.push(px-x-.093*d,1.935,pz-z+.76*d,-i/9)
      }
    }
    if(gate){
      add('SnowGate',gate,z,Math.PI/2)
      for(const s of [-1,1])particles.push(gate-x+.283,3.218,s*2.206,1.91)
    }
    for(const [mid,dx] of cables){
      add('Garland',mid,z,Math.atan2(dx,10),Math.hypot(10,dx)/10)
      for(let j=3;j<=23;j+=2){
        const t=j/26
        particles.push(mid-x+dx*(t-.5),3.524-2.52*t*(1-t),10*t-5,.73)
      }
    }
    for(const [key,instances] of transforms){
      const detail=['Samovar','Flatbread','Fruit'].includes(key)
      for(const {geometry,material} of library[key]){
        const batch=new T.InstancedMesh(geometry,material,instances.length)
        batch.name='Bazaar '+key
        instances.forEach(({m,tint},i)=>{
          batch.setMatrixAt(i,m)
          if(key==='Felt')batch.setColorAt(i,new T.Color(tint))
        })
        batch.castShadow=!detail&&!material.emissive.getHex()&&key!=='Garland'
        batch.receiveShadow=true
        batch.computeBoundingSphere()
        const group=detail?provisions:street
        group.add(batch)
      }
    }
    const air=atmosphere(particles,clock)
    street.add(air)
    scene.add(street)
    return {street,provisions,air,people,x,z}
  })
  return (dt,time,player,quality)=>{
    clock.value=time
    for(const {street,provisions,air,people,x,z} of groups){
      const d2=(x-player.x)**2+(z-player.z)**2
      street.visible=d2<175**2
      provisions.visible=d2<(quality==='low'?27:44)**2
      air.visible=d2<48**2
      if(provisions.visible)for(const animate of people)animate(dt,player)
    }
  }
}
