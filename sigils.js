import * as T from 'three'
import {randomSeed} from './land.js'
const tau=Math.PI*2
const stamp={ice:[6,.14,1.44,0x134bad,0x42cfff,0xf7ffff],fire:[7,.30,1.48,0x8a2013,0xff6423,0xffef9e],storm:[12,.12,1.97,0x371783,0x9852fe,0xf6dcff],impact:[4.55,0,.71,0x600c60,0xed2351,0xffe692],heal:[1,0,1,0x1e7662,0x26ecc3,0xfff1b7]}

// Bake three independent radial engravings. Only their alpha masks are stored.
// The surface shader counter-rotates the two bands and projects them onto the snow.
function engraving(kind){
  const paper=document.createElement('canvas')
  paper.width=paper.height=1024
  const g=paper.getContext('2d'),frost=kind==='ice',fire=kind==='fire',n=frost?6:fire?5:8
  g.translate(512,512);g.lineJoin='round';g.lineCap='round'
  g.strokeStyle=g.fillStyle='#fff'
  function arc(r,w=2,a=0,b=tau){
    g.beginPath();g.arc(0,0,r,a,b);g.lineWidth=w;g.stroke()
  }
  function path(w,...xy){
    g.beginPath()
    for(let i=0;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1])
    if(w){g.lineWidth=w;g.stroke()}else g.fill()
  }
  function around(count,paint){
    g.save()
    for(let i=0;i<count;i++){paint(i);g.rotate(tau/count)}
    g.restore()
  }
  function diamond(x,w,h,stroke){path(stroke,x-h,0,x,-w,x+h,0,x,w,x-h,0)}
  arc(482,4);arc(474,1.8);arc(412,2.7);arc(405,1.3)
  around(n*24,i=>path(i%3?1.5:3,471,0,i%3?465:459,0))
  // Hand-built strokes instead of font glyphs keep the etching legible off-axis.
  around(n*9,i=>{
    if(i%9===0){
      diamond(444,14,31,2.5);diamond(444,6,16,0);return
    }
    g.save();g.translate(438,0)
    const k=(i*11+3)%7
    path(3,-14,0,13,0)
    if(k&1)path(2,7,-9,1,0,7,9)
    else path(2,9,-7,9,7)
    if(k&2)path(2,-12,0,-5,-8,2,0,-5,8,-12,0)
    else path(2,-4,-9,-10,0,-4,9)
    if(k&4)path(2,0,-8,-2,8)
    g.restore()
  })
  arc(155,3);arc(162,1.5);arc(91,1.8)
  around(n,i=>{
    const a=tau/n
    diamond(399,8,13,0)
    arc(388,3,.045,a-.045);arc(380,1.8,.069,a-.069)
    path(3,179,0,312,-28,389,0,312,28,179,0)
    diamond(311,12,47,0);diamond(254,6,17,0)
    path(3,164,0,345*Math.cos(a*.5),345*Math.sin(a*.5),164*Math.cos(a),164*Math.sin(a))
    path(2,52,0,131,-14,164,0,131,14,52,0)
    diamond(106,5,21,0)
    for(const s of [-1,1]){
      g.save();g.scale(1,s)
      if(frost){
        for(let j=0;j<3;j++){
          const x=219+j*26
          path(3,x,10+j*4,x+46,59+j*3,x+71,58+j*3)
        }
        path(3,161,15,180,45,236,61,269,97)
      }else if(fire){
        g.beginPath();g.moveTo(170,22)
        g.bezierCurveTo(293,146,313,16,354,77)
        g.bezierCurveTo(256,68,275,189,170,22);g.fill()
        g.beginPath();g.moveTo(183,62);g.bezierCurveTo(245,184,333,148,347,95);g.stroke()
      }else{
        path(0,188,13,265,30,241,49,355,42,209,75,237,45)
        path(2,176,32,199,65,225,60)
      }
      g.restore()
    }
  })
  const map=new T.CanvasTexture(paper)
  map.anisotropy=4
  return map
}

// A fixed network of splintered seams is revealed by the wave, then cools.
function impactMap(){
  const c=document.createElement('canvas'),rng=randomSeed(67091)
  c.width=c.height=768
  const g=c.getContext('2d')
  g.translate(384,384)
  g.strokeStyle=g.fillStyle='white';g.lineJoin='round'
  function split(x,y,heading,length,width,depth){
    let a=heading
    for(let j=0;j<7;j++){
      const f=(1-j/7)**.77
      const b=length*(.1+.088*rng())
      a=heading+(rng()-.5)*1.01
      const X=x+b*Math.cos(a),Y=y+b*Math.sin(a)
      g.beginPath();g.moveTo(x,y);g.lineTo(X,Y)
      g.lineWidth=width*f;g.stroke()
      if(depth&&rng()<.39)split(X,Y,a+(rng()<.5?.71:-.71),length*.48*f,width*.51,depth-1)
      x=X;y=Y
    }
  }
  for(let j=0;j<21;j++){
    const a=(j+rng())*tau/21
    split(15*cos(a),15*sin(a),a,168+175*rng(),2.5+4*rng(),2)
  }
  for(let i=0;i<1350;i++){
    const a=rng()*tau,r=rng()**.84*302
    g.globalAlpha=.8*(1-r/310)
    g.beginPath();g.arc(r*cos(a),r*sin(a),.4+2.7*rng(),0,tau);g.fill()
  }
  const texture=new T.CanvasTexture(c);texture.anisotropy=4
  return texture
}
const {cos,sin}=Math

