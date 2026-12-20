import * as THREE from 'three'

const {cos,sin,random,PI} = Math
const tau = PI*2
const range = (a,b) => a+(b-a)*random()
const duration = 2.28
const quad = () => new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2,2))

// Render capsules in view space. Draw all the violet coronas first, then
// all their cores, so each joint stays luminous even at a sharp turn.
const arcVertex = `
  attribute vec3 start, finish;
  attribute vec4 params; // strike time, propagation, radius, energy
  uniform float clock, halo;
  varying vec2 local;
  varying float extent, intensity, heat;

  vec3 discharge(vec3 p, float t) {
    float wave = dot(p, vec3(5.4,8.8,3.1));
    p.xz += vec2(sin(wave+46.*t), cos(wave-38.*t)) * (.012 + .06*max(t,0.));
    return p;
  }

  vec3 spiral(vec3 p) {
    float a = clock * (1.5 + p.y*.14);
    p.xz = mat2(cos(a),sin(a),-sin(a),cos(a)) * p.xz;
    p.y += .48*sin(clock*3.6+p.y);
    return p;
  }

  void main(){
    float age = clock - params.x;
    float width = params.z;
    vec3 a, b;
    if (params.x < 0.) {
      a = spiral(start);
      b = spiral(finish);
      intensity = smoothstep(0.,.17,clock)*(1.-smoothstep(1.61,2.13,clock)) *
        (.43+.38*sin(params.y + clock*7.));
    } else {
      // Descending leader, return stroke, then a quick second discharge
      // through the same channel before its afterglow dies away.
      float leader = smoothstep(-.105,-.079,age - .076*params.y);
      float strike = smoothstep(-.027,.002,age);
      float echo = exp(-pow(abs((age-.114)*32.),2.));
      float decay = exp(-max(age,0.)*4.8);
      intensity = (.42*leader*(1.-strike) + strike*(decay + .4*echo)) *
        (1.-smoothstep(.21,.39,age));
      width *= .47 + .53*strike*decay + .22*echo;
      a = discharge(start,age);
      b = discharge(finish,age);
    }
    intensity *= params.w;
    heat = min(1.,params.z*31.);
    if(intensity < .008) {
      gl_Position = vec4(2.,2.,2.,1.);
      return;
    }

    a = (modelViewMatrix*vec4(a,1.)).xyz;
    b = (modelViewMatrix*vec4(b,1.)).xyz;
    float depth = -(a.z+b.z)*.5;
    intensity *= smoothstep(3.8,8.4,depth);
    if(intensity < .008) {
      gl_Position = vec4(2.,2.,2.,1.);
      return;
    }
    // Measure the projected tangent at the segment's midpoint depth.
    vec2 step2 = depth * (b.xy/(-b.z) - a.xy/(-a.z));
    vec2 tangent = step2 / max(.00001,length(step2));
    vec2 normal = vec2(-tangent.y,tangent.x);
    float padding = mix(2.75,10.,halo);
    float radius = max(width,.00086*depth);
    float side = position.x;
    vec3 p = mix(a,b,.5+.5*side);
    p.xy += (tangent*side+normal*position.y)*padding*radius;
    extent = length(step2)*.5/radius;
    local = vec2((extent+padding)*side,padding*position.y);
    gl_Position = projectionMatrix*vec4(p,1.);
  }`

const arcFragment = `
  uniform float halo;
  varying vec2 local;
  varying float extent, intensity, heat;
  void main(){
    vec2 d = vec2(max(0.,abs(local.x)-extent),local.y);
    float r2 = dot(d,d);
    if(halo>.5) {
      float plasma = .61*exp(-r2*.31) + .28*exp(-r2*.076);
      vec3 violet = mix(vec3(.19,.015,.95),vec3(.50,.088,1.15),heat);
      gl_FragColor = vec4(violet,plasma*min(1.,intensity));
    } else {
      float center = exp(-r2*.85);
      float alpha = exp(-r2*.74);
      vec3 edge = mix(vec3(.40,.24,1.),vec3(.64,.37,1.),heat);
      vec3 color = mix(edge,vec3(.90,1.,1.),center);
      gl_FragColor = vec4(color, min(.98,intensity*1.5)*alpha);
    }
  }`

