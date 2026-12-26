import * as T from 'three'
import {sky} from '../sky.js'
import {randomSeed, smooth, clamp} from '../land.js'
import {createWoodland} from '../woodland.js'
import {loadCabins,loadProps,loadBoulders} from '../cabins.js'
import {loadDressing} from '../dressing.js'
import snowColor from './snow02-color.jpg'
import snowDepth from './snow02-height.jpg'
import snowRough from './snow02-rough.jpg'
import snowAO from './snow02-ao.jpg'
import barkColor from './timber-color.jpg'
import barkNormal from './timber-normal.jpg'

const {sin,cos,exp,abs,PI,pow}=Math
const rng=randomSeed(90129),rand=(lo,hi)=>lo+rng()*(hi-lo)
export const vec=(...a)=>new T.Vector3(...a)
export const lane=z=>.9*sin(z*.16)-.7*sin(z*.055)
export const bound=z=>4.05+smooth(5,19,-z)*3.55
export function ground(x,z){
 const a=abs(x-lane(z)),edge=smooth(2.1,6,a)
 const ruts=exp(-((a-1.08)**2)*31)+.31*exp(-((a-.85)**2)*56)
 return z*.053+.23*sin(z*.13)+.045*cos(x*1.37+z*.52)+.016*sin(3*x+z*.12)
  -.042*ruts+.023*sin(x*2.3+z*.68)*sin(.78*z+.7*x)
  +edge*(.62+.21*sin(z*.52+x*.7)+.17*cos(1.4*x-z*.36))*(1-.79*smooth(2,8,-z))
  +smooth(12,56,a)*(9+3.4*sin(z*.044+x*.055)+2.7*sin(z*.092-x*.26))
  +smooth(49,105,-z)*(9+3*sin(x*.14)+1.7*cos(z*.16))
 }
