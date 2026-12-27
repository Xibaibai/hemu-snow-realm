import * as T from 'three'

export const WATER_Y=-.295
const N=80, DX=.25, SIZE=N*DX, DT=1/60, TILE=8, CAUSTIC_N=128
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const waves=[[3,1,.021,1.15],[-1,4,.013,1.5],[5,-3,.006,2.1],[1,2,.026,.83],[9,4,.012,1.9],[-6,8,.010,2.4],[13,-7,.005,2.1]]

// Periodic analytic waves, shared by the surface shader and forward ray tracer.
export function waveSample(x,z,t){
 let h=0,dx=0,dz=0,k=2*Math.PI/TILE
 for(let [u,v,a,s] of waves){let q=k*(u*x+v*z)-s*t,c=a*Math.cos(q)*k;h+=a*Math.sin(q);dx+=c*u;dz+=c*v}
 return [h,dx,dz]
}

// Forward-project a regular grid of sunlight rays through the wave normals.
// Bilinear splatting conserves ray energy, including across tile boundaries.
export function traceCaustics(time,light=[-.4,.85,.25],depth=.85,n=CAUSTIC_N,acc=new Float32Array(n*n)){
 acc.fill(0)
 let len=Math.hypot(...light)||1,lx=light[0]/len,ly=light[1]/len,lz=light[2]/len,eta=1/1.333
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  let x=(i+.5)*TILE/n,z=(j+.5)*TILE/n,[h,dx,dz]=waveSample(x,z,time)
  let inv=1/Math.hypot(dx,1,dz),nx=-dx*inv,ny=inv,nz=-dz*inv
  let dot=-(lx*nx+ly*ny+lz*nz),k=1-eta*eta*(1-dot*dot)
  let m=eta*dot+Math.sqrt(Math.max(0,k)),tx=-eta*lx-m*nx,ty=-eta*ly-m*ny,tz=-eta*lz-m*nz
  let d=(depth+h)/Math.max(.12,-ty),u=(x+tx*d)*n/TILE-.5,v=(z+tz*d)*n/TILE-.5
  let a=Math.floor(u),b=Math.floor(v),fx=u-a,fz=v-b
  for(let oy=0;oy<2;oy++)for(let ox=0;ox<2;ox++){
   let ix=((a+ox)%n+n)%n,iz=((b+oy)%n+n)%n
   acc[iz*n+ix]+=(ox?fx:1-fx)*(oy?fz:1-fz)
  }
 }
 return acc
}

