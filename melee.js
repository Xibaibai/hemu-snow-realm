import * as T from 'three'

const {sin,cos,PI}=Math
const duration={slash1:.35,slash2:.4,slash3:.54,dash:.25,riposte:.64}
const clamp=t=>Math.min(1,Math.max(0,t))
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
const slots=4,steps=84,flakes=82

const brushVertex=`
  attribute vec3 paint;
  varying vec3 ink;
  varying vec2 paper;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    paper=uv;
    ink=paint;
    ink.x*=smoothstep(.7,2.55,-p.z);
    gl_Position=projectionMatrix*p;
  }`

// An asymmetric blade of light. Stretched layers of noise split the trailing
// edge into bristles, with an unbroken, much sharper cutting edge.
const brushFragment=`
  uniform sampler2D grain;
  varying vec3 ink;
  varying vec2 paper;
  void main(){
    float u=paper.x,gold=ink.y;
    float taper=pow(max(.0001,sin(u*3.141593)),.69)*(.47+.61*u);
    float d=paper.y/(taper+.035);
    vec2 uv=vec2(u-ink.z,d);
    vec3 eddy=texture2D(grain,uv*vec2(.088,.045)).rgb-.5;
    float curl=.076*sin(11.*u+ink.z*3.)+.05*eddy.x;
    vec3 striae=texture2D(grain,vec2(uv.x*.058,(d+curl)*.33)).rgb-.5;
    vec3 frost=texture2D(grain,uv*vec2(.36,.18)+eddy.rg*.017).rgb-.5;
    float cut=d+.032*eddy.z;
    float wet=clamp(-d*1.39,0.,1.);
    float streak=eddy.y*.46+striae.x*.83+frost.z*.41;
    float body=1.-abs(cut)*(cut<0.?1.27:4.2)+wet*streak;
    float fill=smoothstep(.06,.88,body);
    float edge=exp(-27.*abs(cut));
    float dry=wet*smoothstep(.15,.52,streak)*fill;
    float halo=exp(-4.4*abs(cut))*(1.-smoothstep(.61,.99,abs(paper.y)));
    vec3 shadow=mix(vec3(.035,.18,.69),vec3(.85,.28,.036),gold);
    vec3 tint=mix(vec3(.09,.82,1.),vec3(1.,.79,.29),gold);
    vec3 rgb=mix(shadow,tint,clamp(.23+fill*.56+streak*.43,0.,1.));
    rgb=mix(rgb,vec3(1.),min(1.,edge*1.53+dry+.44*halo));
    float alpha=(.69*fill+.23*halo+.26*edge+dry*.29);
    float strength=ink.x*smoothstep(0.,.19,taper);
    gl_FragColor=vec4(rgb*alpha+tint*(.21*halo+.42*dry),min(1.,alpha))*strength;
  }`

const snowVertex=`
  attribute vec4 style;
  varying vec2 q;
  varying vec4 mote;
  void main(){
    q=uv*2.-1.;
    vec4 eye=modelViewMatrix*instanceMatrix[3];
    vec2 offset=position.xy;
    if(style.z<1.){
      // Project the dash direction to give windblown flakes motion blur.
      vec3 v=mat3(modelViewMatrix)*instanceMatrix[1].xyz;
      vec2 axis=normalize(v.xy*eye.z-v.z*eye.xy+vec2(.00001));
      offset=axis*position.x+vec2(-axis.y,axis.x)*position.y*style.z;
    }
    eye.xy+=offset*instanceMatrix[0].x;
    mote=style;
    mote.x*=smoothstep(.9,2.74,-eye.z);
    gl_Position=projectionMatrix*eye;
  }`
const snowFragment=`
  varying vec2 q;
  varying vec4 mote;
  uniform sampler2D grain;
  void main(){
    float r=length(q);
    if(mote.z>1.){
      vec2 uv=q*.031+mote.w;
      vec3 drift=texture2D(grain,uv).rgb-.5;
      vec3 dust=texture2D(grain,uv*3.3+drift.xy*.014).rgb-.5;
      float a=smoothstep(.0,.93,1.-r+drift.x*.51+dust.y*.34);
      a*=mote.x*(1.-smoothstep(.62,1.,r));
      gl_FragColor=vec4(vec3(.65,.86,1.)+dust*.13,.76)*a;
      return;
    }
    float star=pow(max(0.,1.-r),3.)+.73*exp(-31.*min(abs(q.x),abs(q.y)))*max(0.,1.-r);
    vec3 tint=mix(vec3(.32,.87,1.),vec3(1.,.62,.14),mote.y);
    float halo=.43*pow(max(0.,1.-r),2.);
    float v=clamp(star,0.,1.);
    gl_FragColor=vec4(mix(tint,vec3(1.),v)*star+tint*halo,v)*mote.x;
  }`

