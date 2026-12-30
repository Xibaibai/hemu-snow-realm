// Expanding frost fronts. All distances are world units and timers are simulation seconds.
const waves=[],grove=[],freezeCoats=new Map(),rime=new Set()
const tint37=new T.Color()
let vapor37
function coldMist(){
 return tex(128,(c,n)=>{
  let rnd=rng(80)
  for(let i=0;i<180;i++){
   let a=i*2.4,r=42*rnd(),x=64+r*sin(a),y=64+r*cos(a),g=c.createRadialGradient(x,y,0,x,y,19)
   g.addColorStop(0,'#e3ffff35');g.addColorStop(1,'#a5edff00')
   c.fillStyle=g;c.fillRect(x-19,y-19,38,38)
  }
 })
}
const unit37=x=>max(0,min(1,x))
let fissures
function crackMap(){
 const canvas=document.createElement('canvas'),n=1024
 canvas.width=canvas.height=n
 const c=canvas.getContext('2d'),rnd=rng(312)
 c.translate(512,512)
 function crack(x,y,a,len,w){
  for(let j=0;j<len;j++){
   a+=(rnd()-.5)*.76
   let l=8+rnd()*16,X=x+sin(a)*l,Y=y+cos(a)*l
   c.beginPath();c.moveTo(x,y);c.lineTo(X,Y)
   for(let s of [5,1,.38]){
    c.lineWidth=w*s*(1-j/len)+.55;c.strokeStyle=s===5?'#aadfff30':s===1?'#caffffb0':'white';c.stroke()
   }
   if(w>1&&rnd()<.35)crack(X,Y,a+(rnd()<.5?-1:1)*.96,Math.ceil(rnd()*10),w*.45)
   x=X;y=Y
  }
 }
 for(let i=0;i<22;i++)crack(0,0,i*2.4,19+rnd()*20,2+rnd()*3)
 for(let j=0;j<16000;j++)c.fillRect(rnd()*1024-512,rnd()*1024-512,rnd()*2,rnd()*2)
 return new T.CanvasTexture(canvas)
}
function sheet(x,z){
 let geo=new T.PlaneGeometry(14,14,40,40).rotateX(-A),pos=geo.attributes.position
 for(let j=0;j<pos.count;j++)pos.setY(j,floorAt(x+pos.getX(j),z+pos.getZ(j))+.045)
 let mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
 uniforms:{lines:{value:fissures??=crackMap()},age:{value:0},fade:{value:1}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform sampler2D lines;uniform float age,fade;varying vec2 v;
 void main(){
 vec2 p=v-.5;float a=atan(p.y,p.x);
 float d=length(p)*14.+.13*sin(a*17.)+.09*cos(a*39.);
 float front=min(6.45,age*16.);float mask=1.-smoothstep(front-.42,front+.2,d);
 float edge=exp(-abs(d-front)*3.)*max(.0,1.-age);
 float crack=texture2D(lines,v).a;
 float veins=texture2D(lines,v.yx*.76+.13).a;
 // Six branching rays lead the freeze. A second pulse follows the shattering spikes.
 float radius=length(p)*14.;
 float axis=abs(fract(a*.95492966+.5)-.5)*1.04719755;
 vec2 spoke=radius*vec2(cos(axis),sin(axis));
 float branch=abs(fract((spoke.x-spoke.y*.58)*.82+.5)-.5);
 float rays=(1.-smoothstep(.015,.12,min(spoke.y,branch+spoke.y*.085)))
            *smoothstep(.35,1.45,radius);
 float burst=exp(-abs(age-.84-radius/16.)*13.);
 float rim=1.-smoothstep(.0,.13,abs(radius-6.28));
 float gleam=pow(.5+.5*cos(p.y*45.+p.x*21.+sin(12.*p.x)-age*1.4),8.);
 vec3 ice=mix(vec3(.015,.14,.34),vec3(.18,.69,.97),gleam*.19+veins*.48+.19);
 ice+=vec3(.42,1.35,1.76)*(crack*(.67+edge+burst)+edge);
 ice+=vec3(.58,.88,1.)*(rays*(.25+edge+burst)+rim*.55+burst*.14);
 float opacity=mask*(.49+.27*crack+.18*veins+.16*rays+.22*rim)+edge*.5;
 gl_FragColor=vec4(ice,clamp(opacity*fade,0.,1.));}`})
 let m=new T.Mesh(geo,mat);m.userData.dispose=true;return m
}
// Uneven shoulders, alternating facets and narrow bright seams in one instanced draw.
function needles(count){
 let pts=[],rgb=[]
 const shoulder=[.61,.74,.64,.79,.67,.72],tip=[.48,1,.08]
 const facet=[[.05,.34,.83],[.42,1,1.46],[.09,.58,1],[.035,.2,.66],[.25,.85,1.38],[.08,.48,.92]]
 const at=(j,y,r)=>[r*sin(j*PI/3)+y*.21,y,r*cos(j*PI/3)]
 const blend=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t)
 const tri=(a,b,c,u,v,w)=>{pts.push(...a,...b,...c);rgb.push(...u,...v,...w)}
 for(let i=0;i<6;i++){
  let j=(i+1)%6,a=at(i,0,1),b=at(j,0,1),c=at(i,shoulder[i],.77),d=at(j,shoulder[j],.77)
  let foot=blend(a,b,.035),ridge=blend(c,d,.085)
  let col=facet[i],base=[.012,.055,.24],light=[1.35,1.9,2],top=blend(col,light,i%2?.34:.12)
  tri(a,foot,c,base,base,light)
  tri(foot,ridge,c,base,light,light)
  tri(foot,b,ridge,base,base,col)
  tri(b,d,ridge,base,col,col)
  tri(c,ridge,tip,light,light,light)
  tri(ridge,d,tip,top,col,light)
 }
 let geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 let batch=new T.InstancedMesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),count)
 batch.userData.dispose=true;batch.frustumCulled=false;batch.count=0;return batch
}
function frostCoat(a,amount){
 if(!freezeCoats.has(a)){
  let parts=[]
  a.model.root.traverse(m=>{
   if(!m.isMesh||m.material.transparent)return
   let orig=m.material,mat=orig.clone(),level={value:0}
   mat.onBeforeCompile=s=>{
    s.uniforms.coat37=level
    s.vertexShader='varying vec3 frostLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfrostLocal=position;')
    s.fragmentShader='varying vec3 frostLocal;uniform float coat37;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float frostMask=smoothstep(0.,.36,coat37*1.4-.55+.32*sin(frostLocal.y*8.)+.14*cos(frostLocal.x*24.));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.78,1.)+.28*abs(frostLocal.x),frostMask*.9);`)
   }
   parts.push({m,orig,mat,level});m.material=mat
  })
  freezeCoats.set(a,parts)
 }
 for(let part of freezeCoats.get(a))part.level.value=amount
}
function iceWave(){
 let {x,z}=p,o=group(scene,x,0,z),ground=sheet(x,z),batch=needles(640),rnd=rng(173)
 o.add(ground,batch)
 let spikes=[],fog=[],trees=grove.filter(t=>hypot(x-t.x,z-t.z)<6.5)
 for(let i=0;i<34;i++){
  let a=i*2.4,d=2.6+rnd()*3.54,X=sin(a)*d,Z=cos(a)*d,Y=floorAt(x+X,z+Z)
  let start=d/16+rnd()*.09,h=.8+rnd()*1.9
  spikes.push({a,X,Y,Z,start,h})
  if(i%2===0){
   let plume=glow(o,X,Y+.3,Z,3,0x8defff,0)
   plume.material.map=vapor37??=coldMist()
   fog.push(plume)
  }
 }
 let light=spellLamp(0x59edff);light.position.y=2;o.add(light)
 waves.push({x,z,o,ground,batch,spikes,fog,light,trees,hits:new Map(),age:0,life:5.5})
 chime('r')
}
function meltWave(a){for(let w of waves)if(hypot(w.x-a.x,w.z-a.z)<6.5)w.life=min(w.life,.26)}
function onSheet(a){return waves.some(w=>w.life>.3&&hypot(a.x-w.x,a.z-w.z)<min(w.age*16,6.36))}
function clearWaves(){for(let w of waves)w.life=0;tickWaves(0)}
const stamp37=new T.Object3D()
function tickWaves(dt){
 let coats=new Map()
 for(let t of rime){
  t.tree.setColorAt(t.j,tint37.setRGB(1,1,1));t.tree.instanceColor.needsUpdate=true
 }
 rime.clear()
 for(let i=waves.length-1;i>=0;i--){
  let w=waves[i],{x,z,batch,ground}=w,t=w.age+=dt,fade=unit37((w.life-=dt)*2)
  if(w.life<=0){batch.dispose();discard(w.o);waves.splice(i,1);continue}
  ground.material.uniforms.age.value=t;ground.material.uniforms.fade.value=fade
  w.light.intensity=fade*(38*Math.exp(-4*t)+20*Math.exp(-9*abs(t-1.08)))
  if(t<.82)for(let a of battle?foes():animals){
   if(!a.hp||battle?.open&&a.air>2||w.hits.has(a)||hypot(a.x-x,a.z-z)>1+min(6.5,t*16))continue
   w.hits.set(a,t)
   if(battle){a.chill=now+1.55;strikeEnemy(a,14*gearStats().spell.r,1.55)}
   else a.stun=max(a.stun,1.2)
  }
  if(t>=1.07&&t-dt<1.07)chime('hit')
  let n=0
  function shard(X,Y,Z,a,h,r,tilt){
   if(h<=.002||n>=640)return
   stamp37.position.set(X,Y,Z);stamp37.rotation.set(tilt,a,.08,'YXZ')
   stamp37.scale.set(r,h,r);stamp37.updateMatrix();batch.setMatrixAt(n++,stamp37.matrix)
  }
  for(let [a,start] of w.hits){
   let age=t-start,large=a===battle?.b,scale=large?2.1:1
   let amt=fade*unit37(age*4)*unit37(((large?.81:1.5)-age)*5)
   if(!a.hp||amt<=0)continue
   coats.set(a,max(coats.get(a)||0,amt))
   for(let j=0;j<12;j++){
    let q=j*2.4,r=scale*.52
    shard(a.x-x+sin(q)*r,floorAt(a.x,a.z)+a.air,a.z-z+cos(q)*r,q,amt*scale*(.6+.6*sin(q)**2),.145*scale*amt,.29)
   }
  }
  for(let tree of w.trees){
   let X=tree.x-x,Z=tree.z-z,s=fade*unit37((t-hypot(X,Z)/16)*3)
   tree.tree.setColorAt(tree.j,tint37.setRGB(1-.47*s,1+.34*s,1+1.42*s))
   tree.tree.instanceColor.needsUpdate=true;rime.add(tree)
   for(let j=0;j<27;j++){
    let a=j*2.4,r=j<10?.23:.38+.55*sin(j)**2
    shard(X+sin(a)*r,height(tree.x,tree.z)+j*.166,Z+cos(a)*r,a,s*(.31+.38*cos(a)**2),s*.089,j<10?.35:2.7)
   }
  }
  if(t>=2.6)for(let m of w.fog)m.visible=false
  if(t<2.6)for(let [j,b] of w.spikes.entries()){
   let {X,Y,Z,a,h,start}=b,u=t-start,v=u-.84
   let s=fade*unit37(u*6)
   if(j%2===0){
    let mist=w.fog[j/2]
    mist.position.y=Y+.29+max(0,v)*.61
    mist.scale.set(3.1+max(0,v)*4,1.7+max(0,v)*2,1)
    mist.material.rotation=.32*sin(a+t)
    mist.material.opacity=s*(.47*Math.exp(-6*abs(u-.15))+.48*Math.exp(-3*abs(v)))
   }
   if(v<0){
    shard(X,Y,Z,a,s*h,.34*s,.37)
    shard(X+.18,Y,Z-.08,a+.87,s*h*.6,.19*s,.76)
    shard(X-.12,Y,Z+.18,a-1,s*h*.42,.12*s,.93)
   }else for(let k=0;k<7;k++){
    let q=k*2.4+a,r=v*(1.2+k*.49),y=h*.48+v*(1+k*.76)-8.4*v*v
    if(y>0)shard(X+r*sin(q),Y+y,Z+r*cos(q),q,s*(.12+.063*k),.067*s,k+v*9)
   }
  }
  batch.count=n;batch.instanceMatrix.needsUpdate=true
 }
 for(let [a,parts] of freezeCoats)if(!coats.has(a)){
  for(let {m,orig,mat} of parts){m.material=orig;release39(mat)}
  freezeCoats.delete(a)
 }
 for(let [a,s] of coats)frostCoat(a,s)
}