export class ShallowWaves{
 constructor(){
  this.h=new Float32Array(N*N);this.prev=new Float32Array(N*N);this.next=new Float32Array(N*N)
  this.origin=null;this.acc=0;this.lastWet=false;this.lastX=0;this.lastZ=0;this.dirty=true
  this.bytes=new Uint8Array(N*N*4);this.texture=new T.DataTexture(this.bytes,N,N,T.RGBAFormat)
  this.texture.minFilter=this.texture.magFilter=T.LinearFilter;this.texture.needsUpdate=true
 }
 move(x,z){
  let ox=Math.floor(x/DX)*DX-SIZE/2,oz=Math.floor(z/DX)*DX-SIZE/2
  if(!this.origin){this.origin=[ox,oz];return}
  let sx=Math.round((ox-this.origin[0])/DX),sz=Math.round((oz-this.origin[1])/DX)
  if(!sx&&!sz)return
  for(let field of [this.h,this.prev]){
   let copy=field.slice();field.fill(0)
   if(Math.abs(sx)<N&&Math.abs(sz)<N)for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    let a=i+sx,b=j+sz;if(a>=0&&a<N&&b>=0&&b<N)field[j*N+i]=copy[b*N+a]
   }
  }
  this.origin=[ox,oz];this.dirty=true
 }
 impulse(x,z,amount,r=.55){
  if(!this.origin)return
  let u=(x-this.origin[0])/DX-.5,v=(z-this.origin[1])/DX-.5,rad=Math.ceil(r*3/DX)
  for(let j=Math.max(1,Math.floor(v)-rad);j<Math.min(N-1,Math.ceil(v)+rad);j++)for(let i=Math.max(1,Math.floor(u)-rad);i<Math.min(N-1,Math.ceil(u)+rad);i++){
   let d=((i-u)**2+(j-v)**2)*DX*DX/(r*r)
   // A depression and surrounding rim have approximately zero net volume.
   let kick=amount*(1-d*.5)*Math.exp(-d*.5);this.prev[j*N+i]-=kick
  }
  this.dirty=true
 }
 advance(dt,x,z,wet,vx,vz){
  this.move(x,z)
  if(wet&&!this.lastWet)this.impulse(x,z,-.095,.6)
  let moved=Math.hypot(x-this.lastX,z-this.lastZ),speed=Math.hypot(vx,vz)
  if(wet&&speed>.35&&moved>.12){
   this.impulse(x,z,-Math.min(.032,.0045*speed),.45)
   this.impulse(x-vx*.22,z-vz*.22,.012,.38)
   this.lastX=x;this.lastZ=z
  }else if(!wet||speed<=.35){this.lastX=x;this.lastZ=z}
  this.lastWet=wet;this.acc=Math.min(.08,this.acc+dt)
  while(this.acc>=DT){
   let h=this.h,p=this.prev,q=this.next,c=(2.8*DT/DX)**2
   q.fill(0)
   for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){
    let a=j*N+i,edge=Math.min(i,j,N-1-i,N-1-j),damp=.991*(.82+.18*smooth(1,9,edge))
    q[a]=(2*h[a]-p[a]+c*(h[a-1]+h[a+1]+h[a-N]+h[a+N]-4*h[a]))*damp
   }
   this.prev=h;this.h=q;this.next=p;this.acc-=DT;this.dirty=true
  }
  if(this.dirty)this.upload()
 }
 upload(){
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   let a=j*N+i,h=this.h[a],dx=(this.h[j*N+Math.min(N-1,i+1)]-this.h[j*N+Math.max(0,i-1)])/(2*DX)
   let dz=(this.h[Math.min(N-1,j+1)*N+i]-this.h[Math.max(0,j-1)*N+i])/(2*DX)
   this.bytes[a*4]=Math.round(clamp(.5+h/1.2,0,1)*255)
   this.bytes[a*4+1]=Math.round(clamp(.5+dx/3,0,1)*255)
   this.bytes[a*4+2]=Math.round(clamp(.5+dz/3,0,1)*255);this.bytes[a*4+3]=255
  }
  this.texture.needsUpdate=true;this.dirty=false
 }
}

export function makeRiverProfile(points){
 const n=2048,data=new Uint8Array(n*4),lo=points[0][1],hi=points.at(-1)[1],xmin=-2200,span=2500
 let k=0
 for(let i=0;i<n;i++){
  let z=lo+(hi-lo)*i/(n-1)
  while(k+1<points.length-1&&points[k+1][1]<z)k++
  let [a,b]=points[k],[c,d]=points[k+1],x=a+(c-a)*(z-b)/(d-b)
  let v=Math.round(clamp((x-xmin)/span,0,1)*65535)
  data[4*i]=v>>8;data[4*i+1]=v&255;data[4*i+3]=255
 }
 const tex=new T.DataTexture(data,n,1,T.RGBAFormat);tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return {tex,lo,hi,xmin,span,n}
}

const waveGL=`vec3 wavesAt(vec2 p,float t){vec3 w=vec3(0.);float k=.7853981634;`+
 waves.map(([u,v,a,s])=>`{vec2 d=vec2(${u.toFixed(1)},${v.toFixed(1)});float q=k*dot(d,p)-${s.toFixed(3)}*t;w+=vec3(${a.toFixed(4)}*sin(q),${a.toFixed(4)}*k*cos(q)*d);}`).join('')+`return w;}`

