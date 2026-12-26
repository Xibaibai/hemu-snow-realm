import * as T from 'three'
import {clamp,randomSeed,smooth} from './land.js'

const {sin,cos,PI}=Math

// Six polished faces with thin chamfers. The two slanted shoulder cuts meet
// at an off-centre peak, so the crystal keeps a prism silhouette in profile.
function crystal(){
  const positions=[],uvs=[]
  const point=(i,j)=>{
    const a=(Math.floor(i/2)+(i%2?.052:-.052))*PI/3
    const x=cos(a),z=sin(a),cut=.69+.115*x+.07*z
    const [r,h,dx,dz]=[
      [.67,-.19,0,0],[1,.095,0,0],[.77,cut-.014,0,0],
      [.746,cut,0,0],[.25,.907+.042*z,.13,-.08],[0,1,.25,-.17]
    ][j]
    return [r*x+dx,h,r*z+dz]
  }
  function vertex(p,u,bevel){
    positions.push(...p)
    uvs.push(u,bevel)
  }
  for(let i=0;i<12;i++)for(let j=0;j<5;j++){
    const a=point(i,j),b=point(i+1,j),c=point(i,j+1),d=point(i+1,j+1)
    const bevel=i%2===0||j===2 ? 1:0
    vertex(a,0,bevel);vertex(c,j===4?.5:0,bevel);vertex(b,1,bevel)
    if(j<4){vertex(b,1,bevel);vertex(c,0,bevel);vertex(d,1,bevel)}
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  geometry.setAttribute('state',new T.InstancedBufferAttribute(new Float32Array(96*3),3).setUsage(T.DynamicDrawUsage))
  return geometry
}

const vertexShader=`
  attribute vec3 state;
  varying vec3 world,local,phase;
  varying vec2 face;
  void main(){
    phase=state;
    local=position;
    face=uv;
    world=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }
`
const fragmentShader=`
  uniform sampler2D backdrop;
  uniform vec2 frameSize,origin;
  uniform float time;
  varying vec3 world,local,phase;
  varying vec2 face;
  float hash(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  // Distance to a fractured cell boundary in the ice interior.
  float fissure(vec2 p){
    vec2 cell=floor(p),pos=fract(p),nearest=vec2(8.);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 o=vec2(float(x),float(y));
      vec2 d=o+.13+.74*vec2(hash(cell+o),hash(cell+o+17.7))-pos;
      float r=dot(d,d);
      nearest=vec2(min(nearest.x,r),min(nearest.y,max(r,nearest.x)));
    }
    return nearest.y-nearest.x;
  }
  void main(){
    vec3 N=normalize(cross(dFdx(world),dFdy(world)));
    vec3 V=normalize(cameraPosition-world);
    vec3 R=reflect(-V,N),T=refract(-V,N,.763);
    float rim=pow(1.-max(0.,dot(N,V)),3.);
    float h=local.y,seed=phase.x,thaw=phase.y;
    float side=abs(face.x*2.-1.);
    float edge=max(face.y*.46,smoothstep(.94,1.,side));
    // Offset the scene by the refracted ray, attenuating near thin edges.
    vec2 offset=(mat3(viewMatrix)*(T+V)).xy;
    vec2 uv=(gl_FragCoord.xy-origin+offset*(.82-rim*.45)*min(130.,1250.*gl_FragCoord.w))/frameSize;
    vec2 safe=smoothstep(vec2(0.),vec2(.025),min(uv,1.-uv));
    vec3 through=mix(vec3(.38,.64,1.),texture2D(backdrop,uv).rgb,safe.x*safe.y);
    through*=through;
    vec3 p=local+.32*T;
    vec2 plane=vec2(p.x+p.z*.49,p.y*5.-.34*p.z)+seed*41.;
    float cut=fissure(plane*1.21);
    float line=1.-smoothstep(.004,.016+min(fwidth(cut)*.42,.07),cut);
    float vein=line*(.23+.77*smoothstep(.38,.85,sin(plane.y*4.+plane.x)));
    float split=h+.092*abs(p.x-p.z)+.058*sin(p.x*4.+seed*7.)-.052*line;
    float boundary=1.29-1.62*thaw;
    if(split>boundary)discard;
    float melt=1.-smoothstep(0.,.092,boundary-split);
    float core=pow(max(0.,1.-abs(p.x*.85+p.z*.52)),3.);
    float slant=fract(dot(p,vec3(.27,3.7,-.8))+seed);
    float glint=pow(max(0.,dot(R,normalize(vec3(-.45,.64,.75)))),18.);
    float sky=smoothstep(-.11,.24,R.y);
    float flash=pow(max(0.,1.-abs(h+.13*p.x-fract(time*.86+seed)*1.53+.24)),24.);
    float transmission=smoothstep(-.86,.53,R.x+.35*R.z);
    vec3 tint=mix(vec3(.004,.023,.39),vec3(.035,.56,.98),smoothstep(.0,.91,h));
    vec3 color=tint*(.41+.32*sky+.25*slant)+through*vec3(.15,.44,.72);
    color*=mix(vec3(.26,.32,.73),vec3(1.),transmission);
    color+=vec3(.025,.43,.64)*(core*.49+flash*.42);
    color+=vec3(.16,.52,1.)*pow(1.-smoothstep(.0,.24,h),2.);
    color+=vec3(.66,.95,1.)*(vein*(.32+thaw)+melt+glint+edge*(.36+.55*sky+flash));
    color=mix(color,vec3(.75,.97,1.),min(.86,rim*.91+smoothstep(.78,1.,h)*.68));
    gl_FragColor=vec4(color,phase.z);
    #include <colorspace_fragment>
  }
`

export function createFrost(scene,height){
  const frameSize=new T.Vector2(),origin=new T.Vector2(),buffer=new T.Vector2()
  const focus=new T.Vector3(),projection=new T.Vector3()
  const uniforms={backdrop:{value:null},frameSize:{value:frameSize},origin:{value:origin},time:{value:0}}
  const geometry=crystal(),states=geometry.attributes.state
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:true})
  const mesh=new T.InstancedMesh(geometry,material,states.count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.name='Frost prisms'
  mesh.frustumCulled=false
  // Warm the shader on the initial loading frame with zero instances.
  mesh.count=0
  mesh.renderOrder=16
  scene.add(mesh)
  let captureWidth=1536

  // One bounded GPU copy per visible burst, shared by the entire cluster.
  // This captures terrain, enemies and the spell seal without a second scene pass.
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    if(!mesh.count){mesh.visible=false;return}
    renderer.getDrawingBufferSize(buffer)
    const w=Math.min(captureWidth,buffer.x),h=Math.min(captureWidth*2/3,buffer.y)
    if(w!==frameSize.x||h!==frameSize.y){
      uniforms.backdrop.value?.dispose()
      const texture=new T.FramebufferTexture(w,h)
      texture.minFilter=texture.magFilter=T.LinearFilter
      uniforms.backdrop.value=texture
      frameSize.set(w,h)
    }
    projection.copy(focus).project(camera)
    origin.set(Math.round(clamp((1+projection.x)*.5*buffer.x-w*.5,0,buffer.x-w)),
      Math.round(clamp((1+projection.y)*.5*buffer.y-h*.5,0,buffer.y-h)))
    renderer.copyFramebufferToTexture(uniforms.backdrop.value,origin)
  }
  const shards=[],stamp=new T.Object3D(),up=new T.Vector3(0,1,0)
  let age=0
  function cast(x,y,z,yaw=0){
    age=0
    shards.length=0
    focus.set(x,y+1.7,z)
    const rand=randomSeed(234786)
    // Keep a sightline down the caster's approach. Taller spires grow behind
    // the target and the two short fans mark the near edge of the impact.
    for(const [side,depth,h,r,lean] of [
      [-1.46,-1.16,4.86,.54,.27],[1.59,-1.54,4.31,.49,.39],[.32,-2.8,3.17,.39,-.02],
      [-3.63,.47,2.71,.42,.62],[3.41,.13,3.14,.44,.51],
      [-2.24,2.6,1.08,.24,.79],[2.47,2.83,1.31,.26,.73]
    ]){
      const sign=Math.sign(side)
      for(let i=0;i<(h>2?3:2);i++){
        const k=i===0?1:i===1?.58:.37
        const dx=side+sign*(i===1?r*.75:i===2?-r*.84:0),dz=depth+i*r*.64
        const px=x+dx*cos(yaw)+dz*sin(yaw),pz=z+dz*cos(yaw)-dx*sin(yaw)
        const base=new T.Vector3(px,height(px,pz)-.045,pz)
        const axis=new T.Vector3(sign*(lean+(i===1?.52:i===2?-.39:0)),1,dz*.11+(rand()-.5)*.32)
          .normalize().applyAxisAngle(up,yaw)
        const orientation=new T.Quaternion().setFromUnitVectors(up,axis)
          .multiply(new T.Quaternion().setFromAxisAngle(up,rand()*PI*2))
        const start=.109+.018*Math.hypot(dx,dz)+i*.023
        const length=h*k*(.96+rand()*.08)
        const chips=Array.from({length:i?1:5},()=>({
          a:rand()*2*PI,level:.22+.73*rand(),spin:rand()*7,size:.053+rand()*.089,speed:1.2+rand()*3
        }))
        shards.push({base,axis,orientation,length,width:r*k,start,seed:rand(),chips,fracture:.84+rand()*.2+length*.028})
      }
    }
  }
  function put(seed,thaw,alpha){
    stamp.updateMatrix()
    states.setXYZ(mesh.count,seed,thaw,alpha)
    mesh.setMatrixAt(mesh.count++,stamp.matrix)
  }
  function update(dt,time,camera,quality){
    if(!shards.length)return
    captureWidth=quality==='low'?768:quality==='balanced'?1056:1536
    age+=dt
    mesh.count=0
    mesh.visible=false
    if(age>=1.55){shards.length=0;return}
    uniforms.time.value=time??age
    for(const s of shards){
      if(age<s.start)continue
      const {base,axis,length,width,fracture,seed}=s
      const visibility=camera? smooth(1.7,5.1,base.distanceTo(camera.position)):1
      if(visibility<.02)continue
      const growth=1-(1-clamp((age-s.start)/.232))**3
      const thaw=clamp((age-fracture)/.254)
      if(thaw<1){
        stamp.position.copy(base).addScaledVector(axis,(growth-1)*length)
        stamp.quaternion.copy(s.orientation)
        stamp.scale.set(width,length,width*.85)
        put(seed,thaw,.96*visibility)
      }
      if(!thaw)continue
      for(const chip of s.chips){
        const {level,a,speed,spin,size}=chip
        const t=age-fracture-(1-level)*.18
        if(t<=0||t>.37)continue
        const v=1-smooth(.09,.37,t),w=size*v*clamp((1.55-age)*7)
        stamp.position.copy(base).addScaledVector(axis,length*level)
        stamp.position.x+=sin(a)*speed*t
        stamp.position.z+=cos(a)*speed*t
        stamp.position.y+=t*(speed*.89-6*t)
        stamp.rotation.set(spin+8*t,a+spin*t,spin-6*t)
        stamp.scale.set(w,w*(1.9+spin*.32),w*.72)
        put(seed,0,v*visibility)
      }
    }
    mesh.visible=mesh.count>0
    mesh.instanceMatrix.needsUpdate=states.needsUpdate=true
  }
  return {cast,update}
}