// A rotating bank of billows, lit from within by the six strokes. The
// noise is tileable and generated once, with no image assets to load.
function cloudMaterial(clock) {
  const noise = new THREE.DataTexture(Uint8Array.from({length:64*64},()=>random()*256),
    64,64,THREE.RedFormat)
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping
  noise.minFilter=noise.magFilter=THREE.LinearFilter
  noise.needsUpdate=true
  return new THREE.ShaderMaterial({
    uniforms:{clock,noiseMap:{value:noise}}, depthWrite:false, transparent:true,
    vertexShader:`
      uniform float clock;
      attribute vec4 billow;
      varying vec2 local;
      varying float power, phase;
      void main(){
        float angle = billow.x + clock*(.8-.056*billow.y);
        float r = billow.y * (.45+.55*smoothstep(0.,.42,clock));
        vec3 p = vec3(cos(angle)*r,billow.z+.14*sin(angle*4.),sin(angle)*r);
        vec4 v = modelViewMatrix*vec4(p,1.);
        power = smoothstep(3.,10.,-v.z)*smoothstep(0.,.15,clock)*(1.-smoothstep(1.66,2.28,clock));
        phase = billow.x;
        local = position.xy;
        v.xy += local * vec2(1.,.39) * billow.w;
        gl_Position = projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform sampler2D noiseMap;
      uniform float clock;
      varying vec2 local;
      varying float power, phase;
      float sampleCloud(vec2 p) { return texture2D(noiseMap,p).r; }
      void main(){
        float dist = dot(local,local);
        if(dist>1.) discard;
        vec2 p = local*vec2(.075,.034)+vec2(phase+.013*clock,.018*clock);
        float n = .52*sampleCloud(p) + .27*sampleCloud(p*2.17-.013*clock)
                + .14*sampleCloud(p*4.15) + .07*sampleCloud(p*9.1);
        float mist = smoothstep(.05,1., .76+n*.81-dist*1.38);
        float pulse = exp(-10.*abs(clock-(.12+.3*clamp(floor((clock+.03)/.3),0.,5.))));
        float light = smoothstep(.34,.93,n - .15*local.y + .15*pulse);
        vec3 color = mix(vec3(.103,.072,.26),vec3(.44,.32,.73),light);
        color += pow(light,3.)*vec3(.37,.30,.50)*(.53+pulse);
        gl_FragColor=vec4(color, power*mist*.52);
      }`
  })
}

