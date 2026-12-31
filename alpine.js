const ar=rng(434)
function spruce(f,h,i,far=false){
 const lean=(ar()-.5)*h*.09
 f.stick([0,-.45,0],[lean,h,0],h*.026,0x51393b,.12)
 for(let j=0;j<9;j++){
 if(far&&j%3===1)continue;let t=j/9,y=h*(.19+t*.85),radius=h*(.255-.19*t)*(1+.14*sin(j*4+i))
 for(let n=0;n<7;n++){
 if(far&&n===5)continue;let a=n*.898+j*2.44+ar()*.36,L=radius*(.64+ar()*.54),x=sin(a)*L*.51+lean*t,z=cos(a)*L*.51
 let rot=[.18+ar()*.33,a,.06*ar()],Y=y+ar()*h*.065
 f.rock(x,Y,z,L*.36,L*.235,L*.61,[0x113942,0x1c4748,0x20444e,0x254f4b][(i+n)%4],rot)
 if(ar()>.14)f.rock(x,Y+L*.148,z,L*.345,L*.157,L*.57,ar()>.4?0xe6f5ff:0xc7ddf3,rot)
 }}
 f.rock(lean,h*.965,0,h*.045,h*.114,h*.046,snow)
}
function snowMat(){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.88})
 m.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wp=position;')
 s.fragmentShader=`varying vec3 wp;
 float snowHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float snowNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(snowHash(i),snowHash(i+vec2(1,0)),f.x),mix(snowHash(i+vec2(0,1)),snowHash(i+1.),f.x),f.y);}
 `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 a=wp.xz;
 float h=sin(a.x*1.2+sin(a.y*.9))+sin(a.y*.68+sin(a.x*2.))+.34*cos(a.y*4.7+a.x*2.3)+.16*cos(a.x*15.+a.y*16.);
 float ice=1.-smoothstep(4.,9.,length(a-vec2(0.,-65.))+.95*h);
 float edge=smoothstep(7.,14.,abs(a.y+40.)+.74*h)*smoothstep(60.,80.,a.x);
 diffuseColor.rgb*=vec3(.98,.99,1.)+h*.036-edge*vec3(.27,.19,.1);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.26,.39)+h*.035,ice*(.86-.12*h));
 float footprint=max(fwidth(a.x),fwidth(a.y));
 float grain=(snowNoise(a*vec2(2.3,6.8))-.5)*(1.-smoothstep(.035,.19,footprint));
 float driftNoise=snowNoise(a*.23)*.62+snowNoise(a*.71)*.38;
 diffuseColor.rgb*=.94+.12*driftNoise+grain*.10;
 `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 normal=normalize(normal+vec3(dFdx(grain),dFdy(grain),0.)*.16);
 `)
 }
 return m
}
function alpine(){
 let banks=new Form,trees=[],ro=rng(487)
 // Faceted rock walls with broken snow cornices
 function cliff(x,y,z,w,h,d){
 let layers=[],n=10,lean=ro()*.55-.26
 for(let j=0;j<5;j++){
 let row=[]
 for(let k=0;k<n;k++){
 let a=k*PI*2/n+j*.097,r=[1,.86,.63,.59,.14][j]*(.78+ro()*.39)
 row.push([x+w*(r*sin(a)+lean*j/4),y+h*([-.23,.39,.71,.77,.97][j]+ro()*.15),z+d*r*cos(a)])
 }
 layers.push(row)}
 let verts=[],cols=[]
 function tri(a,b,c,j){
 const tint=new T.Color(j>2||j===2&&ro()>.31?0xe3f4ff:[0x344557,0x41546a,0x2b404d,0x526679][Math.floor(ro()*4)])
 for(let v of [a,b,c]){verts.push(...v);cols.push(tint.r,tint.g,tint.b)}}
 for(let j=0;j<4;j++)for(let k=0;k<n;k++){
 let l=(k+1)%n,r=layers[j],s=layers[j+1];tri(r[k],r[l],s[k],j);tri(s[k],r[l],s[l],j)
 if(j===3)tri(s[k],s[l],[x+w*lean,y+h*1.11,z],4)}
 let geo=new T.BufferGeometry
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.computeVertexNormals()
 const index=banks.pos.length/3
 banks.pos.push(...verts);banks.col.push(...cols);banks.norm.push(...geo.attributes.normal.array)
 for(let k=0;k<verts.length/3;k++)banks.idx.push(index+k)
 }
 for(let d of [-1,1]){
 for(let j=0;j<19;j++){
 let x=70+j*6,z=-40+d*(23+5*sin(j*.7+d)+ro()*5),h=8+ro()*18
 cliff(x,hill(x)-2,z,6+ro()*7,h,7+ro()*3)
 walls.push({x,z,w:4,d:5,angle:0})
 }
 for(let j=0;j<33;j++){
 let x=68+ro()*110,z=-40+d*(11.9+ro()*6)
 trees.push([x,z,.31+ro()**1.6*.97])
 }
 for(let j=0;j<115;j++){
 let x=67+ro()*110,z=-40+d*(10.9+ro()*3.6),r=.17+ro()**3*2
 banks.rock(x,hill(x),z,r,r*.84,r*.65,0x40586a,ro()*6)
 banks.rock(x,hill(x)+r*.48,z,r*.95,r*.52,r*.62,snow,ro()*.4)
 }}

 for(let i=0;i<25;i++){
 let a=PI*(.68+1.64*i/24),r=12.5+ro()*3,x=sin(a)*r,z=-65+cos(a)*r
 if(z> -66&&abs(x)<16)continue
 trees.push([x,z,.68+ro()*.91])
 if(i%3===0)cliff(x,0,z,2,2+ro()*4,2.3)
 }
 for(let j=0;j<6;j++){
 let f=new Form;spruce(f,7+j*.63,j)
 let src=f.mesh(null),pts=trees.filter((_,k)=>k%6===j),obj=new T.InstancedMesh(src.geometry,src.material,pts.length)
 pts.forEach(([x,z,k],i)=>{let m=new T.Object3D;m.position.set(x,height(x,z),z);m.rotation.y=ro()*6;m.scale.setScalar(k);m.updateMatrix();obj.setMatrixAt(i,m.matrix)})
 obj.castShadow=obj.receiveShadow=true;scene.add(obj)}
 banks.mesh(scene)
}
let shadowTime=-1,pass,quality39=0
const scales39=[.85,.68,1]
function renderAlpine(){
 r.shadowMap.autoUpdate=false; if(now-shadowTime>=(isTouch&&quality39===1?.075:.032)){r.shadowMap.needsUpdate=true;shadowTime=now}
 let size=r.getDrawingBufferSize(new T.Vector2)
 if(size.x>960)size.multiplyScalar(scales39[quality39]).floor()
 if(!pass){
 let target=new T.WebGLRenderTarget(size.x,size.y,{depthTexture:new T.DepthTexture(size.x,size.y),samples:0})
 let mat=new T.ShaderMaterial({uniforms:{warp:{value:new T.Vector4(0,0,0,0)},pic:{value:target.texture},depthMap:{value:target.depthTexture},dims:{value:size},invProj:{value:new T.Matrix4()},camWorld:{value:new T.Matrix4()},fogTint:{value:scene.fog.color},lightPhase64:{value:phase64},fast64:{value:false},envSun:atmosphere.sun,envTime:atmosphere.time,envSnow:atmosphere.snow},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
 varying vec2 v;uniform vec4 warp;uniform sampler2D pic,depthMap;uniform vec2 dims;uniform mat4 invProj,camWorld;uniform vec3 fogTint;uniform float envTime,envSnow;uniform vec3 envSun;uniform vec4 lightPhase64;uniform bool fast64;
 float dist(vec2 p){return .15/(1.-texture2D(depthMap,p).r*.999717);}
 void main(){
 vec2 src=v;
 if(warp.z>0.){
  vec2 aspect=vec2(dims.x/dims.y,1.);
  vec2 delta=(v-warp.xy)*aspect/warp.z;
  float d=length(delta);
  float falloff=1.-smoothstep(.28,1.,d);
  if(warp.w>0.)src.x+=warp.z*.006*warp.w*falloff*sin(48.*delta.y-envTime*9.+3.*sin(delta.x*11.));
  else src+=delta/aspect*warp.z*warp.w*.32*falloff*smoothstep(.22,.44,d);
 }
 vec3 c=texture2D(pic,src).rgb,b=vec3(0.);
 float z=dist(v),occ=0.;
 for(int i=0;i<5;i++){
 if(fast64 && i>=3)break;
 float j=float(i)*2.;vec2 o=vec2(sin(j*2.4),cos(j*2.4))/dims;
 float diff=z-dist(v+o*(3.+.81*j));
 occ+=smoothstep(.09,.49,diff)*(1.-smoothstep(.52,2.,diff));
 vec3 t=texture2D(pic,v+o*(2.+j*1.5)).rgb;
 b+=t*smoothstep(.78,1.,max(max(t.r,t.g),t.b));}
 float weight=fast64?1.5:1.;
 c=c*(1.-.079*occ*weight)+b*.028*weight;
 float raw=texture2D(depthMap,v).r;
 if(raw<.9999){
  vec4 q=invProj*vec4(v*2.-1.,raw*2.-1.,1.);q/=q.w;
  vec3 world=(camWorld*q).xyz;float d=length(q.xyz);
  float low=exp(-max(0.,world.y-camWorld[3].y+4.)*.12);
  float drape=.63+.21*sin(world.x*.071+world.z*.049+envTime*.17)+.16*sin(world.z*.113-envTime*.11);
  float mist=smoothstep(12.,118.,d)*low*drape*(.23+envSnow*.19);
  float scatter=fast64?0.:pow(max(0.,dot(normalize(world-camWorld[3].xyz),envSun)),5.);
  vec3 haze=fogTint+mix(vec3(.13,.12,.09),vec3(.37,.14,.045),lightPhase64.x)*scatter*lightPhase64.z*(1.-lightPhase64.y);
  c=mix(c,haze,mist+scatter*.085*smoothstep(9.,75.,d));
  // Keep shaded snow cool and highlights warm without tinting dark silhouettes.
  float luma=dot(c,vec3(.25,.62,.13));
  float shade=smoothstep(.04,.16,luma)*(1.-smoothstep(.22,.54,luma));
  c*=1.+shade*vec3(-.074,.002,.084)*lightPhase64.z;
  c+=smoothstep(.4,.92,luma)*vec3(.055,.019,.003)*lightPhase64.x;
 }
 c=mix(vec3(dot(c,vec3(.25,.62,.13))),c,1.092);
 c*=1.045-.43*dot(v-.5,v-.5);
 gl_FragColor=vec4(max(c,vec3(0.)),1.);
 #include <colorspace_fragment>
 }`})
 let quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);quad.frustumCulled=false
 pass={quad,target}
 }
 pass.quad.material.uniforms.dims.value.copy(size);pass.target.setSize(size.x,size.y)
 let u=pass.quad.material.uniforms;u.fast64.value=quality39===1;u.invProj.value.copy(cam.projectionMatrixInverse);u.camWorld.value.copy(cam.matrixWorld)
 const warp=u.warp.value;warp.z=0
 for(let j=elements.length-1;j>=0;j--){
  const e=elements[j],fire=e.k==='f'
  if(!fire&&e.k!=='o'||e.t>=(fire?2.92:2.6))continue
  const pos=V(e.x,e.y+(fire?2.3:e.core.position.y),e.z).applyMatrix4(cam.matrixWorldInverse)
  if(pos.z>=-3)continue
  const radius=-2.8*cam.projectionMatrix.elements[5]/pos.z
  pos.applyMatrix4(cam.projectionMatrix)
  warp.set(.5+.5*pos.x,.5+.5*pos.y,radius,unit37(e.t*5)*(fire?unit37((2.92-e.t)*3):-unit37((2.6-e.t)*4)))
  break
 }
 riverWater.prepare(r,scene,cam,size,sun,atmosphere.day.value,worldSky.material.map,quality39)
 r.setRenderTarget(pass.target);r.render(scene,cam);r.setRenderTarget(null);r.render(pass.quad,cam)
}
function trial(){
 clearElements();stopRun();keys.clear();nav=null;look=false;angle=.05;pitch=.87;zoom=22;relocate(0,-62);p.face=PI;p.action=null;cool=0;pointer.set(0,.45)
 for(let [i,b] of animals.entries()){Object.assign(b,{x:[-5,1,5][i],z:[-65,-69,-64][i],hp:6,stun:0,dead:0,face:0})}
 toast('霜林试炼 · T 星链　R 冰晶　F 火环　X 重置')
}
