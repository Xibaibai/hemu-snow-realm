import * as T from 'three'
import {shore} from './land.js'

const {sin,cos,PI}=Math
const clamp=t=>Math.min(1,Math.max(0,t))
const impact=.30

// Three decorrelated periodic fields. Precompute the small volume once so that
// each ray sample can warp the flow without evaluating noise octaves in GLSL.
function turbulence(){
  const n=64, field=new Float32Array(n*n*n)
  let state=13231
  const random=()=> (state=state*16807%2147483647)/2147483647
  for(let m=4;m<=n;m*=2){
    const grid=Float32Array.from({length:m**3},()=>random()-.5)
    const weight=(4/m)**.72
    const lo=new Uint8Array(n),hi=new Uint8Array(n),mix=new Float32Array(n)
    for(let i=0;i<n;i++){
      const f=i*m/n,l=Math.floor(f),d=f-l
      lo[i]=l;hi[i]=(l+1)%m;mix[i]=d*d*(3-2*d)
    }
    let k=0
    for(let z=0;z<n;z++){
      const a=lo[z],b=hi[z],w=mix[z]
      for(let y=0;y<n;y++){
        const c=lo[y],d=hi[y],v=mix[y]
        const ac=m*(a*m+c),ad=m*(a*m+d),bc=m*(b*m+c),bd=m*(b*m+d)
        for(let x=0;x<n;x++){
          const l=lo[x],r=hi[x],u=mix[x]
          field[k++]+=weight*(
            (1-w)*((1-v)*((1-u)*grid[ac+l]+u*grid[ac+r])+v*((1-u)*grid[ad+l]+u*grid[ad+r]))+
            w*((1-v)*((1-u)*grid[bc+l]+u*grid[bc+r])+v*((1-u)*grid[bd+l]+u*grid[bd+r])))
        }
      }
    }
  }
  const data=new Uint8ClampedArray(field.length*4)
  for(let i=0;i<field.length;i++){
    data[4*i]=127+field[i]*184
    data[4*i+1]=127+field[(i+79337)%field.length]*184
    data[4*i+2]=127+field[(i+183019)%field.length]*184
  }
  const tex=new T.Data3DTexture(new Uint8Array(data.buffer),n,n,n)
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}

const lavaVertex=`
  varying vec3 p,eye,n;
  void main(){
    p=position;
    vec4 v=modelViewMatrix*instanceMatrix*vec4(p,1.);
    eye=-v.xyz;
    n=normalMatrix*mat3(instanceMatrix)*normal;
    gl_Position=projectionMatrix*v;
  }`

const lavaFragment=`
  uniform highp sampler3D flow;
  varying vec3 p,eye,n;
  // Difference of first and second nearest cellular distances gives the
  // winding molten seams between islands of cooled basalt.
  float crack(vec3 q){
    vec3 cell=floor(q),f=fract(q);
    vec2 near=vec2(9.);
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
      vec3 o=vec3(x,y,z);
      vec3 v=o+.5+(textureLod(flow,(cell+o)*.361,0.).rgb-.5)*1.28-f;
      float s=dot(v,v);
      near=vec2(min(s,near.x),min(near.y,max(s,near.x)));
    }
    return near.y-near.x;
  }
  void main(){
    vec3 rough=texture(flow,p*1.51).rgb-.5;
    vec3 grit=texture(flow,p*5.9).rgb-.5;
    float gap=crack(p*2.25+rough*.46+grit*.13);
    float rim=1.-abs(dot(normalize(eye),normalize(n)));
    vec3 normal=normalize(normalize(n)+rough*.69+grit*.64);
    float light=clamp(dot(normal,vec3(-.44,.76,.47)),0.,1.);
    float rock=.47+.26*rough.x+.28*grit.y+.35*light;
    vec3 rgb=vec3(.26,.20,.22)*rock*rock+vec3(.48,.045,.006)*rim*rim;
    float heat=exp(-gap*6.)+.32*rim+.18*rough.z+.09*grit.x;
    rgb=mix(rgb,vec3(.80,.065,.008),smoothstep(.17,.54,heat));
    rgb=mix(rgb,vec3(1.,.48,.025),smoothstep(.51,.9,heat));
    rgb=mix(rgb,vec3(1.,.93,.54),smoothstep(.85,1.25,heat));
    rgb+=vec3(.68,.28,.04)*smoothstep(.66,1.,rim);
    gl_FragColor=vec4(rgb,1.);
  }`

