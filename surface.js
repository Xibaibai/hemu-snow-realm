import * as T from 'three'
import {height,shore,lake,distance} from './land.js'

// Red warnings follow the terrain, including the rising approach to the bridge.
export function createWarning(){
  const geo=new T.RingGeometry(0,1,52,8).rotateX(-Math.PI/2)
  const pos=geo.attributes.position,unit=pos.clone()
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{progress:{value:0}},
    vertexShader:`varying vec2 coord;
      void main(){coord=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;uniform float progress;
      void main(){
        float r=length(coord)*2.;
        float a=atan(coord.x,coord.y);
        float sector=abs(fract(a*1.90986+.5)-.5);
        float crest=.845+sector*.20;
        float aa=clamp(fwidth(r),.002,.016);
        float rim=1.-smoothstep(.007,.012+aa,abs(r-.972));
        float fill=1.-smoothstep(.012,.024+aa,abs(r-progress*.966));
        float marks=(1.-smoothstep(.0,.014+aa,abs(r-crest)))*
            (1.-smoothstep(.145,.167,sector));
        float streak=exp(-24.*abs(r-.95));
        float heat=clamp(progress*progress,0.,1.);
        float fine=max(fill*.68,max(rim,marks));
        vec3 tint=mix(vec3(.73,.02,.17),vec3(.99,.23,.073),max(streak,fill));
        tint=mix(tint,vec3(1.,.62,.31),fine*(.42+.42*heat));
        float a0=.14+.145*heat+.45*streak+.18*exp(-18.*abs(r-progress*.966));
        gl_FragColor=vec4(tint,min(1.,a0+fine*.76)*(1.-smoothstep(.985,1.,r)));
      }`
  })
  const root=new T.Mesh(geo,mat)
  root.renderOrder=14
  root.frustumCulled=false
  let previous=null
  function update(w){
    root.visible=!!w
    if(!w)return
    mat.uniforms.progress.value=w.progress
    if(w===previous)return
    previous=w
    for(let i=0;i<pos.count;i++){
      const x=w.x+unit.getX(i)*w.radius,z=w.z+unit.getZ(i)*w.radius
      pos.setXYZ(i,x,height(x,z)+.076,z)
    }
    pos.needsUpdate=true
  }
  return {root,update,dispose(){mat.dispose();geo.dispose()}}
}

export function createTracks(scene,glow){
  const n=28,m=96,part=new T.Object3D()
  let last=null,step=0
  const prints=new T.InstancedMesh(new T.CircleGeometry(1,12).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x5d7ab0,opacity:.19,transparent:true,depthWrite:false}),n)
  const points=new T.BufferGeometry()
  const p=new T.BufferAttribute(new Float32Array(m*3),3)
  points.setAttribute('position',p)
  const spray=new T.Points(points,new T.PointsMaterial({map:glow,color:0xffffff,transparent:true,size:.135,depthWrite:false}))
  const dust=Array.from({length:m},()=>({t:1}))
  const trail=Array.from({length:n},()=>({t:10}))
  prints.frustumCulled=spray.frustumCulled=false
  scene.add(prints,spray)
  return function update(dt,player,reset=false){
    if(reset||!last||distance(last,player)>12){
      step=0
      last={x:player.x,z:player.z}
      for(const item of trail)item.t=10
      for(const item of dust)item.t=1
    }
    if(!player.airborne&&player.speed>1.1&&distance(last,player)>.95){
      const a=player.yaw,s=step%2===0?.135:-.135
      const x=player.x+Math.cos(a)*s,z=player.z-Math.sin(a)*s,y=height(x,z)
      last={x,z}
      if(shore(x,z)>10.5&&lake(x,z)>17) {
        trail[step%n]={x,y:y+.031,z,t:0,a,dx:(height(x+.2,z)-height(x-.2,z))/.4,dz:(height(x,z-.2)-height(x,z+.2))/.4}
        for(let i=0;i<12;i++)dust[(step*12+i)%m]={x,y,z,t:0,dx:(Math.random()-.5)*1.8,dz:(Math.random()-.5)*1.8,vy:.9+Math.random()*1.86}
        step++
      }
    }
    prints.count=0
    for(const o of trail){
      if(o.t>=8)continue
      o.t+=dt
      const k=Math.min(1,Math.max(0,8-o.t))
      part.scale.set(.102*k,1,.188*k);part.position.set(o.x,o.y,o.z)
      part.rotation.set(Math.atan(o.dz),o.a,Math.atan(o.dx),'XZY')
      part.updateMatrix()
      prints.setMatrixAt(prints.count++,part.matrix)
    }
    prints.instanceMatrix.needsUpdate=true
    let count=0
    for(const d of dust) {
      if(d.t>.38)continue
      const t=d.t+=dt
      p.setXYZ(count++,d.x+d.dx*t,d.y+t*(d.vy-7*t),d.z+d.dz*t)
    }
    p.needsUpdate=true;points.setDrawRange(0,count)
  }
}