export function createTempest(scene,height) {
  const root = new THREE.Group()
  const clock = {value:duration}
  root.visible=false
  scene.add(root)
  function layer(geometry,material,order) {
    const mesh = new THREE.Mesh(geometry,material)
    mesh.frustumCulled=false
    mesh.renderOrder=order
    root.add(mesh)
  }
  const cloud = quad()
  const billows = []
  for(let i=0;i<21;i++){
    const radius = 1.1+i*.32
    billows.push(i*2.4,radius,range(5.85,6.45)+radius*.1,range(2.4,3.95))
  }
  cloud.setAttribute('billow',new THREE.InstancedBufferAttribute(new Float32Array(billows),4))
  cloud.instanceCount=billows.length/4
  layer(cloud,cloudMaterial(clock),24)

  const arc = quad()
  const maxSegments = 6*3*(64 + 8*(16+8)) + 28*12
  const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(maxSegments*10),10)
  arc.setAttribute('start',new THREE.InterleavedBufferAttribute(buffer,3,0))
  arc.setAttribute('finish',new THREE.InterleavedBufferAttribute(buffer,3,3))
  arc.setAttribute('params',new THREE.InterleavedBufferAttribute(buffer,4,6))
  for(const halo of [1,0]){
    layer(arc,new THREE.ShaderMaterial({
      uniforms:{clock,halo:{value:halo}},
      transparent:true,depthWrite:false,
      blending:halo?THREE.NormalBlending:THREE.AdditiveBlending,vertexShader:arcVertex,fragmentShader:arcFragment
    }),34-halo)
  }

  function cast(x,y,z,yaw=0) {
    root.position.set(x,y,z)
    root.rotation.y=yaw
    root.visible=true
    clock.value=0
    let count=0
    function segment(p,q,when,u,width,energy) {
      const offset=count++*10
      p.toArray(buffer.array,offset)
      q.toArray(buffer.array,offset+3)
      buffer.array.set([when,u,width,energy],offset+6)
    }
    function ground(dx,dz) {
      const wx=x+dx*cos(yaw)+dz*sin(yaw), wz=z-dx*sin(yaw)+dz*cos(yaw)
      return new THREE.Vector3(dx,height(wx,wz)-y-.035,dz)
    }

    // Midpoint displacement gives one consistent channel with detail at
    // several scales. Every fork begins at an actual point on that channel.
    function bolt(p,q,when,size,depth=0,progress=0) {
      const steps = depth===0?64:depth===1?16:8
      const points=[p]
      points[steps]=q
      let spread = p.distanceTo(q)*.19
      for(let k=steps;k>1;k/=2,spread*=.57){
        for(let i=k/2;i<steps;i+=k) {
          const mid=points[i-k/2].clone().lerp(points[i+k/2],.5)
          mid.x+=range(-spread,spread)
          mid.y+=range(-spread,spread)*.46
          mid.z+=range(-spread,spread)*.77
          points[i]=mid
        }
      }
      for(let i=0;i<steps;i++) {
        const u=i/steps
        const taper=depth ? (1-u)**.57 : .87+.16*sin(PI*u)
        segment(points[i],points[i+1],when,progress+(1-progress)*u,
          size*range(.88,1.14)*taper, (depth ? 1.08:.99)*taper)
      }
      if(depth===2)return
      const forks = depth ? 1 : size>.04?8:5
      for(let i=0;i<forks;i++){
        const u=Math.floor((i+range(.32,.99))*steps*.91/forks)
        const origin=points[u]
        const span = depth?range(.31,1.03):range(1.05,3.23)
        const target=origin.clone()
        target.x+=(i%2?1:-1)*span*range(.61,1.03)
        target.y-=span*range(.21,1.16)
        target.z+=span*range(-.76,.76)
        bolt(origin,target,when,size*range(.29,.54),depth+1,progress+(1-progress)*u/steps)
      }
    }

    for(let i=0;i<6;i++){
      const when=.12+i*.3
      const side=i%2 ? -1:1
      const dx=i===0||i===5 ? 0 : range(.7,2.4)*side
      const from=new THREE.Vector3(range(-1.5,1.5),6.4,range(-1.8,.5))
      bolt(from,ground(dx,range(-1.2,.16)),when,i===5?.072:.054)
      for(const sign of [-1,1]){
        const px=range(3.8,7.2)*sign
        const origin=new THREE.Vector3(px*range(.46,1.04),range(6.2,7.3),range(-2,1.2))
        bolt(origin,ground(px,range(-4.2,1.8)),when+range(-.032,.044),range(.031,.041))
      }
    }

    // Fine, broken streamers rising in the updraft between the strokes.
    for(let i=0;i<28;i++){
      const start=range(0,tau), r=range(2.1,7.7), h=range(1.2,5.45)
      const length=range(.16,.79)
      const point=u=>{
        const a=start+u*length, radius=r-.55*u+.09*sin(u*7+i)
        return new THREE.Vector3(cos(a)*radius,h+u*.94+.1*sin(i+u*5),sin(a)*radius)
      }
      let p=point(0)
      for(let j=1;j<=12;j++){
        const q=point(j/12)
        segment(p,q,-1,i*2.4,.014,.57*sin((j-.5)*PI/12))
        p=q
      }
    }
    arc.instanceCount=count
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(0,count*10)
    buffer.needsUpdate=true
  }

  function update(dt) {
    if(!root.visible)return
    clock.value+=dt
    if(clock.value>=duration)root.visible=false
  }
  return {cast,update}
}
