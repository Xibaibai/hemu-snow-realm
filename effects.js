import * as T from 'three'
import {createFrost} from './frost.js'
import {createInferno} from './inferno.js'
import {createTempest} from './tempest.js'
import {createMelee} from './melee.js'
import {createImpacts} from './impact.js'
import {createSeals} from './sigils.js'

const {sin,cos,PI}=Math
const colors={ice:0x51daff,fire:0xff7822,storm:0xbc85ff,heal:0x47ffca,
  hurt:0xff413b,hit:0xffb54c,impact:0xff3370,death:0x91bdff}
const delays={ice:.14,fire:.3,storm:.12}
const vertex=`
  attribute vec3 center;
  attribute vec4 shape,dye;
  varying vec2 v;
  varying vec4 pigment;
  varying float style;
  void main(){
    vec4 p=viewMatrix*vec4(center,1.);
    v=uv*2.-1.;
    vec2 d=v*shape.xy;
    float s=sin(shape.z),c=cos(shape.z);
    p.xy+=mat2(c,s,-s,c)*d;
    pigment=dye;
    pigment.a*=smoothstep(.45,2.85,-p.z);
    style=shape.w;
    gl_Position=projectionMatrix*p;
  }`
const fragment=`
  varying vec2 v;
  varying vec4 pigment;
  varying float style;
  void main(){
    float d=dot(v,v);
    if(d>1.)discard;
    float core=exp(-d*21.);
    float spread=exp(-d*4.6);
    float a=spread;
    if(style>.5){
      vec2 p=abs(v);
      float flare=exp(-min(p.x,p.y)*36.)*pow(1.-d,3.);
      a=style<1.5?(.38*spread+core+flare):pow(1.-d,3.);
    }
    gl_FragColor=vec4(mix(pigment.rgb,vec3(1.),core*.76*min(style,1.)),a*pigment.a);
    #include <colorspace_fragment>
  }`

// One instanced draw for sparks, flashes and the light gathered in the caster's palm.
function sprites(scene){
  const capacity=1728,g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
  const data=new T.InstancedInterleavedBuffer(new Float32Array(capacity*11),11).setUsage(T.DynamicDrawUsage)
  for(const [name,n,i] of [['center',3,0],['shape',4,3],['dye',4,7]]){
    g.setAttribute(name,new T.InterleavedBufferAttribute(data,n,i))
  }
  const mesh=new T.Mesh(g,new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}))
  mesh.renderOrder=34;mesh.frustumCulled=false;mesh.visible=false
  scene.add(mesh)
  const c=new T.Color()
  let count=0
  function add(x,y,z,w,h,angle,color,alpha,style=1){
    if(count===capacity||alpha<.003)return
    c.setHex(color)
    data.array.set([x,y,z,w,h,angle,style,c.r,c.g,c.b,alpha],11*count++)
  }
  function submit(){
    mesh.visible=count>0
    g.instanceCount=count
    if(count){
      data.clearUpdateRanges();data.addUpdateRange(0,count*11);data.needsUpdate=true
    }
    count=0
  }
  return {add,submit}
}
export function createEffects(scene,height,hero){
  const skills={ice:createFrost(scene,height),fire:createInferno(scene,height),storm:createTempest(scene,height)}
  const melee=createMelee(scene,height,hero),seals=createSeals(scene,height),sparks=sprites(scene)
  const impacts=createImpacts(scene,height,sparks)
  const active=[],palm=new T.Vector3()
  function cast(kind,x,y,z,yaw=0,caster=null,element=null){
    if(kind==='dash'||kind.startsWith('slash'))return melee.cast(kind,x,y,z,yaw)
    if(kind==='hit'&&!element&&caster?.action?.startsWith('slash'))return
    if(!Object.hasOwn(colors,kind))return
    const spell=skills[kind]
    if(spell){
      spell.cast(x,y,z,yaw)
      seals.cast(kind,x,z)
      if(caster&&Math.hypot(caster.x-x,caster.z-z)>2.15)seals.cast(kind,caster.x,caster.z,true)
    }else if(kind==='heal'||kind==='impact')seals.cast(kind,x,z)
    const duration={hit:.36,hurt:.37,death:1.08,heal:1.15,impact:.68,ice:1.46,storm:2,fire:1.36}[kind]
    if(active.length===48)active.shift()
    active.push({kind,x,y,z,t:0,duration,color:colors[element]??colors[kind],seed:Math.random()*100})
  }
  function draw({kind:k,x,y,z,t,duration,color:c,seed}){
    const spell=!!skills[k],age=t-(delays[k]||0)
    const death=k==='death',heal=k==='heal',hit=k==='hit'||k==='hurt'
    if(spell&&hero&&t<.54){
      hero.hand.getWorldPosition(palm)
      const strength=sin(PI*Math.min(1,t/.54))
      const {x:a,y:b,z:d}=palm
      sparks.add(a,b,d,.65,.65,0,c,.42*strength,0)
      sparks.add(a,b,d,.57,.33,t*3,c,.84*strength,1)
      for(let i=0;i<12;i++){
        const angle=i*2.4+t*9,r=.14+.23*sin(i+seed)**2
        sparks.add(a+r*cos(angle),b+r*sin(angle),d+r*sin(i),.027,.051,angle,c,.81*strength)
      }
    }
    if(age<0)return
    const u=age/(duration-(delays[k]||0)),fade=(1-u)**2
    const flash=k==='storm'?Math.exp(-(age%.3)*18):Math.exp(-age*16)
    if(hit){
      sparks.add(x,y+.91,z,.93,.94,0,c,.58*fade,0)
      sparks.add(x,y+.91,z,1.68,.87,.55+sin(seed),c,.95*fade)
    }else if(spell){
      sparks.add(x,y+1,z,3.35,2.3,0,c,.38*flash,0)
    }
    const n=hit?22:spell?84:52
    for(let i=0;i<n;i++){
      const f=i*2.39996+seed
      const s=.5+.5*sin(f*18.2),r=.5+.5*cos(f*2.17)
      const p=Math.min(1,u*(1+.75*s))
      if(p>=1)continue
      const a=f+(heal||death?3*p:.16*p)
      const d=heal?.62-.33*p:death?.29+r*p:hit?(1-Math.exp(-p*3))*(.28+1.66*r):Math.sqrt(p)*(.8+r)*(k==='storm'?7.9:k==='impact'?3:4.28)
      const h=heal||death?.18+p*(1.4+1.54*r):hit?.87+sin(a)*d-.49*p*p:.17+p*(1-p)*(1.8+13.7*s)
      const w=(.025+.068*r)*(1-p*.8)
      sparks.add(x+cos(a)*d,y+h,z+sin(f*3.79)*d,w*(hit?3.2:1),w*(hit?.3:1.57),a,c,(1-p)*.94,i%5?2:1)
    }
  }
  const layers=[...Object.values(skills),melee,seals,impacts]
  function update(dt,time,camera,quality){
    for(const layer of layers)layer.update(dt,time,camera,quality)
    for(let i=active.length-1;i>=0;i--){
      const e=active[i]
      e.t+=dt
      if(e.t>=e.duration)active.splice(i,1)
      else draw(e)
    }
    sparks.submit()
  }
  return {cast,update,impact:impacts.impact}
}