const gasVertex=`
  attribute vec4 plume;
  attribute float mist;
  varying float steam;
  varying vec3 local,origin,params;
  varying vec4 ground;
  varying float depth;
  void main(){
    mat4 transform=modelViewMatrix*instanceMatrix;
    local=position;
    origin=inverse(mat3(transform))*(-transform[3].xyz);
    params=plume.xyz;
    steam=mist;
    ground=vec4(instanceMatrix[0].y,instanceMatrix[1].y,instanceMatrix[2].y,plume.w);
    vec4 p=transform*vec4(position,1.);
    depth=-p.z;
    gl_Position=projectionMatrix*p;
  }`

// Each oriented box bounds a volume of rolling fire and soot. Integrate along
// the actual camera ray, keeping the same world-space flow from every angle.
const gasFragment=`
  uniform highp sampler3D flow;
  varying float steam;
  uniform float age;
  uniform int marchCount;
  varying vec3 local,origin,params;
  varying vec4 ground;
  varying float depth;
  void main(){
    vec3 ray=normalize(local-origin);
    vec3 exitPoint=step(vec3(0.),ray)*vec3(2.,1.,2.)-vec3(1.,0.,1.);
    vec3 dist=(exitPoint-local)/(ray+vec3(.000001));
    float span=min(dist.x,min(dist.y,dist.z));
    float nearFade=smoothstep(1.5,5.8,depth);
    if(span<=.001||nearFade<.005) discard;
    float seed=params.x;
    float cooling=params.y;
    float jitter=.41+.18*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float stepSize=span/float(marchCount);
    vec3 p=local+ray*stepSize*jitter;
    vec3 offset=vec3(seed*.71,seed*.46-age*.88,seed*.39);
    vec4 color=vec4(0.);
    for(int i=0;i<10;i++){
      if(i>=marchCount||color.a>.985)break;
      float h=p.y;
      float edge=1.-max(abs(p.x),abs(p.z));
      float mask=smoothstep(0.,.18,edge)*smoothstep(0.,.12,h)*(1.-smoothstep(.69,1.,h));
      mask*=smoothstep(-.06,.27,dot(ground.xyz,p)+ground.w);
      if(mask<.005){p+=ray*stepSize;continue;}
      vec3 uvw=p*vec3(.44,1.1,.44)+offset;
      vec3 rolls=textureLod(flow,uvw,0.).rgb-.5;
      vec3 fine=textureLod(flow,uvw*2.48+rolls*.43+vec3(0.,age*.65,0.),0.).rgb-.5;
      float radial=length(p.xz+rolls.xy*(.42+.73*h)+fine.xy*.21);
      float density=1.-radial*1.48-h*.62+rolls.z*.99+fine.z*.48;
      float heat=density+.53-h*.87-cooling+fine.y*.25;
      float flame=smoothstep(-.1,.34,heat);
      float mass=smoothstep(.01,.5,density)*mask;
      vec3 smoke=mix(vec3(.095,.067,.091),vec3(.54,.46,.44),.46+rolls.y+.27*fine.y);
      vec3 rgb=mix(smoke,vec3(.77,.055,.006),flame);
      rgb=mix(rgb,vec3(1.,.35,.013),smoothstep(.29,.61,heat));
      rgb=mix(rgb,vec3(1.,.79,.14),smoothstep(.56,.91,heat));
      rgb=mix(rgb,vec3(1.,.98,.73),smoothstep(.86,1.23,heat));
      vec3 vapour=mix(vec3(.35,.52,.69),vec3(.96,.99,1.),clamp(.34+.66*h+rolls.y+.45*fine.y,0.,1.));
      rgb=mix(rgb,vapour,steam);
      float opacity=min(.91,mass*stepSize*(1.45+flame*3.25));
      color+=(1.-color.a)*vec4(rgb,1.)*opacity;
      p+=ray*stepSize;
    }
    gl_FragColor=color*params.z*nearFade;
  }`

