// Timed spell fronts share world-space geometry in the village and arena.
const elements=[],palette38={f:0xff5712,t:0x64aaff,u:0x46ffbd,i:0xff8726,o:0xbb62ff}
const foes38=()=>battle?foes():animals.filter(a=>a.hp>0)
function clearElements(){
 for(let e of elements){e.bits.dispose();discard(e.root)}
 elements.length=0
}
function ground38(e){
 let geo=new T.PlaneGeometry(2*e.r,2*e.r,32,32).rotateX(-A),pos=geo.attributes.position
 for(let i=0;i<pos.count;i++)pos.setY(i,floorAt(e.x+pos.getX(i),e.z+pos.getZ(i))-e.y+.058)
 let mat=new T.ShaderMaterial({depthWrite:false,transparent:true,uniforms:{t:{value:0},tint:{value:new T.Color(e.col)},kind:{value:'ftuio'.indexOf(e.k)}},
 vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform float t;uniform vec3 tint;uniform int kind;varying vec2 v;
 float h(vec2 x){return fract(sin(dot(x,vec2(41.5,73.2)))*9123.5);}
 float noise(vec2 p){vec2 q=floor(p),s=fract(p);s=s*s*(3.-2.*s);return mix(mix(h(q),h(q+vec2(1,0)),s.x),mix(h(q+vec2(0,1)),h(q+1.),s.x),s.y);}
 void main(){
 float d=length(v),a=atan(v.y,v.x),n=noise(v*9.)*.58+noise(v*24.)*.31+noise(v*79.)*.11;
 float r=d+.17*(n-.5),m=1.-smoothstep(.82,1.,r),energy=0.,alpha=.0;
 vec3 base=vec3(.026,.008,.018);
 if(kind==0){
 float swirl=sin(4.*a+16.*d+5.*n-8.*t);
 energy=(smoothstep(.38,.94,swirl)*n+.28)*clamp(3.-t,0.,1.)+pow(n,5.);
 alpha=m*smoothstep(0.,.41,t-r*.32)*(1.-smoothstep(2.65,5.,t));
 }else if(kind==3){
 float b=t-1.06;
 float crack=abs(sin(a*9.+3.8*n+3.*d));
 energy=(1.-smoothstep(.01,.12,crack)+.64*pow(n,3.)+exp(-abs(r-b*3.)*22.)*3.)*exp(-max(b,0.)*.77);
 alpha=b<0.?0.:m*(1.-smoothstep(2.8,5.,b))*smoothstep(0.,.1,b-d*.16);
 }else if(kind==4){
 energy=.06+.85*pow(abs(sin(a*2.+13.*d+1.7*n+t*5.)),9.);
 alpha=m*smoothstep(0.,.32,t)*(1.-smoothstep(2.3,2.84,t));
 }else{
 energy=.82;alpha=m*exp(-abs(r-t*2.3)*16.)*.74;
 }
 gl_FragColor=vec4(base+(tint+.16*energy)*energy,alpha*.86);
 }`})
 const m=new T.Mesh(geo,mat);m.userData.dispose=true;e.root.add(m);return m
}
// Tapered strips with a narrow hot core and a feathered outer edge.
function silk38(e,color,n=48){
 let geo=new T.PlaneGeometry(1,1,n,1),p=geo.attributes.position
 const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,
 uniforms:{col:{value:new T.Color(color)},power:{value:1}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 v;uniform vec3 col;uniform float power;
 void main(){float s=abs(2.*v.y-1.),a=pow(max(.0,1.-s),2.);
 gl_FragColor=vec4(col+pow(a,7.)*.9,power*a*smoothstep(0.,.17,v.x));}`})
 let m=new T.Mesh(geo,mat);m.frustumCulled=false;m.userData.dispose=true;e.root.add(m)
 return (alpha,fn)=>{
  m.visible=alpha>.005;if(!m.visible)return
  mat.uniforms.power.value=alpha
  for(let j=0;j<=n;j++){
   let u=j/n,[x,y,z,w,dx=0,dy=1,dz=0]=fn(u,j)
   w*=.08+.92*sin(PI*u)**.57
   p.setXYZ(j,x+w*dx,y+w*dy,z+w*dz);p.setXYZ(j+n+1,x-w*dx,y-w*dy,z-w*dz)
  }
  p.needsUpdate=true
 }
}
function unleash(k){
 let marks=foes38().filter(a=>D(a.x,a.z)<14).sort((a,b)=>D(a.x,a.z)-D(b.x,b.z))
 const well=battle&&k==='i'&&elements.find(e=>e.k==='o'&&e.t<2.6)
 let local=k==='t'||k==='u',target=well||battle?.b||marks[0]||(!showcase&&closestWild60(12))
 let x=local?p.x:target?.x??p.x+sin(p.face)*5,z=local?p.z:target?.z??p.z+cos(p.face)*5
 let y=floorAt(x,z),root=group(scene,x,y,z),col=palette38[k],r={t:5,f:5,u:8,i:4.4,o:5}[k]
 let e={k,x,y,z,r,col,root,t:0,life:{f:5,u:1.26,t:1.56,i:6.06,o:3.35}[k],marks,hit:new Set(),tick:0,well}
 if(battle&&k==='u'){
  const fire=elements.find(a=>a.k==='f'&&!a.done&&hypot(x-a.x,z-a.z)<r+a.r)
  if(fire)fireTwister60(fire)
 }
 if(well){well.linked=true;reaction60('星陨坍缩')}
 e.ground=ground38(e)
 e.light=spellLamp(col);root.add(e.light)
 e.bits=new T.InstancedMesh(gem,new T.MeshBasicMaterial({color:0xffffff}),180)
 e.bits.count=0;e.bits.frustumCulled=false;root.add(e.bits)
 e.ring=stain(root,col,2*r,.5,true,seal);e.ring.position.y=.09
 e.star=glow(root,0,1,0,4,col,.64)
 e.strips=Array.from({length:k==='t'?0:11},(_,i)=>silk38(e,i%4===0?0xffeedc:col))
 if(k==='t'){lightning38(e);fieldSpell63(e)}
 if(k==='f'){
  e.steam=waves.some(w=>hypot(x-w.x,z-w.z)<6.5)||!!battle?.ice.some(a=>hypot(x-a.x,z-a.z)<6)
  meltWave(e);fieldSpell63(e)
  if(battle)for(let a of battle.ice)if(hypot(x-a.x,z-a.z)<6){a.life=0;burst(a.x,a.z,0xffde97,2)}
  e.flames=Array.from({length:44},(_,j)=>{
   let m=glow(root,0,0,0,1,e.steam&&j%3===0?0x9aefff:j%3?0xff4512:0xffc422)
   m.material.map=vapor37??=coldMist();return m
  })
 }
 if(k==='o'||k==='i'){
  let shell=new T.ShaderMaterial({
   uniforms:{lava:{value:k==='i'}},
   vertexShader:'varying vec3 v;varying float edge;void main(){v=position;edge=1.-abs(normalize(normalMatrix*normal).z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 v;varying float edge;uniform bool lava;
   void main(){
    vec3 p=v+.044*sin(v.yzx*17.);
    float vein=abs(sin(p.x*7.+p.z*5.)+sin(p.y*9.-p.x*3.)+.3*cos(p.z*7.));
    float heat=1.-smoothstep(.01,.32,vein);
    vec3 c=lava?vec3(.22,.026,.009)+vec3(2.,.63,.065)*(heat+pow(edge,2.)*2.):vec3(.012,.002,.038)+vec3(.83,.32,1.4)*pow(edge,2.);
    gl_FragColor=vec4(c,1.);}`})
  e.core=new T.Mesh(new T.IcosahedronGeometry(1,k==='i'?1:3),shell)
  e.core.userData.dispose=true;root.add(e.core)
 }
 mantle58(e);elements.push(e);if(simReady&&!showcase)weatherSpell(e);chime(k==='i'?'heavy':k)
}
const sprite38=new T.Object3D(),color38=new T.Color()
function bit38(e,x,y,z,s,c,a,h=s){
 let i=e.bits.count++
 sprite38.position.set(x,y,z);sprite38.rotation.set(a*.35,a,a*.76)
 sprite38.scale.set(s,h,s);sprite38.updateMatrix()
 e.bits.setMatrixAt(i,sprite38.matrix);e.bits.setColorAt(i,color38.set(c))
}
function lightning38(e){
 let chain=e.marks.length?e.marks:[-.89,0,.89].map(a=>({x:e.x+6*sin(p.face+a),z:e.z+6*cos(p.face+a)}))
 e.links=chain.map(b=>({b,flash:glow(e.root,0,0,0,4,0x47ceff),rays:Array.from({length:13},(_,j)=>silk38(e,j===1?0xffffff:0x59acff,28))}))
}
function shock38(e,t){
 let from=V(0,1.22,0)
 for(let [i,{b,flash,rays}]of e.links.entries()){
  let u=t-.085*i,to=V(b.x-e.x,floorAt(b.x,b.z)-e.y+(b===battle?.b?2.3:1)+(b.air||0),b.z-e.z)
  let intensity=unit37((1.34-u)*2)*unit37(u*13)*(.65+.35*sin(33*u)**2)
  flash.position.copy(to);flash.scale.setScalar(4*intensity)
  if(u>.16&&b.hp&&!e.hit.has(b)){
   const ice=battle&&(onSheet(b)||onIce(b)||b.chill>now)
   e.hit.add(b);damage38('t',b,ice?37:15,ice?.58:.35,3);chime('hit')
   if(ice){reaction60('冰雷传导');burst(b.x,b.z,0x7bffff,2)}
   if(onSheet(b))b.stun=max(b.stun,.58)
  }
  let seed=Math.floor(t*19)+i*49,dx=to.x-from.x,dz=to.z-from.z,l=hypot(dx,dz)||1
  for(let [j,ray] of rays.entries()){
   let branch=j>=2,start=branch?.12+(j-2)*.16:0
   if(j>=9){
    const angle=j*2.4+seed*.17,spread=unit37((u-.12)*9)
    ray(intensity*spread,(f,n)=>{
     const d=f*spread*2.5,q=.18*sin(seed+n*n)*sin(PI*f)
     return [to.x+d*sin(angle)+q,to.y*(1-f)+.09+q,to.z+d*cos(angle)-q,.105*(1-f),cos(angle),.5,-sin(angle)]
    })
    continue
   }
   if(j>=7){
    ray(intensity*(j===7?.58:1.42)*(.65+.35*cos(22*u)),(f,n)=>{
     let q=n*n*9.39+seed
     return [to.x+f*(i-1)*3+sin(q)*.36*sin(f*PI),to.y+f*9,to.z+.47*cos(q*1.7)*sin(f*PI),j===7?.51:.108,1,0,.25]
    })
    continue
   }
   ray(intensity*(j===0?.59:1.35),(f,n)=>{
    let q=(start+f*(branch?.19:1))*unit37(u*7)
    let jitter=(n===0||n===28?0:sin(n*n*1.8+seed*16+(branch?j:0))*.21+.18*sin(2*n+seed)*sin(q*PI))
    let side=jitter+(branch?(j%2?1:-1)*f*1.27:0)
    return [from.x+dx*q+side*dz/l,from.y+(to.y-from.y)*q+jitter*.7-(branch?f*.96:0),from.z+dz*q-side*dx/l,j===0?.38:branch?.048:.11,dz/l,.38,-dx/l]
   })
  }
  for(let j=0;j<24;j++){
   let a=j*2.4,r=((u+j*.053)% .58)*3
   bit38(e,to.x+sin(a)*r,to.y+r*sin(j*43),to.z+cos(a)*r,.027*intensity,j%2?0x94faff:0xffffff,a,.13*intensity)
  }
  if(!i){e.light.position.copy(to);e.light.intensity=44*intensity}
  from=to
 }
}
function damage38(k,a,n,stun,training=1){
 if(battle)strikeEnemy(a,n*gearStats().spell[k],stun)
 else {a.hp=max(0,a.hp-training);a.flash=.13;a.stun=max(stun,a.stun);a.dead=.43}
}
function field38(e,dt){
 let {t,k,x,z,r}=e,wind=k==='u',meteor=k==='i',fire=k==='f'
 let end=wind?.81:meteor?1.06:2.6
 if(e.done)return
 for(let a of foes38()){
  let dx=x-a.x,dz=z-a.z,d=hypot(dx,dz)
  if(battle?.open&&a.air>2&&!meteor)continue
  if(d>r*(wind?min(1,t/.405):1)+1)continue
  if(wind&&!e.hit.has(a)){
   e.hit.add(a);damage38(k,a,11,.26,2)
   let push=a===battle?.b?.9:3
   if(battle?.open)advanceFoe63(a,-dx*push/(d||1),-dz*push/(d||1),a===battle.b?.8:.5)
   else{a.x-=dx*push/(d||1);a.z-=dz*push/(d||1)}
   if(battle&&a!==battle.b)a.lift=.6
  }
  if(!wind&&!meteor){
   let pull=min(1,dt*(a===battle?.b?.32:2.3)*(e.linked?3:1))
   if(battle?.open)advanceFoe63(a,dx*pull,dz*pull,a===battle.b?.8:.5)
   else{a.x+=dx*pull;a.z+=dz*pull}
   if(fire&&e.tick<=now)damage38(k,a,4,0)
  }
  if(t>=end&&!wind&&!fire)damage38(k,a,meteor?(e.well?76:36):23,.5,4)
 }
 if(e.tick<=now)e.tick=now+.43
 if(t>=end){
  e.done=true
  if(!wind&&!fire){
   chime('heavy')
   if(battle){battle.shake=max(battle.shake,meteor?.36:.23);burst(x,z,e.col,r)}
   if(meteor){meltWave(e);fieldSpell63(e)}
  }
 }
}
function tickElements(dt){
 for(let i=elements.length-1;i>=0;i--){
  let e=elements[i],t=e.t+=dt,{k,r,root,star,ring,light,bits,core}=e
  if(t>=e.life){bits.dispose();discard(root);elements.splice(i,1);continue}
  e.ground.material.uniforms.t.value=t
  let f=unit37(t*6)*unit37((e.life-t)*3)
  bits.count=0
  light.position.set(0,2,0);light.intensity=24*f
  ring.rotation.y=t*.63;ring.material.opacity=.67*f;star.material.opacity=.7*f
  if(k==='t')shock38(e,t)
  else field38(e,dt)
  if(k==='f'){
   let s=f*unit37((2.92-t)*3)
   ring.material.opacity=.49*s;star.material.opacity=.83*s;light.intensity=(48+9*sin(t*32))*s
   for(let [j,m]of e.flames.entries()){
    let u=(t*.81+j*.618)%1,a=j*2.4+t*3+u*2+sin(j*18)*1.6,d=3.8-2.05*u+sin(j*71)*.55
    m.position.set(sin(a)*d,u*u*4+.23,d*cos(a));m.material.rotation=-a*.36
    m.scale.set(1.66+u,2.33+u,1);m.material.opacity=s*(1-u)*.79
   }
   e.strips.forEach((ray,j)=>ray(s*.88,u=>{
    let a=j*2.4+t*3.4+u*3.2,d=2.46+sin(j*72)*1.38+.44*sin(a*3)-u*.7
    return [d*sin(a),.13+u*u*(2.8+sin(j))+.13*sin(a*7),d*cos(a),.12+.68*(1-u),.31*sin(a),1,.31*cos(a)]
   }))
   for(let j=0;j<120;j++){
    let a=j*2.4+t*2.8,u=(t*.63+j*.618)%1,d=2.9+sin(j*31)+u
    bit38(e,sin(a)*d,u*(4+sin(j*8)),cos(a)*d,.045*(1-u)*f,j%3?0xff8815:0xffe68a,a,.118*(1-u)*f)
   }
  }
  if(k==='u'){
   let d=r*min(1,t/.405),s=f*unit37((.95-t)*2.2)
   ring.material.opacity=.33*s;ring.scale.setScalar(2*d);light.intensity=34*s
   e.strips.forEach((ray,j)=>ray(s*1.5,u=>{
    let a=j*2.4+6.5*t+u*2.9,l=d*(.64+.12*(j%3)+.14*u)
    return [sin(a)*l,.86+.58*sin(2*a+j)+.64*u,cos(a)*l,.11+.55*u,sin(a),.71*cos(a+j),cos(a)]
   }))
   for(let j=0;j<154;j++){
    let a=j*2.4+t*2.8,l=d*(.78+.24*sin(j*47)),h=.34+sin(j*17)**2*1.7
    bit38(e,l*sin(a),h*f,l*cos(a),f*.056,j%4?0xcfffff:0x387f61,a,.17*f)
   }
  }
  if(k==='i'){
   let b=t-1.06,v=max(0,b),a=max(-b,0),impact=Math.exp(-5*v)
   ring.material.opacity=b<0?.94*f:.58*impact
   ring.scale.setScalar(b<0?9.3:9.3+v*6)
   core.visible=b<0;core.position.set(-3.6*a,12*a+.62,-5*a);core.rotation.set(t*4,t*7,0)
   star.position.copy(core.position);star.scale.setScalar(b<0?5:13*impact)
   light.position.copy(core.position);light.position.y+=1;light.intensity=b<0?56:148*impact
   e.strips.forEach((ray,j)=>ray(b<0?1.34:impact,u=>{
    let q=j*2.4+u*4+9*t,l=.94+u*.45
    if(b>=0)return [sin(q)*v*13,.24+sin(q*6)*.17,cos(q)*v*13,.74,sin(q),.27,cos(q)]
    return [core.position.x+sin(q)*l-u*2,core.position.y+u*6-.5,core.position.z+cos(q)*l-u*2,.47,cos(q),.32,-sin(q)]
   }))
   if(b>=0&&b<1.7)for(let j=0;j<158;j++){
    let q=j*2.4,l=v*(2.4+5.2*sin(j*8)**2),h=.32+v*(2+10*cos(j*16)**2)-9*v*v
    if(h>0)bit38(e,sin(q)*l,h,cos(q)*l,.038+.128*sin(j)**4,j%4?0xffb136:0x552e28,q+v*6,.26)
   }
  }
  if(k==='o'){
   let v=max(0,t-2.6),s=f*unit37((2.6-t)*4),w=1+.14*sin(6*t)
   let altitude=1.4+3.48*unit37(t*2.3)*unit37((2.6-t)*3)
   core.position.y=altitude;core.scale.setScalar(s*1.13*w);core.visible=s>0
   star.position.y=altitude;star.scale.setScalar(v?11*Math.exp(-6*v):7*s)
   ring.material.opacity=.63*s;ring.rotation.y=-t*1.9
   e.strips.forEach((ray,j)=>ray(f*(j%3?1:1.46),u=>{
    let a=j*2.4+u*5-t*4,l=v?v*10:j<4?1.35*w:1.19+u*u*4.45
    let y=j<4?altitude:altitude*(1-u*u)+.28
    return [l*sin(a),y+.68*cos(a+j)+.32*sin(j),l*cos(a),.29,sin(a),.53,cos(a)]
   }))
   for(let j=0;j<112;j++){
    let u=(j*.619+t*.62)%1,a=j*2.4+t*4+u*4,d=v?v*9:5.6-4.7*u
    bit38(e,d*sin(a),.3+u*altitude+.25*sin(a),d*cos(a),.098*f,j%3?0x79519b:0xe19aff,a,.18*f)
   }
  }
  if(e.mantle){
   e.mantle.material.uniforms.age.value=t
   e.mantle.visible=t<({f:2.92,u:1.21,i:1.83,o:2.6}[k])
   if(k==='o')e.mantle.position.y=core.position.y
  }
  bits.instanceMatrix.needsUpdate=true;if(bits.instanceColor)bits.instanceColor.needsUpdate=true
 }
}

// Emitters are transforms only. Keep the scene's shader light count constant.
function spellLamp(col){
 const o=new T.Object3D()
 o.color=new T.Color(col);o.intensity=0
 return o
}
// Submit one small offscreen draw before play. Keep a bounded set of compiled
// material variants alive; temporary meshes and instance buffers are released.
const variants39=new Map()
function prepareSpells(){
 const sample=animals[0],model=sample.model.root,visible=model.visible
 const target=new T.WebGLRenderTarget(48,48)
 for(const k of 'ftuio')unleash(k)
 iceWave();tickElements(.18);tickWaves(.18)
 model.visible=true;frostCoat(sample,.6)
 r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null)
 function retain(o){
  const m=o.material
  if(!m)return
  const key=r.properties.get(m).currentProgram
  if(key&&!variants39.has(key))variants39.set(key,m)
 }
 for(const e of elements)e.root.traverse(retain)
 waves[0].o.traverse(retain);model.traverse(retain)
 model.visible=visible;clearElements();clearWaves();target.dispose()
}
function release39(m){
 if(variants39.get(r.properties.get(m).currentProgram)!==m)m.dispose()
}
function mixLamps(){
 for(const list of [waves,elements])for(const effect of list){
  const src=effect.light
  let dst=lights[0]
  for(let i=1;i<3;i++)if(lights[i].intensity<dst.intensity)dst=lights[i]
  if(src.intensity<=dst.intensity)continue
  dst.position.copy(src.position).add(src.parent.position)
  dst.color.copy(src.color);dst.intensity=src.intensity
 }
}