function brush(stops){
 const c=document.createElement('canvas');c.width=c.height=128
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [p,a] of stops)g.addColorStop(p,'rgba(255,255,255,'+a+')')
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 return new T.CanvasTexture(c)
}
export const spot=brush([[0,1],[.2,.66],[.44,.26],[.74,.06],[1,0]])
const puff=brush([[0,.9],[.3,.78],[.65,.37],[1,0]])
export function aura(scene,color,size,opacity,x=0,y=0,z=0){
 const s=new T.Sprite(new T.SpriteMaterial({map:spot,color,opacity,depthWrite:false,transparent:true,blending:T.AdditiveBlending,fog:false}))
 s.position.set(x,y,z);s.scale.setScalar(size);s.renderOrder=4;scene.add(s);return s
}
export function blot(scene,wide,long,color=0x182443,alpha=.72){
 const m=new T.Mesh(new T.PlaneGeometry(wide,long),new T.MeshBasicMaterial({color,opacity:alpha,map:puff,transparent:true,depthWrite:false}))
 m.rotation.x=-PI/2;m.renderOrder=1;scene.add(m);return m
}
export function rest(mesh,x,z,extra=.035){
 mesh.position.set(x,ground(x,z)+extra,z)
 mesh.rotation.order='YXZ';mesh.rotation.y=0;mesh.rotation.x=-PI/2+Math.atan((ground(x,z-.12)-ground(x,z+.12))/.24)
 mesh.rotation.z=0;mesh.rotateOnWorldAxis(vec(0,0,1),Math.atan((ground(x+.12,z)-ground(x-.12,z))/.24))
}
function horizon(scene){
 const shell=sky(scene)
 shell.material.fragmentShader=`
 varying vec3 direction;
 uniform sampler2D mountains,wind;
 uniform float time;
 float n(vec2 p){return texture2D(wind,p).r;}
 void main(){
 vec3 ray=normalize(direction);
 float az=atan(ray.x,-ray.z), h=asin(ray.y);
 vec3 sun=normalize(vec3(-.355,.194,-1.));
 float r=distance(ray,sun),glow=exp(-r*r*6.);
 vec3 c=mix(vec3(.94,.68,.56),vec3(.40,.49,.673),smoothstep(.01,.37,h));
 c=mix(c,vec3(.075,.157,.31),smoothstep(.19,.74,h));
 vec2 p=ray.xz/max(.08,h)*vec2(.015,.049)+time*.00021;
 float cloud=.48*n(p)+.26*n(2.2*p)+.15*n(4.4*p)+.08*n(9.*p)+.03*n(22.*p);
 c+=vec3(.42,.28,.12)*glow+vec3(.14,.115,.10)*smoothstep(.39,.74,cloud);
 c+=smoothstep(.993,1.,n(ray.xz*.9/max(.2,ray.y)))*smoothstep(.31,.58,h)*.65;
 if(h<.44){
   float u=fract(az/6.283185+.625)*4.;
   vec4 rock=texture2D(mountains,vec2(fract(u),(floor(u)+clamp(h*3.72,.002,.998))*.25));
   float light=smoothstep(.53,1.,rock.r);
   vec3 snow=rock.rgb*vec3(.65,.70,.79)+vec3(.017,.008,.03);
   snow+=vec3(.44,.135,.037)*light*smoothstep(.08,.29,h);
   snow+=glow*vec3(.28,.125,.05);
   c=mix(c,snow,rock.a);
 }
 float valley=smoothstep(-.008,.157,h-.028*(cloud-.5));
 c=mix(vec3(.58,.661,.785)+glow*vec3(.26,.093,.01),c,valley);
 c+=vec3(1.,.59,.22)*(.18*exp(-5.*r)+.7*exp(-26.*r));
 c+=vec3(.99,.86,.6)*(1.-smoothstep(.015,.018,r));
 gl_FragColor=vec4(c,1.);
 }`
 return shell
}
function layer(scene,parts,instances,shadow=true){
 if(!instances.length)return
 for(const {geometry,material,matrix} of parts){
 const m=new T.InstancedMesh(geometry,material,instances.length)
 const a=new T.Matrix4()
 instances.forEach((item,i)=>m.setMatrixAt(i,matrix?a.multiplyMatrices(item,matrix):item))
 m.castShadow=shadow;m.receiveShadow=true;m.computeBoundingSphere();scene.add(m)
 }
}
export async function valley(scene){
 const tl=new T.TextureLoader()
 const [cabins,props,rocks,models,map,heightMap,rough,ao,wood,grain]=await Promise.all([loadCabins(),loadProps(),loadBoulders(),loadDressing(),...[snowColor,snowDepth,snowRough,snowAO,barkColor,barkNormal].map(src=>tl.loadAsync(src))])
 const dome=horizon(scene)
 const clearance={value:3}
 scene.fog=new T.FogExp2(0x9caecf,.0187)
 const ambient=new T.HemisphereLight(0xb6cfff,0x777392,1.76)
 const sun=new T.DirectionalLight(0xffc69b,2.3)
 sun.castShadow=true;sun.shadow.mapSize.set(1536,1536)
 Object.assign(sun.shadow.camera,{top:22,bottom:-22,left:-25,right:25,near:1,far:104})
 sun.shadow.normalBias=.027;sun.shadow.bias=-.00026
 scene.add(ambient,sun,sun.target)
 const key=new T.DirectionalLight(0xa5caff,.57);key.position.set(8,7,8);scene.add(key)
 const fires=Array.from({length:3},()=>{const l=new T.PointLight(0xff893a,11,7,1.75);scene.add(l);return l})
 const snow=new T.PlaneGeometry(142,162,176,316);snow.rotateX(-PI/2);snow.translate(0,0,-22)
 const a=snow.attributes.position,colors=[]
 const lamps=[],chimneys=[],trees=[],stuff={},homes=[],bulbs=[],allRocks=[[],[],[]],occlude=[]
 const mat=(x,y,z,yaw=0,s=1,sy=s,sz=s)=>new T.Matrix4().compose(vec(x,y,z),new T.Quaternion().setFromAxisAngle(vec(0,1,0),yaw),vec(s,sy,sz))
 function decor(name,x,z,yaw=0,s=1,dy=0){(stuff[name]??=[]).push(mat(x,ground(x,z)+dy,z,yaw,s))}
 function cabin(x,z,yaw,s,depth){
   const y=ground(x,z)-.24,frame=mat(x,y,z,yaw,s,s,s*depth)
   homes.push(frame);occlude.push([x,z,7*s,.62])
   const local=(a,b,c)=>vec(a,b,c).applyMatrix4(frame)
   chimneys.push(local(1.82,6.35,-.84))
   for(const dx of [-2.28,2.28,0]){
     const p=local(dx,dx?1.62:3.97,3.59)
     const bulb=aura(scene,0xff8d33,dx?3.8:2.5,dx?.43:.34,...p.toArray())
     bulbs.push(bulb)
   }
   for(const d of [-1,1]){
     const w=local(d*4.55,1.55,1.32)
     bulbs.push(aura(scene,0xff9d44,3,.38,...w.toArray()))
   }
 }
 cabin(-10.1,13,.66,.91,1.1);cabin(10.2,5,-.54,1.04,.86);cabin(-13,-9,1.17,.85,1)
 cabin(15.1,-20,-.7,1.15,1.23);cabin(-12.5,-33,.25,1,1.26);cabin(8.8,-44,.42,.74,.94)
 cabin(-24,4,.4,1.23,1);cabin(23.1,-7,-.15,.92,1.5);cabin(-8.6,-55,.38,.86,1);cabin(19,-52,.3,.9,1)
 for(const tex of [wood,grain]){
   tex.flipY=false;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
 }
 wood.colorSpace=T.SRGBColorSpace
 for(const part of cabins){
   const m=part.material
   if(m.name.startsWith('07')){m.color.set(0xff9c4a);m.emissive.set(0xff9a40);m.emissiveIntensity=1.8}
   if(m.name.startsWith('01')){
     // The logs unwrap lengthwise along U, while the grain runs along V.
     const uv=part.geometry.attributes.uv
     for(let i=0;i<uv.count;i++)uv.setXY(i,.43*uv.getY(i),1.12*uv.getX(i))
     m.map=wood;m.normalMap=grain;m.normalScale.set(.66,-.66);m.color.set(0xe59d6c)
     m.roughnessMap=null;m.roughness=.84
   }
   if(m.name.startsWith('02'))m.color.multiplyScalar(.64)
 }
 layer(scene,cabins,homes)
 const posts=[]
 for(const [s,z] of [[-1,19.3],[1,16],[-1,5],[1,-4],[-1,-16],[1,-27],[-1,-39],[1,-53]]){
   const x=lane(z)+s*(bound(z)+.56),y=ground(x,z)
   posts.push(mat(x,y,z,s===1?0:PI,.94))
   const f=vec(x-s*.98,y+2.47,z+.09);lamps.push(f)
   bulbs.push(aura(scene,0xff7229,4.4,.83,...f.toArray()),aura(scene,0xffbe53,1.42,.65,...f.toArray()))
   decor('Rowan',x+s*1.05,z-.25,.43,1.2);decor('Drift',x,z,.43,1.23,-.08)
 }
 for(const {material:m} of props.lantern)if(m.name==='Glowing red silk'){
   m.color.set(0xd44d24);m.emissive.set(0xff5125);m.emissiveIntensity=1.19
 }
 layer(scene,props.lantern,posts)
 function fence(side,begin,end){
   const count=Math.ceil((end-begin)/2.4)
   let prev
   for(let i=0;i<=count;i++){
    const z=begin+(end-begin)*i/count,x=lane(z)+side*(bound(z)+.47+.09*sin(i)),p=vec(x,ground(x,z)-.12,z)
    decor('FencePost',x,z,1.59+rand(-.13,.13),1,-.12)
    if(prev){
      const d=p.clone().sub(prev),m=mat(...prev.clone().lerp(p,.5).toArray(),Math.atan2(-d.z,d.x))
      m.elements[0]=d.x/2.4;m.elements[1]=d.y/2.4;m.elements[2]=d.z/2.4
      ;(stuff.FenceRail??=[]).push(m)
      if(i%3===0)(stuff.FenceBrace??=[]).push(m)
    }prev=p
   }
 }
 fence(1,9,29);fence(-1,15,31);fence(-1,-4,8);fence(1,-15,1);fence(-1,-28,-15);fence(1,-44,-26)
 for(const [n,x,z,s] of [['LogStack',-6.1,9,1.16],['Sledge',4.8,7.4,1.24],['Cask',-5.5,10,1.04],['LogStack',9.8,-28,1.13],['Cask',-9,-30,1.3],['Sledge',-7.9,-4,.95]]){
    decor(n,x,z,-.9,s,-.12);occlude.push([x,z,1.9,.46])
 }
 for(let i=0;i<300;i++){
  const z=rand(-51,30),x=lane(z)+(rng()>.5?1:-1)*(bound(z)+rand(-.36,5.8))
  const n=i%13===0?'Rowan':i%3?'Reeds':'Drift'
  decor(n,x,z,rand(-PI,PI),rand(.54,1.45),n==='Drift'?-.23:-.09)
 }
 for(let i=0;i<50;i++){
  const z=rand(-56,30),x=lane(z)+(rng()>.5?1:-1)*(bound(z)+rand(.65,14)),s=rand(.45,1.65)
  allRocks[i%3].push(mat(x,ground(x,z)-.35*s,z,rng()*6,s));occlude.push([x,z,1.8*s,.42])
 }
 for(const [n,v] of Object.entries(stuff))layer(scene,models[n],v,n!=='Drift')
 rocks.forEach((parts,i)=>layer(scene,parts,allRocks[i]))
 function tree(x,z,h,type){
   const y=ground(x,z);trees.push({x,z,y,h,type})
   if(abs(x)<15&&z>-48)occlude.push([x,z,type?2.3:3.7,.42])
 }
 for(let i=0;i<465;i++){
   const z=rand(-95,54),x=rand(-61,61),d=abs(x)
   if(d<12&&z>-51&&z<32||d<4&&z<-51||homes.some(m=>Math.hypot(m.elements[12]-x,m.elements[14]-z)<6))continue
   tree(x,z,rand(5,16.8),+(rng()<.12))
 }
 for(const [x,z,h,b] of [[-6.7,19,12,1],[6.8,21,11,0],[7,17,8,1],[-6,3,10.4,1],[-7,1,12.4,0],[7.7,-4.5,16,0],[6,-5,8,1],[-9,-19,11,0],[10,-11,13,1],[9.8,-33,13,0],[-8,-42,15,1],[-5,-47,9,0],[7,-51,9,0],[-6,24,9,0],[-8,6,15,0]])tree(x,z,h,b)
 const woods=createWoodland(scene,null,trees)
 // Cut away only objects in the foreground that obstruct the duel.
 const mats=new Set(scene.children.filter(o=>o.isInstancedMesh).map(o=>o.material))
 for(const material of mats){
   material.onBeforeCompile=s=>{
     s.uniforms.clearance=clearance
     s.fragmentShader='uniform float clearance;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(vViewPosition.z<clearance){
        float aperture=mix(.83,.31,smoothstep(1.,clearance,vViewPosition.z));
        float f=smoothstep(aperture,aperture+.075,length(vViewPosition.xy)/(1.+vViewPosition.z));
        f=max(f,smoothstep(clearance-.36,clearance,vViewPosition.z));
        if(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>=f) discard;
      }`)
   }
 }
 // AO and reflected lantern light are baked into the terrain, independent of live shadows.
 for(let i=0;i<a.count;i++){
   const u=a.getX(i)/71,v=(a.getZ(i)+6)/97
   const x=71*u*(.32+.68*u*u),z=-6+97*v*(.60+.4*Math.abs(v))
   const d=abs(x-lane(z)),y=ground(x,z)
   a.setXYZ(i,x,y,z)
   snow.attributes.uv.setXY(i,x/142,-z/162)
   let shade=.945+.039*sin(.66*x+z*.52)+.025*cos(z*3.21-x*.15)
   shade*=1-.16*exp(-((d-1.08)**2)*39)-.12*exp(-((d-3.6)**2)*2)
   for(const [u,v,r,t] of occlude){
    const f=((x-u)**2+(z-v)**2)/(r*r)
    if(f<2.8)shade*=1-t*exp(-1.65*f)
   }
   let warm=0
   for(const p of lamps)warm+=.36*exp(-.16*((x-p.x)**2+(z-p.z)**2))
   colors.push(shade*.91+warm,shade*.99+.24*warm,shade*1.08-.21*warm)
 }
 snow.computeVertexNormals()
 snow.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 for(const tex of [map,heightMap,rough,ao]){
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.repeat.set(142/3.45,162/3.45)
 }
 map.colorSpace=T.SRGBColorSpace
 const snowMat=new T.MeshStandardMaterial({map,bumpMap:heightMap,bumpScale:.025,roughnessMap:rough,roughness:.98,aoMap:ao,aoMapIntensity:.27,emissive:0x283554,vertexColors:true})
 snowMat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
    'diffuseColor.rgb *= mix(vec3(.97), texture2D(map,vMapUv).rgb, .40);')
 }
 const ice=new T.Mesh(snow,snowMat);ice.receiveShadow=true;scene.add(ice)
 const smoke=[]
 const smokeMat=new T.SpriteMaterial({map:puff,transparent:true,depthWrite:false,color:0xc4c6d9})
 for(const c of chimneys)for(let i=0;i<10;i++){
   const t=new T.Sprite(smokeMat.clone());scene.add(t);smoke.push({c,t,offset:i*.1,angle:rng()*6})
 }
 const powder=new T.BufferGeometry(),v=new Float32Array(1950*3)
 for(let i=0;i<v.length;i+=3){v[i]=rand(-17,17);v[i+1]=rand(0,17);v[i+2]=rand(-28,8)}
 powder.setAttribute('position',new T.BufferAttribute(v,3))
 const flakes=new T.Points(powder,new T.PointsMaterial({color:0xfff9ed,map:puff,size:.057,opacity:.83,transparent:true,depthWrite:false}))
 flakes.frustumCulled=false;scene.add(flakes)
 return (cam,t,dt,p,low)=>{
   dome.position.copy(cam.position);dome.material.uniforms.time.value=t
   sun.target.position.set(0,0,p.z-7)
   sun.position.copy(sun.target.position).add(vec(-25,16,-32))
   cam.updateMatrixWorld();woods(cam,t,'low',p)
   clearance.value=Math.max(1.5,cam.position.distanceTo(vec(p.x,p.y+1,p.z))-.35)
   for(const bulb of bulbs)bulb.visible=bulb.position.distanceTo(cam.position)>clearance.value*.88
   for(const {t:s,c,offset,angle} of smoke){
    const u=(t*.095+offset)%1
    s.position.copy(c);s.position.x+=u*(u*7+.44*sin(angle+u*8));s.position.y+=u*6;s.position.z+=.51*u*sin(angle+u)
    s.scale.set(1.1+5*u,1.3+2.5*u,1);s.material.opacity=.215*pow(1-u,.85)*smooth(0,.09,u)
   }
   lamps.sort((a,b)=>abs(p.z-a.z)-abs(p.z-b.z))
   fires.forEach((f,i)=>{f.position.copy(lamps[i]);f.intensity=16+1.1*sin(t*1.8+i)})
   flakes.position.set(0,p.y-1,p.z)
   for(let i=0;i<v.length;i+=3){
    v[i]+=dt*(.53+.27*sin(t+v[i+2]));v[i+1]-=dt*(.58+.34*cos(i))
    if(v[i+1]<0)v[i+1]+=17
    if(v[i]>17)v[i]-=34
   }
   powder.attributes.position.needsUpdate=true
 }
}
