import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import dressingURL from './assets/dressing.glb'
import {crystals, fences, height, lake, randomSeed, road, shore, terrain, inPlaza, trailDistance} from './land.js'

const names=['FencePost','FenceRail','FenceBrace','Drift','Reeds','Rowan','Cask','LogStack','Sledge','FrostHeart']

export async function loadDressing(){
  const {scene}=await new GLTFLoader().loadAsync(dressingURL)
  scene.updateMatrixWorld(true)
  const models={}
  for(const name of names){
    const root=scene.getObjectByName(name)
    const parts=[]
    root?.traverse(o=>{
      if(!o.isMesh)return
      const geometry=o.geometry.applyMatrix4(o.matrixWorld)
      const material=o.material
      if(material.map)material.map.anisotropy=4
      if(name!=='Reeds'&&name!=='Rowan')material.side=T.FrontSide
      parts.push({geometry,material})
    })
    if(!parts.length)throw Error('Missing dressing model '+name)
    models[name]=parts
  }
  return models
}

function batch(scene,name,part,count,shadows){
  const mesh=new T.InstancedMesh(part.geometry,part.material,count)
  mesh.name=name
  mesh.castShadow=shadows
  mesh.receiveShadow=true
  scene.add(mesh)
  return mesh
}

export function placeDressing(scene,models){
  const rng=randomSeed(456123),tau=2*Math.PI
  const items=new Map(),frame=new T.Object3D(),normal=new T.Vector3(),up=new T.Vector3(0,1,0)
  function record(name){
    frame.updateMatrix()
    if(!items.has(name))items.set(name,[])
    items.get(name).push(frame.matrix.clone())
  }
  function set(name,x,z,yaw=0,size=1,tilt=false,raise=0){
    if(name==='Drift'&&crystals.some(c=>(c.x-x)**2+(c.z-z)**2<1.3))size*=.53
    frame.position.set(x,terrain(x,z)+raise,z)
    frame.rotation.set(0,yaw,0)
    frame.scale.setScalar(size)
    if(tilt){
      // Fit both runners to the local snow slope without tilting the fence posts.
      normal.set(terrain(x-.64,z)-terrain(x+.64,z),1.28,terrain(x,z-.64)-terrain(x,z+.64)).normalize()
      frame.quaternion.setFromUnitVectors(up,normal)
      frame.rotateY(yaw)
    }
    record(name)
  }

  // Local X is a 2.4 m span. Shearing that axis keeps the two rail heights
  // exactly aligned to the lashings on both posts, including on steep banks.
  const posts=new Set()
  for(const [x1,z1,x2,z2] of fences){
    // Match the post contact shadows baked by valley.js.
    const count=Math.ceil(Math.hypot(x2-x1,z2-z1)/2.75)
    const dx=(x2-x1)/count,dz=(z2-z1)/count
    const yaw=Math.atan2(-dz,dx)
    for(let i=0;i<=count;i++){
      const x=x1+dx*i,z=z1+dz*i,y=terrain(x,z)
      const key=Math.round(100*x)+','+Math.round(100*z)
      if(!posts.has(key)){
        posts.add(key)
        set('FencePost',x,z,yaw+rng()*.3)
      }
      if(i===count)continue
      const dy=terrain(x+dx,z+dz)-y
      const span=new T.Matrix4().makeRotationY(yaw)
      span.elements[0]=dx/2.4
      span.elements[1]=dy/2.4
      span.elements[2]=dz/2.4
      span.setPosition(x+dx*.5,y+dy*.5,z+dz*.5)
      for(const name of ['FenceRail','FenceBrace']){
        if(name==='FenceBrace'&&i%3===1)continue
        if(!items.has(name))items.set(name,[])
        items.get(name).push(span)
      }
      const u=i+rng()
      set('Drift',x1+dx*u,z1+dz*u,yaw+.45*rng(),.59+rng()*.54,true,-.034)
      if(rng()<.31)set('Rowan',x+.62*Math.sin(yaw),z+.62*Math.cos(yaw),rng()*tau,.61+.6*rng())
    }
  }

  // Leave the walking lane free between two groups of stored winter supplies.
  for(const [x,z,size] of [[-3.68,51.2,1.02],[-3.57,52,.79],[-3.67,50.48,.67],
    [5.52,35.7,.83],[-7.56,16,.91],[7.41,-3.89,.97],[7.67,-3.11,.69]]){
    set('Cask',x,z,rng()*tau,size)
  }
  set('Sledge',4.15,49.9,-1.41,.98,true,-.044)
  set('LogStack',4.35,46.95,-1.35,.94,true)
  set('LogStack',-3.67,49.38,1.52,.72,true)
  set('LogStack',-6.28,32.97,1.27,.91,true)
  set('LogStack',7.19,-20.03,-.46,.96,true)
  set('Sledge',-6.72,-4.62,-.07,.85,true)
  set('Sledge',-27.33,-7.11,.11,1,true)

  for(const [x,z,s] of [[-3.71,53.36,1.09],[-3.56,47.32,.87],[3.91,52.13,.91],
    [4.22,45.51,1.31],[-5.18,36.04,.93],[6.41,27,1.17],[-4.16,17.57,1.21]]){
    set('Rowan',x,z,rng()*tau,s)
    set('Drift',x,z,rng()*tau,s*.68,true,-.066)
  }
  for(const [x,z,s] of [[-2.94,53.41,.76],[-2.71,53.63,.51],[-3.07,54.76,1.05],
    [3.52,53.87,.91],[3.74,53.47,.67],[3.22,51.66,.55]]){
    set('Reeds',x,z,z*2.4,s)
  }
  for(let i=0;i<184;i++){
    const z=-39+rng()*111
    const side=i%2?1:-1,x=road(z)+side*(2.47+rng()**1.7*3.55)
    if(shore(x,z)<9)continue
    if(i%6===0)set('Drift',x+side*.7,z,rng()*tau,.49+rng()*.64,true,-.073)
    else set('Reeds',x,z,rng()*tau,.46+rng()*.73)
  }
  for(let i=0;i<640;i++){
    const x=rng()*298-149,z=rng()*304-149
    if(Math.abs(x-road(z))<3.75||shore(x,z)<9||lake(x,z)<18||inPlaza(x,z)||trailDistance(x,z)<2)continue
    set(i%8?'Reeds':'Rowan',x,z,rng()*tau,.59+.81*rng())
  }

  // One draw per model. Compact the nearby instances only after moving a
  // few metres to skip distant foliage without rebuilding buffers every frame.
  const local=[]
  const distance={Reeds:35,Rowan:52,Drift:64,FencePost:99,FenceRail:99,FenceBrace:99}
  for(const [name,transforms] of items)for(const part of models[name]){
    const mesh=batch(scene,name,part,transforms.length,name!=='Reeds')
    if(distance[name])local.push({mesh,transforms,range:distance[name]})
    else {
      transforms.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
      mesh.computeBoundingSphere()
    }
  }
  let lastX=Infinity,lastZ=Infinity
  function refresh(player){
    const {x,z}=player
    if((x-lastX)**2+(z-lastZ)**2<6.25)return
    lastX=x;lastZ=z
    for(const {mesh,transforms,range} of local){
      let n=0
      for(const matrix of transforms){
        const e=matrix.elements
        if((x-e[12])**2+(z-e[14])**2<range*range)mesh.setMatrixAt(n++,matrix)
      }
      mesh.count=n
      mesh.visible=n>0
      mesh.instanceMatrix.needsUpdate=true
      if(n)mesh.computeBoundingSphere()
    }
  }
  refresh({x:0,z:54})
  const gems=models.FrostHeart.map(part=>{
    const mesh=batch(scene,'FrostHeart',part,crystals.length,false)
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    return mesh
  })
  const bases=crystals.map(({x,z})=>height(x,z)+1)
  frame.scale.setScalar(1)
  return (time,taken,player)=>{
    if(player)refresh(player)
    let n=0
    for(let i=0;i<crystals.length;i++){
      if(taken.has(i))continue
      const {x,z}=crystals[i]
      frame.position.set(x,bases[i]+.19*Math.sin(time*2.65+i),z)
      frame.rotation.set(0,time*1.7+i,0)
      frame.updateMatrix()
      for(const mesh of gems)mesh.setMatrixAt(n,frame.matrix)
      n++
    }
    for(const mesh of gems){
      mesh.count=n
      mesh.instanceMatrix.needsUpdate=true
    }
  }
}