export function createMelee(scene,height,hero=null){
  const active=[]
  const pixels=Uint8Array.from({length:128*128*4},()=>Math.random()*256)
  const grain=new T.DataTexture(pixels,128,128)
  grain.magFilter=T.LinearFilter
  grain.generateMipmaps=true
  grain.minFilter=T.LinearMipMapLinearFilter
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.needsUpdate=true

  const geometry=new T.BufferGeometry()
  const capacity=slots*4*(steps+1)*2
  const attr=(len,size)=>new T.BufferAttribute(new Float32Array(len*size),size).setUsage(T.DynamicDrawUsage)
  const pos=attr(capacity,3),uv=attr(capacity,2),paint=attr(capacity,3)
  geometry.setAttribute('position',pos)
  geometry.setAttribute('uv',uv)
  geometry.setAttribute('paint',paint)
  const triangles=[]
  for(let k=0;k<capacity;k+=2*(steps+1)){
    for(let i=0;i<steps;i++){
      const n=k+2*i
      triangles.push(n,n+1,n+2,n+2,n+1,n+3)
    }
  }
  geometry.setIndex(triangles)
  const mode={transparent:true,premultipliedAlpha:true,depthWrite:false}
  const strokes=new T.Mesh(geometry,new T.ShaderMaterial({
    ...mode,side:T.DoubleSide,forceSinglePass:true,uniforms:{grain:{value:grain}},
    vertexShader:brushVertex,fragmentShader:brushFragment
  }))
  const plane=new T.PlaneGeometry(2,2)
  const style=new T.InstancedBufferAttribute(new Float32Array(slots*flakes*4),4).setUsage(T.DynamicDrawUsage)
  plane.setAttribute('style',style)
  const snow=new T.InstancedMesh(plane,new T.ShaderMaterial({
    ...mode,uniforms:{grain:{value:grain}},vertexShader:snowVertex,fragmentShader:snowFragment
  }),slots*flakes)
  snow.instanceMatrix.setUsage(T.DynamicDrawUsage)
  strokes.renderOrder=27;snow.renderOrder=28
  for(const mesh of [strokes,snow]){
    mesh.frustumCulled=false
    mesh.visible=false
    scene.add(mesh)
  }
  const matrix=new T.Matrix4()
  let n=0
  function cast(kind,x,y,z,yaw=0){
    if(!Object.hasOwn(duration,kind))return
    if(active.length===slots)active.shift()
    const fx={kind,x,y,z,yaw,t:0,fade:1,random:Float32Array.from({length:flakes*4},Math.random)}
    if(hero?.blade&&kind!=='dash'){
      fx.track=new Float32Array(9*(steps+1))
      fx.recorded=-1
      trace(fx,0)
    }
    active.push(fx)
  }

  // Record grip and tip in world space. Interpolate the bearing around the
  // moving body, so a long frame during the spin never cuts across the torso.
  function trace(fx,phase){
    const {tip,base}=hero.blade,{x,z}=hero.root.position
    const a=fx.track,index=Math.round(phase*steps),prev=fx.recorded
    if(index<=prev||index>steps)return
    const dx=tip.x-x,dz=tip.z-z,bearing=Math.atan2(dx,dz),radius=Math.hypot(dx,dz)
    const h=9*Math.max(0,prev),delta=bearing-a[h+2]
    const arc=Math.atan2(sin(delta),cos(delta))
    for(let i=prev+1;i<=index;i++){
      const t=(i-prev)/(index-prev),s=1-t,k=i*9
      a[k]=a[h]*s+x*t
      a[k+1]=a[h+1]*s+z*t
      a[k+2]=a[h+2]+arc*t
      a[k+3]=a[h+3]*s+radius*t
      a[k+4]=a[h+4]*s+tip.y*t
      a[k+5]=a[h+5]*s+base.x*t
      a[k+6]=a[h+6]*s+base.y*t
      a[k+7]=a[h+7]*s+base.z*t
      a[k+8]=a[h+8]*s+hero.root.position.y*t
    }
    fx.recorded=index
  }

  const trailPoint=new Float32Array(8)
  function bladeRibbon(fx,camera){
    const {track:a,recorded,kind}=fx
    const counter=kind==='riposte',heavy=kind==='slash3',phase=fx.t/duration[kind]
    const end=Math.min(recorded/steps,heavy?.68:counter?.54:.56)
    const begin=Math.max(counter?.19:kind==='slash2'?.17:.13,phase-(heavy?.33:.31))
    const fade=fx.fade*(1-smooth((phase-(heavy?.58:.48))/.32))
    if(end<=begin||fade<.01)return
    for(let i=0;i<=steps;i++){
      const u=i/steps,q=(begin+(end-begin)*u)*steps
      // Smooth the interior of the sweep without displacing its live tip.
      const k=Math.floor(q)*9,b=Math.min(k+9,9*recorded),t=q-Math.floor(q)
      const lo=Math.max(0,k-27),hi=Math.min(9*recorded,k+27)
      const prev=Math.max(0,b-27),next=Math.min(9*recorded,b+27)
      const blur=Math.min(.23,u*(1-u)*1.7)
      for(let j=0;j<8;j++){
        const linear=a[k+j]+t*(a[b+j]-a[k+j])
        const neighbors=(a[lo+j]+a[hi+j])*(1-t)+(a[prev+j]+a[next+j])*t
        trailPoint[j]=linear+blur*(neighbors-2*linear)
      }
      const angle=trailPoint[2],radius=trailPoint[3]
      const x=trailPoint[0]+sin(angle)*radius,y=trailPoint[4],z=trailPoint[1]+cos(angle)*radius
      const w=counter?.83:heavy?.69:.56
      const near=camera?smooth((Math.hypot(camera.position.x-x,camera.position.z-z)-2.6)/2):1
      edge(x,y,z,(x-trailPoint[5])*w,(y-trailPoint[6])*w,(z-trailPoint[7])*w,u,
        fade*near*(.53+.44*u),counter?1:heavy?.4:.03,phase*.61)
    }
  }

  // The two vertices straddle the pressure ridge. Width extends both inward
  // and down toward the sword hand, so the arc reads at a low camera pitch.
  function edge(x,y,z,dx,dy,dz,u,alpha,gold,phase){
    for(let k=-1;k<=1;k+=2){
      pos.setXYZ(n,x+dx*k,y+dy*k,z+dz*k)
      uv.setXY(n,u,k)
      paint.setXYZ(n++,alpha,gold,phase)
    }
  }
  function mote(x,y,z,size,alpha,gold,shape=1,seed=0,dx=0,dz=0){
    if(alpha<.005)return
    matrix.makeScale(size,size,size).setPosition(x,y,z)
    matrix.elements[4]=dx;matrix.elements[6]=dz
    matrix.elements[5]=0
    style.setXYZW(snow.count,alpha,gold,shape,seed)
    snow.setMatrixAt(snow.count++,matrix)
  }

  function slash(fx,camera){
    const {kind,x,y,z,yaw,t,random:s}=fx
    const spin=kind==='slash3',sign=kind==='slash2'?-1:1
    const phase=t/duration[kind]
    const hasTrail=fx.recorded>1
    if(hasTrail)bladeRibbon(fx,camera)
    // Both initial slashes cross the forward axis at the .32 damage frame.
    const head=spin?smooth((phase-.03)/.77):smooth((phase-.052)/.536)
    const tail=smooth((phase-(spin?.64:.42))/(spin?.55:.62))
    const strength=smooth(phase*7.5)*(1-smooth((phase-(spin?.62:.5))/.54))*fx.fade
    const turn=spin?PI*2.17:3.36
    const start=spin?-2.16:-1.68
    const advance=.75*smooth(phase*3)
    const last=9*fx.recorded
    const cx=hasTrail?fx.track[last]:x-sin(yaw)*advance,cz=hasTrail?fx.track[last+1]:z-cos(yaw)*advance
    const cy=hasTrail?fx.track[last+8]:y
    const back=camera?Math.atan2(camera.position.x-cx,camera.position.z-cz):yaw
    const angle=v=>yaw+sign*(start+turn*v)
    const radius=v=>(spin?4.15:3.34)+.59*phase-.3*cos(v*PI)
    const elevation=v=>1.38+(spin?.42*cos(v*6.3)-.31*sin(v*10.8):sign*(1.04-2.14*v)+.27*sin(PI*v))
    const veil=a=>1-.92*smooth((-cos(a-back)-.39)/.56)
    if(head>tail&&strength>.005){
      for(let j=0;j<3;j++){
        const from=tail+(head-tail)*[0,.05,.18][j]
        const to=tail+(head-tail)*[1,.74,.9][j]
        for(let i=0;i<=steps;i++){
          const u=i/steps,v=from+(to-from)*u,a=angle(v)
          const dx=-sin(a),dz=-cos(a)
          const r=radius(v)+(j===1?.22-.46*u:j===2?-.23-1.51*u*u:0)
          const h=elevation(v)+(j===1?.26*sin(PI*u)+.07:j===2?-.15-.47*sin(PI*u):0)
          const w=(j===1?(spin?.34:.19):j===2?.48:spin?1.72:1.41)*(.68+.32*strength)
          edge(cx+dx*r,cy+h,cz+dz*r,dx*w,w*(spin?.34:.48),dz*w,u,
            strength*veil(a)*(j===2?.55:.94),j===1?1:spin&&j===2?.87:0,phase*.47+j*.54)
        }
      }
    }
    for(let i=0;i<flakes;i++){
      const v=s[i],k=s[i+flakes],a=angle(v)
      if(v>head)continue
      const age=phase-(spin?.74:.49)*(.13+.74*v)
      if(age<0||age>.74)continue
      const side=s[i+2*flakes]
      const r=radius(v)-1.17*k+age*(.75+1.56*side)
      const h=elevation(v)+age*(3.6*side-1.36)-age*age-.34*k
      const drift=a+sign*age*(.22+.65*k)
      const light=clamp(age*16)*(1-age/.74)*veil(a)*fx.fade
      const size=.04+.17*s[i+3*flakes]**4
      mote(cx-sin(drift)*r,cy+h,cz-cos(drift)*r,size,light,k<(spin?.46:.22)?1:0)
    }
  }
  function dash({x,y,z,yaw,t,random:s}){
    const phase=t/.25,head=clamp(phase),tail=smooth((phase-.37)/1.23)
    const dx=-sin(yaw),dz=-cos(yaw)
    const jump=y-height(x,z)
    if(head>tail){
      for(let j=0;j<3;j++){
        const side=j===1?-1:1
        for(let i=0;i<=steps;i++){
          const u=i/steps,v=tail+u*(head-tail)
          const a=v*3.1+phase*.85+j*1.3
          const w=j===2?.19:.71
          const offset=side*(.54+.21*sin(a)+.69*(1-u))
          const px=x+dx*v*5-dz*offset,pz=z+dz*v*5+dx*offset
          const h=.89+.33*cos(a)+.21*sin(PI*u)
          edge(px,height(px,pz)+jump+h,pz,-dz*side*w,w*(.51+.25*sin(a)),dx*side*w,
            u,(1-tail)*clamp(phase*4)*.9,j===2?1:0,phase*.5+j)
        }
      }
    }
    for(let i=0;i<flakes;i++){
      const v=s[i],u=(phase-v)*.94
      if(u<=0||u>=1)continue
      const side=i%2===0?1:-1
      const offset=side*(.24+s[i+flakes]*.55+.87*u)
      const px=x+dx*v*5-dz*offset,pz=z+dz*v*5+dx*offset
      const dust=i%3===0
      const h=dust?.13+u*(1.03+s[i+flakes*2]):.09+(1.2+u)*s[i+flakes*2]+u*(1-u)
      const size=dust?.43+.7*u:.11+.28*s[i+flakes*3]
      const light=dust?.33*clamp(14*u):.85
      mote(px,height(px,pz)+jump+h,pz,size,light*(1-u),i%7?0:1,dust?2:.095,v+u*.017,dx,dz)
    }
  }
  function update(dt,time,camera){
    if(!active.length)return
    n=snow.count=0
    for(let i=active.length-1;i>=0;i--){
      const fx=active[i]
      fx.t+=dt
      if(fx.track&&dt<1&&!fx.cancelled){
        const blade=hero.blade
        if(blade.action===fx.kind&&blade.phase*steps>=fx.recorded-.5){
          fx.t=blade.phase*duration[fx.kind]
          trace(fx,blade.phase)
        }else if(fx.t<duration[fx.kind]*.93)fx.cancelled=true
      }
      if(fx.cancelled)fx.fade-=dt/.085
      if(fx.fade<=0||fx.t>=duration[fx.kind]*(fx.kind==='dash'?2.07:1.43))active.splice(i,1)
      else if(fx.kind==='riposte'){
        // Aegis owns the outer crescent. Only draw the measured sword path here.
        if(fx.recorded>1)bladeRibbon(fx,camera)
      }else if(fx.kind==='dash')dash(fx)
      else slash(fx,camera)
    }
    strokes.visible=n>0
    geometry.setDrawRange(0,n/(2*(steps+1))*steps*6)
    for(const a of [pos,uv,paint]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,n*a.itemSize)
      a.needsUpdate=true
    }
    snow.visible=snow.count>0
    snow.instanceMatrix.needsUpdate=style.needsUpdate=true
  }
  return {cast,update}
}