export function createInferno(scene,height){
  const uniforms={flow:{value:turbulence()},age:{value:0},marchCount:{value:10}}
  const rock=new T.IcosahedronGeometry(1,7)
  const pos=rock.getAttribute('position')
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const f=1+.095*sin(x*6+y*3)*cos(y*6-z*2)+.057*sin(y*13+x*4)*sin(z*9-x*6)+.036*cos(z*25+x*19+y*8)
    pos.setXYZ(i,x*f,y*f,z*f)
  }
  rock.computeVertexNormals()
  const stones=new T.InstancedMesh(rock,new T.ShaderMaterial({
    uniforms,vertexShader:lavaVertex,fragmentShader:lavaFragment
  }),32)
  const proxy=new T.BoxGeometry(2,1,2).translate(0,.5,0)
  const plume=new T.InstancedBufferAttribute(new Float32Array(64*4),4).setUsage(T.DynamicDrawUsage)
  const mist=new T.InstancedBufferAttribute(new Float32Array(64),1).setUsage(T.DynamicDrawUsage)
  proxy.setAttribute('plume',plume)
  proxy.setAttribute('mist',mist)
  const gas=new T.InstancedMesh(proxy,new T.ShaderMaterial({
    uniforms,vertexShader:gasVertex,fragmentShader:gasFragment,
    transparent:true,premultipliedAlpha:true,depthWrite:false
  }),64)
  gas.renderOrder=23
  for(const mesh of [stones,gas]){
    mesh.visible=false
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
  }

  // Fire's seven-second cooldown exceeds the last cinder's lifetime. Reuse
  // both instance buffers on every cast, including after a game reset.
  const object=new T.Object3D(),up=new T.Vector3(0,1,0),axis=new T.Vector3()
  const parts=Array.from({length:64},()=>({}))
  const jets=[]
  let x,y,z,yaw,t=Infinity
  function cast(px,py,pz,angle=0){
    x=px;y=py;z=pz;yaw=angle;t=0
    for(let i=0;i<parts.length;i++){
      const p=parts[i],a=i*2.4+Math.random()*.31
      p.dx=sin(a);p.dz=cos(a)
      p.r=Math.random();p.speed=Math.random();p.size=Math.random()
    }
  }
  function stone(px,py,pz,r,seed){
    object.position.set(px,py,pz)
    object.rotation.set(seed+t*6,seed*2+t*4,seed*4-t*2)
    object.scale.set(r,r*.91,r*.93)
    object.updateMatrix()
    stones.setMatrixAt(stones.count++,object.matrix)
  }
  const bounds=parts.map(()=>({matrix:new T.Matrix4()}))
  function jet(px,py,pz,dx,dy,dz,r,seed,cooling,alpha,camera,bottom=10,steam=0){
    if(alpha<.006||r<.015) return
    const b=bounds[jets.length]
    object.position.set(px,py,pz)
    axis.set(dx,dy,dz)
    object.scale.set(r,axis.length(),r)
    object.quaternion.setFromUnitVectors(up,axis.normalize())
    object.updateMatrix()
    b.matrix.copy(object.matrix)
    b.seed=seed;b.cooling=cooling;b.alpha=alpha;b.bottom=bottom;b.steam=steam
    b.depth=camera?object.position.distanceToSquared(camera.position):0
    jets.push(b)
  }
  function update(dt,time,camera,quality){
    if(t===Infinity)return
    t+=dt
    if(t>=2.15){
      gas.visible=stones.visible=false
      t=Infinity
      return
    }
    const age=t-impact
    const low=quality==='low',balanced=quality==='balanced'
    uniforms.marchCount.value=low?5:balanced?7:10
    uniforms.age.value=t
    stones.count=jets.length=0
    if(age<.19){
      const d=clamp(-age/impact)
      const dx=7*cos(yaw)-3*sin(yaw),dz=-7*sin(yaw)-3*cos(yaw)
      const mx=x+d*dx,mz=z+d*dz,my=y+1.12+d*10.5
      const fade=1-clamp(age/.19)
      if(age<0)stone(mx,my,mz,1.42,0)
      for(let i=0;i<9;i++){
        const a=2*PI*i/8,p=parts[i],r=i?.99:0,k=i?.39+p.speed*.36:1
        const ox=r*(cos(a)*cos(yaw)-sin(a)*sin(yaw))
        const oz=-r*(cos(a)*sin(yaw)+sin(a)*cos(yaw))
        jet(mx+ox+.05*dx,my+.32,mz+oz+.05*dz,dx*k+ox,10.5*k,dz*k+oz,i?1.15:2.08,i,.12,fade,camera)
      }
    }
    if(age>=0){
      // A central column breaks up into fast outward lobes. The second,
      // shorter wave leaves boiling pockets of soot behind the leading edge.
      for(let i=0;i<40;i++){
        if(low&&i%3===1||balanced&&i%5===2)continue
        const p=parts[i],outer=i<20
        const a=age-p.speed*(outer?.035:.12)
        if(a<0)continue
        const spread=1-(1-clamp(a/(outer?.48:.34)))**3
        const r=spread*(outer?4.2+1.63*p.r:2.9*p.r)
        const px=x+p.dx*r,pz=z+p.dz*r
        const u=a/(outer?.73+p.speed*.55:1.15+.56*p.speed)
        const grow=.24+.76*clamp(a/.126)
        const fall=1-clamp(u)
        const rise=clamp((u-.41)*1.65)
        const lift=(outer?2.2:4.3)*(1+.91*p.size)*grow*(.56+.44*fall)
        const spreadX=(outer?1.7:1.1)*grow*(1.18-p.speed*.65)
        const w=(outer?1.18:1.66)*(.71+p.r*.52)*grow
        // Quench individual lobes where they reach the river surface.
        // The bank and the raised wooden bridge can still catch the blast.
        const floor=height(px,pz)
        const steam=floor<.13&&shore(px,pz)<6.7?clamp((a-.055)/.19):0
        const bottom=-.43+rise*rise*2.3+steam*a*1.85,py=floor+bottom
        const facing=p.dx*sin(yaw)+p.dz*cos(yaw)
        const shield=outer?1-.79*clamp((facing-.36)*1.7):1
        const alpha=shield*clamp(fall*2)*(.43+.57*fall)
        jet(px,py,pz,p.dx*spreadX+steam*a,lift*(1-.27*steam),p.dz*spreadX,w*(1+.27*steam),i,
          u*u*1.88+.02+steam*.59,alpha*(1-.2*steam),camera,bottom,steam)
      }
      for(let i=0;i<27;i++){
        if(low&&i%3===2)continue
        const p=parts[i+31],u=age/(.53+.84*p.speed)
        if(u>=1) continue
        const r=(1+5.8*p.r)*u*(2-u)
        const px=x+p.dx*r,pz=z+p.dz*r
        const h=(6+p.size*15)*u*(1-u)
        const py=height(px,pz)+h+.2
        const size=(.047+.165*p.size)*(1-u*u)
        stone(px,py,pz,size,i)
        if(i%2===0 && u<.74){
          const back=1.7*(1-u)
          jet(px,py,pz,-p.dx*back,(u-.47)*4,-p.dz*back,size*2.68,i,u*.9,clamp((.74-u)*3),camera)
        }
      }
    }
    jets.sort((a,b)=>b.depth-a.depth)
    gas.count=jets.length
    for(let i=0;i<jets.length;i++){
      const b=jets[i]
      gas.setMatrixAt(i,b.matrix)
      plume.setXYZW(i,b.seed,b.cooling,b.alpha,b.bottom)
      mist.setX(i,b.steam)
    }
    plume.needsUpdate=true
    mist.needsUpdate=true
    for(const mesh of [stones,gas]){
      mesh.visible=mesh.count>0
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  return {cast,update}
}
