import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {atmosphere,enhanceSky,detailMaterial} from 'game-sky'
const scene=new T.Scene(),cam=new T.PerspectiveCamera(51,1,.1,530),r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
document.body.append(r.domElement)
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
const orbit=new OrbitControls(cam,r.domElement);orbit.maxPolarAngle=1.61;orbit.maxDistance=90
const panorama=new T.TextureLoader().load(skyURL,()=>draw())
panorama.colorSpace=T.SRGBColorSpace;panorama.wrapS=T.RepeatWrapping;panorama.repeat.x=2
const sky=new T.Mesh(new T.CylinderGeometry(258,258,209,96,1,true),new T.MeshBasicMaterial({map:panorama,side:T.BackSide,fog:false,depthWrite:false}))
sky.renderOrder=-5;scene.add(sky);enhanceSky(sky)
scene.background=new T.Color(0x92b6d9);scene.fog=new T.FogExp2(0xc0d2e4,.0098)
const sun=new T.DirectionalLight(0xffdfb4,3.18)
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:.5,far:154})
sun.shadow.normalBias=.027;sun.shadow.bias=-.00021
scene.add(sun,sun.target,new T.HemisphereLight(0xaccdff,0xb9a6a2,1.65))
const offset=new T.Vector3(48,44,31);atmosphere.sun.value.copy(offset).normalize()
const mats={}
function material(name,m){
 const layer=m.name==='Light'?'light':name.startsWith('stream')?'water':name.startsWith('ice')?'ice':'base'
 if(mats[layer])return mats[layer]
 if(layer==='light'){
  m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  m.onBeforeCompile=s=>{
   s.vertexShader='varying float H;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nH=position.y;')
   s.fragmentShader='varying float H;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(vec3(1.,.71,.31),vec3(.34,.13,.055),smoothstep(.8,2.6,mod(H,3.3)));')
  }
 }else if(layer==='water'){
  m=new T.MeshStandardMaterial({color:0x36889b,roughness:.24,side:T.DoubleSide})
  m.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 P;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nP=position;')
   s.fragmentShader='varying vec3 P;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec2 uv=P.xz;
   float sw=sin(uv.x*2.6+uv.y*.72)*.31+.23*cos(uv.y*1.6-uv.x*1.3);
   float w=(sin(14.*(uv.y+sw)+3.*sin(uv.x*4.1+uv.y))+.52*cos(uv.y*38.+uv.x*4.+sw*16.))*(1.-smoothstep(.045,.24,fwidth(P.z)));
   normal=normalize(normal+vec3(.059*w,.02*sin(P.x*9.),.04*w));
   float refl=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.79,.88),.56*refl+.078*w+.095*sw);`)
  }
 }else if(layer==='ice'){m=m.clone();m.roughness=.26;m.transparent=true;m.opacity=.86}
 else {m=m.clone();detailMaterial(m)}
 return mats[layer]=m
}
const loader=new GLTFLoader(),assets={},pool=[],buttons=[...document.querySelectorAll('button')],selector=document.querySelector('select')
const views=[[[0,2.25,19],[0,3.1,-7],49],[[27.9,1.9,8],[30,.6,-10],54],[[36,2.2,12],[38,3.8,-8],59],[[1,2.5,-3],[-11,2.5,-12],44],[[-4,3.25,10],[11,4.15,1],46],[[4,2.1,15],[-11,2.5,5],40],[[22,26,34],[6,0,-6],49]]
const solo=new T.Group();scene.add(solo)
const frustum=new T.Frustum(),matrixVP=new T.Matrix4(),bound=new T.Sphere()
function draw(){
 sky.position.set(cam.position.x,54,cam.position.z)
 sun.target.position.copy(orbit.target);sun.position.copy(orbit.target).add(offset)
 const single=!!selector.value
 cam.updateMatrixWorld()
 frustum.setFromProjectionMatrix(matrixVP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
 for(const obj of pool){
  obj.visible=!single
  if(single)continue
  let n=0
  for(const item of obj.userData.items){
   const d=cam.position.distanceTo(item.p)
   const lod=item.fixed?0:d<item.near?0:d<item.far?1:2
   if(obj.userData.level!==lod)continue
   bound.copy(item.bounds)
   if(lod<2)bound.radius+=8
   if(item.fixed||(d<127&&frustum.intersectsSphere(bound)))obj.setMatrixAt(n++,item.matrix)
  }
  obj.count=n;obj.visible=n>0;obj.instanceMatrix.needsUpdate=true
 }
 r.render(scene,cam)
 document.querySelector('#stats').textContent=r.info.render.triangles.toLocaleString('zh-CN')+' 三角面 · '+r.info.render.calls+' 次绘制'
}
function aim(p,q,f){cam.position.set(...p);orbit.target.set(...q);cam.fov=f;cam.updateProjectionMatrix();orbit.update();draw()}
function view(i){selector.value='';solo.clear();aim(...views[i]);buttons.forEach((b,j)=>b.classList.toggle('active',i===j))}
function resize(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();r.setSize(innerWidth,innerHeight);draw()}
const names={birch:'白桦',pine:'雪松',snag:'枯树',fallen:'倒木',rock:'覆雪岩石',drift:'雪堆',fence:'木栅栏',ice:'岸冰',inn:'民宿',shop:'商铺',cabin:'木屋'}
Promise.all(files.map(async s=>{
 const bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 const gltf=await loader.parseAsync(bytes.buffer,'')
 for(const o of gltf.scene.children){
  assets[o.name]=o
  o.traverse(m=>{if(m.isMesh)m.material=material(o.name,m.material)})
 }
})).then(()=>{
 const placements={}
 for(let [name,x,y,z,a,s] of plan){
  const p=new T.Vector3(x,z,-y),matrix=new T.Matrix4().makeRotationY(a).scale(new T.Vector3(s,s,s)).setPosition(p)
  const bounds=new T.Box3().setFromObject(assets[name+'_L0']).getBoundingSphere(new T.Sphere()).applyMatrix4(matrix)
  const building=['cabin','inn','shop'].includes(name)
  ;(placements[name]??=[]).push({matrix,p,bounds,fixed:['valley','stream'].includes(name),near:building?27:19,far:building?67:49})
 }
 for(const key of Object.keys(assets).filter(k=>k.endsWith('_L0')).sort()){
  const name=key.slice(0,-3),items=placements[name]||[]
  if(!['valley','stream'].includes(name))selector.add(new Option(name.replace(/^[a-z]+/,s=>names[s]),name))
  if(items.length)for(let level=0;level<3;level++)assets[name+'_L'+level].traverse(m=>{
   if(!m.isMesh)return
   const inst=new T.InstancedMesh(m.geometry,m.material,items.length)
   inst.userData={level,items};inst.frustumCulled=false
   inst.castShadow=level<2&&!items[0].fixed;inst.receiveShadow=true;pool.push(inst);scene.add(inst)
  })
 }
 selector.onchange=()=>{
  if(!selector.value)return view(0)
  solo.clear();buttons.forEach(b=>b.classList.remove('active'))
  const o=assets[selector.value+'_L0'].clone();solo.add(o)
  const box=new T.Box3().setFromObject(o),center=box.getCenter(new T.Vector3()),s=box.getSize(new T.Vector3()).length()
  const plane=new T.Mesh(new T.PlaneGeometry(150,150),new T.MeshStandardMaterial({color:0xdfeaf9}))
  plane.rotation.x=-Math.PI/2;plane.position.y=box.min.y+.01;plane.receiveShadow=true
  solo.add(plane);o.traverse(m=>{m.castShadow=true;m.receiveShadow=true})
  aim(center.clone().add(new T.Vector3(.52,.28,1.11).multiplyScalar(s)).toArray(),center.toArray(),48)
 }
 buttons.forEach((b,j)=>b.onclick=()=>view(j));onresize=resize;orbit.addEventListener('change',draw);resize();view(0);document.body.dataset.ready='1'
})