function waterSpray(scene){
 const cap=150,pts=[],pos=new Float32Array(cap*3),geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setDrawRange(0,0)
 const mat=new T.PointsMaterial({color:0xcaf3f4,size:.064,transparent:true,opacity:.84,depthWrite:false})
 mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  float r=length(gl_PointCoord-.5);diffuseColor.a*=1.-smoothstep(.16,.49,r);`)}
 const obj=new T.Points(geo,mat);obj.frustumCulled=false;scene.add(obj)
 let seed=7143,rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},wasWet=false,clock=0
 function emit(p,n){for(let i=0;i<n&&pts.length<cap;i++){
  let a=rand()*Math.PI*2,sp=.3+rand()*1.5
  pts.push({x:p.x+Math.cos(a)*.20,z:p.z+Math.sin(a)*.20,y:WATER_Y+.025,
   vx:Math.cos(a)*sp+p.vx*.13,vz:Math.sin(a)*sp+p.vz*.13,vy:1.0+rand()*2.6,life:.34+rand()*.36})
 }}
 return (dt,p,wet,rise)=>{
  obj.position.y=rise
  clock+=dt;if(wet&&!wasWet)emit(p,24)
  if(wet&&Math.hypot(p.vx,p.vz)>.8&&clock>.10){emit(p,4);clock=0}
  wasWet=wet
  for(let i=pts.length-1;i>=0;i--){let q=pts[i];q.life-=dt;q.vy-=9.81*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt
   if(q.life<=0||q.y<WATER_Y-.03)pts.splice(i,1)}
  for(let i=0;i<pts.length;i++){let q=pts[i];pos.set([q.x,q.y,q.z],i*3)}
  geo.setDrawRange(0,pts.length);if(pts.length)geo.attributes.position.needsUpdate=true
 }
}

export function makeWater(scene,points,riverX){
 const profile=makeRiverProfile(points),sim=new ShallowWaves(),group=new T.Group(),spray=waterSpray(scene);scene.add(group)
 const causticData=new Uint8Array(CAUSTIC_N*CAUSTIC_N*4),caustic=new T.DataTexture(causticData,CAUSTIC_N,CAUSTIC_N,T.RGBAFormat)
 caustic.wrapS=caustic.wrapT=T.RepeatWrapping;caustic.minFilter=caustic.magFilter=T.LinearFilter;caustic.needsUpdate=true
 const uniforms={uRise:{value:0},uTime:{value:0},uSim:{value:sim.texture},uOrigin:{value:new T.Vector2()},uSun:{value:new T.Vector3(0,1,0)},uDay:{value:1},uFog:{value:new T.Color()},uDensity:{value:0},uSky:{value:null},uHasSky:{value:0},uColor:{value:null},uDepth:{value:null},uVP:{value:new T.Vector2(1,1)},uRef:{value:0},uSteps:{value:8},uNear:{value:.15},uFar:{value:530},uProjection:{value:new T.Matrix4()},uProfile:{value:profile.tex},uBounds:{value:new T.Vector4(profile.lo,profile.hi,profile.xmin,profile.span)}}
 const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
 uniform float uRise;uniform float uTime;uniform sampler2D uSim;uniform vec2 uOrigin;
 varying vec3 vWorld;varying vec3 vView;varying vec2 vXZ;
 ${waveGL}
 vec3 localWave(vec2 p){vec2 uv=(p-uOrigin)/20.;float e=smoothstep(0.,.10,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));return (texture2D(uSim,clamp(uv,0.,1.)).rgb-.5)*vec3(1.2,3.,3.)*e;}
 void main(){vXZ=position.xz;vec3 w=wavesAt(vXZ,uTime)+localWave(vXZ);vWorld=vec3(position.x,${WATER_Y}+uRise+w.x,position.z);vec4 v=viewMatrix*vec4(vWorld,1.);vView=v.xyz;gl_Position=projectionMatrix*v;}`,
 fragmentShader:`
 uniform float uTime,uDay,uDensity,uHasSky,uRef,uSteps,uNear,uFar;uniform vec3 uSun,uFog;
 uniform sampler2D uSim,uSky,uColor,uDepth,uProfile;uniform vec2 uOrigin,uVP;uniform vec4 uBounds;uniform mat4 uProjection;
 varying vec3 vWorld,vView;varying vec2 vXZ;
 ${waveGL}
 float linearZ(float d){return uNear*uFar/(uFar-(uFar-uNear)*d);}
 float centerX(float z){vec2 rg=texture2D(uProfile,vec2(clamp((z-uBounds.x)/(uBounds.y-uBounds.x),0.,1.),.5)).rg;return uBounds.z+dot(rg,vec2(65280.,255.))/65535.*uBounds.w;}
 vec3 sky(vec3 d){
  vec3 horizon=mix(vec3(.065,.11,.22),vec3(.48,.65,.79),uDay);
  vec3 top=mix(vec3(.012,.025,.082),vec3(.14,.32,.58),uDay);
  vec3 c=mix(horizon,top,smoothstep(.0,.85,d.y));
  if(uHasSky>.5){vec2 uv=vec2(atan(d.z,d.x)*.318309886+ .5,clamp(asin(clamp(d.y,-1.,1.))*.61+.5,0.,1.));c=mix(c,texture2D(uSky,uv).rgb*mix(.29,.95,uDay),.72);}
  return c;
 }
 void main(){
  vec2 uv=(vXZ-uOrigin)/20.;float e=smoothstep(0.,.10,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
  vec3 w=wavesAt(vXZ,uTime)+(texture2D(uSim,clamp(uv,0.,1.)).rgb-.5)*vec3(1.2,3.,3.)*e;
  vec3 n=normalize(vec3(-w.y,1.,-w.z)),view=normalize(cameraPosition-vWorld);
  if(view.y<0.)n=-n;
  vec2 screen=gl_FragCoord.xy/uVP;
  float thick=1.;if(uRef>.5)thick=max(0.,linearZ(texture2D(uDepth,screen).r)+vView.z);
  // The shallow contact zone bends the normal toward the bank.
  float meniscus=(1.-smoothstep(.02,.42,thick))*uRef;
  n=normalize(n+vec3(sign(vXZ.x-centerX(vXZ.y))*.32+n.x*.5,0.,n.z*.5)*meniscus);
  float fres=.0204+.9796*pow(1.-clamp(dot(n,view),0.,1.),5.);
  vec3 refl=sky(reflect(-view,n));
  vec3 vn=mat3(viewMatrix)*n;
  // Screen-space reflections use the opaque depth buffer, with sky fallback.
  if(uRef>.5){vec3 ray=reflect(normalize(vView),vn);float travel=.24;
   for(int i=0;i<12;i++){
    if(float(i)>=uSteps)break;
    vec3 pos=vView+ray*travel;vec4 clip=uProjection*vec4(pos,1.);
    if(clip.w<=0.)break;
    vec2 at=clip.xy/clip.w*.5+.5;
    if(min(min(at.x,at.y),min(1.-at.x,1.-at.y))<.006)break;
    float gap=-pos.z-linearZ(texture2D(uDepth,at).r);
    if(gap>0.&&gap<.20+travel*.16){float edge=smoothstep(.006,.075,min(min(at.x,at.y),min(1.-at.x,1.-at.y)));
     float hit=1.-smoothstep(.015,.20+travel*.16,gap);
     refl=mix(refl,texture2D(uColor,at).rgb,edge*hit*(1.-smoothstep(9.,17.,travel))*.86);break;}
    travel*=1.40;
   }
  }
  vec2 bend=vn.xy*.032*min(thick,2.)/max(1.,-vView.z*.12);
  vec3 bottom=vec3(.036,.23,.27);
  if(uRef>.5){vec2 q=clamp(screen+bend,vec2(.002),vec2(.998));
   if(linearZ(texture2D(uDepth,q).r)<-vView.z-.08)q=screen;
   bottom=texture2D(uColor,q).rgb;
  }
  float path=min(10.,thick*max(.3,abs(view.y)));
  vec3 trans=exp(-vec3(.47,.17,.095)*path);
  vec3 body=bottom*trans+vec3(.018,.17,.20)*(1.-trans)*mix(.55,1.,uDay);
  float spec=pow(max(dot(reflect(-uSun,n),view),0.),180.)*uDay;
  float soft=pow(max(dot(reflect(-uSun,n),view),0.),24.)*uDay;
  vec3 col=mix(body,refl,clamp(fres,.02,.96))+vec3(1.,.81,.58)*(spec*2.8+soft*.13);
  col+=vec3(.34,.51,.52)*meniscus*.22;
  float fog=1.-exp(-uDensity*uDensity*dot(vView,vView));col=mix(col,uFog,fog);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`})
 // Narrow, independently culled strips keep the long river inexpensive.
 for(let z0=-1510;z0<192;z0+=64){
  let pos=[],idx=[],rows=Math.min(64,192-z0)
  for(let j=0;j<=rows;j++)for(let i=0;i<=16;i++){
   let z=z0+j,x=riverX(z)+(i/16*2-1)*8.2;pos.push(x,WATER_Y,z)
   if(j<rows&&i<16){let a=j*17+i;idx.push(a,a+17,a+1,a+1,a+17,a+18)}
  }
  let g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeBoundingSphere();g.boundingSphere.radius+=.2
  group.add(new T.Mesh(g,mat))
 }
 let target=null,lastTrace=-Infinity,lastQuality=-1,acc=new Float32Array(CAUSTIC_N**2),light=new T.Vector3()
 const viewFrustum=new T.Frustum(),viewProjection=new T.Matrix4()
 function tick(dt,time,p,wet,rise=0){
  uniforms.uRise.value=rise
  uniforms.uTime.value=time
  spray(dt,p,wet,rise)
  if(wet||Math.abs(p.x-riverX(p.z))<24){sim.advance(dt,p.x,p.z,wet,p.vx,p.vz);uniforms.uOrigin.value.set(...sim.origin)}
  else {sim.lastWet=false;sim.lastX=p.x;sim.lastZ=p.z}
 }
 // quality: 0 balanced, 1 smooth, 2 clear. The smooth preset uses sky
 // reflection and avoids the extra scene render entirely.
 function prepare(renderer,scene,cam,size,sun,day,skyMap,quality=0){
  light.copy(sun.position).sub(sun.target.position).normalize();uniforms.uSun.value.copy(light)
  uniforms.uDay.value=day;uniforms.uFog.value.copy(scene.fog.color);uniforms.uDensity.value=scene.fog.density
  uniforms.uSky.value=skyMap;uniforms.uHasSky.value=skyMap?1:0
  uniforms.uNear.value=cam.near;uniforms.uFar.value=cam.far;uniforms.uVP.value.copy(size);uniforms.uProjection.value.copy(cam.projectionMatrix)
  let near=Math.abs(cam.position.x-riverX(cam.position.z))<42&&cam.position.z>-1540&&cam.position.z<220
  if(near){
   viewProjection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   viewFrustum.setFromProjectionMatrix(viewProjection)
   near=group.children.some(strip=>viewFrustum.intersectsObject(strip))
  }
  const traceInterval=[.35,.8,.13][quality]??.35
  if(near&&day>.04&&(timeForTrace()-lastTrace>traceInterval||quality!==lastQuality)){
   lastTrace=timeForTrace();lastQuality=quality;traceCaustics(uniforms.uTime.value,[light.x,Math.max(.18,light.y),light.z],1.15,CAUSTIC_N,acc)
   for(let i=0;i<acc.length;i++){let v=Math.round(clamp(acc[i]/3,0,1)*255);causticData.set([v,v,v,255],i*4)}caustic.needsUpdate=true
  }
  function timeForTrace(){return uniforms.uTime.value}
  uniforms.uRef.value=0
  uniforms.uSteps.value=quality===2?12:8
  if(near&&quality!==1){
   const scale=quality===2?.55:.40
   let w=Math.max(1,Math.round(size.x*scale)),h=Math.max(1,Math.round(size.y*scale))
   if(!target)target=new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h),samples:0})
   if(target.width!==w||target.height!==h)target.setSize(w,h)
   const previousTarget=renderer.getRenderTarget(),wasVisible=group.visible
   try{group.visible=false;renderer.setRenderTarget(target);renderer.render(scene,cam)}
   finally{group.visible=wasVisible;renderer.setRenderTarget(previousTarget)}
   uniforms.uColor.value=target.texture;uniforms.uDepth.value=target.depthTexture;uniforms.uRef.value=1
  }
 }
 return {group,sim,profile,caustic,day:{value:1},tick,prepare,uniforms}
}