const vertexShader=`
  varying vec2 v;
  void main(){
    v=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const fragmentShader=`
  uniform sampler2D glyph,cracks;
  uniform float residue;
  uniform vec3 ink,flame,edge;
  uniform float age,delay,lifetime,turn,power;
  varying vec2 v;
  vec2 spin(vec2 p,float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c)*p;
  }
  void main(){
    float r=length(v);
    if(r>1.)discard;
    float t=max(0.,age-delay);
    float pulse=exp(-t*5.);
    float open=smoothstep(0.,.125,age);
    float close=1.-smoothstep(lifetime*.53,lifetime,age);
    float cir=texture2D(glyph,spin(v,.27*turn)*.5+.5).a;
    float motif=texture2D(glyph,spin(v,-turn*.61)*.5+.5).a;
    float lines=mix(motif,cir,smoothstep(.768,.785,r));
    float radius=.045+.91*(1.-pow(max(0.,1.-t*1.72),3.));
    float a=atan(v.y,v.x);
    float f=r-radius+.008*sin(14.*a+t*4.)+.006*sin(27.*a-t*7.);
    float wave=exp(-abs(f)*51.)*smoothstep(0.,.075,t)*(1.-smoothstep(.24,.63,t));
    float wash=exp(-abs(r-.868)*11.)*.55+.44*exp(-r*2.2)+.35*exp(-abs(f)*12.)*pulse;
    float glint=pow(max(0.,cos(6.*a+turn*3.+r*5.)),6.);
    float body=(.135+.62*wash+.18*pulse)*(1.-smoothstep(.91,.99,r));
    vec3 c=mix(ink,flame,clamp(wash*.69+lines*.77,0.,1.));
    float light=lines*(.56+.49*glint+.31*pulse)+wave;
    c=mix(c,edge,min(1.,light));
    float alpha=max(body,max(.96*lines,wave)) * open*close;
    alpha*=smoothstep(-.07,.21,open-r+.11);
    if(residue>0.){
      float fissure=texture2D(cracks,spin(v,.61*delay)*.5+.5).a;
      float cool=1.-smoothstep(lifetime*.73,lifetime+.94,age);
      float opened=(1.-smoothstep(radius,radius+.08,r))*smoothstep(0.,.06,t);
      float ember=.36+.56*exp(-1.9*t)+.09*sin(33.*r-t*7.);
      float scar=(1.-smoothstep(.04,.63+.04*cos(13.*a),r))*.32;
      vec3 ash=mix(ink*.32,flame,ember*fissure);
      float weight=opened*cool*residue;
      c=mix(c,ash,weight*min(1.,.94*fissure+scar));
      alpha=max(alpha,weight*(.74*fissure+scar));
    }
    gl_FragColor=vec4(c,alpha*power);
    #include <colorspace_fragment>
  }`
export function createSeals(scene,height){
  const patterns={ice:engraving('ice'),fire:engraving('fire'),storm:engraving('storm')}
  const slots=[],cracks=impactMap()
  for(let i=0;i<6;i++){
    const geometry=new T.PlaneGeometry(2,2,48,48).rotateX(-Math.PI/2)
    const uniforms={cracks:{value:cracks},residue:{value:0},glyph:{value:patterns.ice},age:{value:0},lifetime:{value:0},delay:{value:0},
      ink:{value:new T.Color()},flame:{value:new T.Color()},edge:{value:new T.Color()},turn:{value:0},power:{value:1}}
    const mesh=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      depthWrite:false,transparent:true,side:T.DoubleSide,forceSinglePass:true}))
    mesh.visible=false;mesh.renderOrder=9;mesh.frustumCulled=false
    scene.add(mesh);slots.push({mesh,uniforms})
  }
  function cast(kind,x,z,source=false){
    const [radius,delay,life,ink,flame,edge]=stamp[kind]
    let target=slots.find(s=>!s.mesh.visible)
    if(!target)target=slots.reduce((a,b)=>a.uniforms.age.value>b.uniforms.age.value?a:b)
    const {mesh,uniforms:u}=target
    const scale=(source?1.13:radius)/.94
    mesh.visible=true
    u.glyph.value=patterns[kind]??patterns.ice
    u.residue.value=source?0:kind==='fire'?1:kind==='ice'?.82:kind==='storm'?.56:0
    u.age.value=0;u.delay.value=source?0:delay;u.lifetime.value=source?.61:life;u.power.value=source?.82:.91
    u.ink.value.setHex(ink);u.flame.value.setHex(flame);u.edge.value.setHex(edge)
    const {position:p,uv}=mesh.geometry.attributes
    for(let i=0;i<p.count;i++){
      const px=x+(uv.getX(i)*2-1)*scale,pz=z-(uv.getY(i)*2-1)*scale
      p.setXYZ(i,px,height(px,pz)+(source?.045:.081),pz)
    }
    p.needsUpdate=true
  }
  function update(dt){
    for(const {mesh,uniforms:u} of slots)if(mesh.visible){
      const t=u.age.value+=dt
      u.turn.value=t+.37*(1-Math.exp(-t*7))
      mesh.visible=t<u.lifetime.value+(u.residue.value?.94:0)
    }
  }
  return {cast,update}
}
