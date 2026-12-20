import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function buildVillage(scene, height, houses, bridges, fences, lanterns, imported=false, importedProps=false) {
  const batches = new Map(), chimneys = [], lights = []
  const up = new THREE.Vector3(0,1,0), vec = (x,y,z) => new THREE.Vector3(x,y,z)
  const frame = new THREE.Matrix4(), part = new THREE.Object3D()
  const boxShape = new THREE.BoxGeometry()
  const logShape = new THREE.CylinderGeometry(.5,.5,1,8)
  const iceShape = new THREE.CylinderGeometry(.5,.025,1,5)
  const ballShape = new THREE.SphereGeometry(.5,10,6)
  const roofShape = new RoundedBoxGeometry(6,.55,7.8,1,.23)
  const lit = new THREE.MeshLambertMaterial()
  const bright = new THREE.MeshBasicMaterial({toneMapped:false})
  const snow = 0xf8fbff, frost = 0xdceeff, dark = 0x482e2a, bark = 0x744634, cut = 0xc88953
  let seed = 9384
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  function place(x,y,z,yaw=0,s=1) {
    frame.makeRotationY(yaw).scale(vec(s,s,s)).setPosition(x,y,z)
  }
  function add(shape,color,x,y,z,w,h,d,angle=0,mat=lit) {
    part.position.set(x,y,z)
    part.scale.set(w,h,d)
    if(typeof angle === 'number') part.rotation.set(0,0,angle)
    else part.quaternion.copy(angle)
    part.updateMatrix()
    const key = shape.id + '/' + mat.id
    if (!batches.has(key)) batches.set(key,{shape,mat,items:[]})
    batches.get(key).items.push([frame.clone().multiply(part.matrix), new THREE.Color(color)])
  }
  const box = (...args)=>add(boxShape,...args)
  const ball = (...args)=>add(ballShape,...args)
  function pole(color,a,b,d) {
    const p = vec(...a), delta = vec(...b).sub(p)
    const length = delta.length()
    if (length<.001) return
    p.addScaledVector(delta,.5)
    add(logShape,color,p.x,p.y,p.z,d,length,d,new THREE.Quaternion().setFromUnitVectors(up,delta.normalize()))
  }
  function light(x,y,z,size,color=0xff9c3a) {
    lights.push([vec(x,y,z).applyMatrix4(frame),size*frame.getMaxScaleOnAxis(),new THREE.Color(color)])
  }
  function windowAt(x,y,w,h,trim,glass) {
    box(dark,x,y,3.22,w+.26,h+.25,.19)
    box(glass,x,y,3.325,w,h,.04,0,bright)
    for(const i of [-1,1]) {
      box(trim,x+i*(w+.09)/2,y,3.37,.09,h+.18,.12)
      box(trim,x,y+i*(h+.09)/2,3.37,w+.33,.1,.22)
    }
    box(dark,x,y,3.365,.056,h,.055)
    box(dark,x,y+.12*h,3.365,w,.055,.056)
    ball(snow,x,y-.5*h+.01,3.46,w+.26,.135,.27)
    light(x,y,3.52,w*2.3)
  }
  for(const {x,z,yaw=0,scale=1} of houses) {
    const y = height(x,z)
    place(x,y,z,yaw,scale)
    if(imported){
      if(random()<.74)chimneys.push(vec(1.82,6.47,-.84).applyMatrix4(frame))
      for(const side of [-1,1])for(const wx of [-2.28,2.28])light(wx,1.62,side*3.4,2.7)
      continue
    }
    const trim = [0x995336,0x64797a,0xb87442,0x934737][Math.floor(random()*4)]
    const glass = random()<.18 ? 0x8eacc2 : random()<.5 ? 0xffcc68 : 0xffe29a
    const shade = .65+random()*.55
    const timber = () => new THREE.Color(bark).multiplyScalar(shade*(.76+random()*.62))
    const slope = .54+random()*.16, ridge = 3.25+4*slope
    box(dark,0,1,0,7.96,4.45,5.98)
    for(const side of [-1,1]) {
      for(let j=0;j<11;j++) {
        const h = -.55+j*.38
        const end = 3.42+random()*.12
        pole(timber(),[side*4,h,-end],[side*4,h,end],.44)
        pole(cut,[side*4,h,end-.01],[side*4,h,end+.01],.37)
      }
      const angle = -side*Math.atan(slope)
      const span = 4.8*Math.hypot(1,slope), mid = ridge-2.34*slope
      box(dark,side*2.34,mid,0,span,.23,7.58,angle)
      add(roofShape,snow,side*2.39,mid+.37,0,(span+.35)/6,1,1,angle)
      pole(snow,[side*4.78,mid-2.44*slope+.38,-3.68],[side*4.78,mid-2.44*slope+.38,3.68],.45)
      for(let i=0;i<9;i++){
        const zz = -3.6+random()*7.2
        const yy = ridge-4.73*slope
        add(iceShape,frost,side*4.8,yy-.065,zz,.065,.25+random()*.52,.065)
        if(i%3===0) ball(snow,side*4.78,yy+.34,zz,.56,.51+random()*.2,.72+random())
      }
      place(x,y,z,yaw+(side===1?0:Math.PI),scale)
      for(let j=0;j<18;j++) {
        const h = -.5+j*.375
        const end = h<3.3 ? 4.5+random()*.12 : (ridge-h)/slope+.12
        if(end<.1) break
        pole(timber(),[-end,h,3],[end,h,3],.43)
      }
      for(const sign of [-1,1]){
        box(trim,sign*2.31,ridge-2.31*slope-.16,3.75,span,.22,.13,-sign*Math.atan(slope))
        windowAt(sign*2.32,1.63,1.24,1.1,trim,glass)
        ball(snow,sign*2.98,-.06,3.26,2.8,.56+random()*.4,1.24)
      }
      windowAt(0,3.92,.91,.83,trim,glass)
      place(x,y,z,yaw+side*Math.PI/2,scale)
      for(const sign of [-1,1]){
        frame.multiply(new THREE.Matrix4().makeTranslation(0,0,1))
        windowAt(sign*1.42,1.53,1.24,1.13,trim,glass)
        frame.multiply(new THREE.Matrix4().makeTranslation(0,0,-1))
      }
      place(x,y,z,yaw,scale)
    }
    pole(snow,[0,ridge+.34,-3.74],[0,ridge+.34,3.74],.61)
    box(dark,0,1.17,3.25,1.51,2.56,.21)
    for(let i=-2;i<=2;i++) box(trim,i*.237,1.24,3.37,.222,2.13,.1)
    box(0xffc15e,0,1.85,3.43,.42,.42,.05,Math.PI/4,bright)
    ball(cut,.42,1.07,3.47,.13,.13,.13)
    box(bark,0,.05,3.82,2.52,.35,1.52)
    box(cut,0,.04,4.72,1.82,.17,.38)
    for(const s of [-1,1]) {
      pole(bark,[s*1.02,.15,4.31],[s*1.02,2.46,4.31],.16)
      pole(cut,[s*1.02,1.92,4.31],[s*.55,2.44,4.31],.1)
    }
    box(dark,0,2.51,3.95,2.67,.18,1.72)
    add(roofShape,snow,0,2.72,3.96,.46,.56,.23)
    const pile = random()<.5?1:-1
    const alongZ = new THREE.Quaternion().setFromAxisAngle(vec(1,0,0),Math.PI/2)
    for(let j=0;j<4;j++) for(let k=0;k<6-j;k++){
      const xx = pile*(2.42+(k+j*.5)*.246), zz = 3.69+random()*.14
      add(logShape,timber(),xx,.1+j*.202,zz,.24,.94,.24,alongZ)
      add(logShape,cut,xx,.1+j*.202,zz+.478,.207,.025,.207,alongZ)
    }
    ball(snow,3.03*pile,.86,3.69,1.18,.22,1.08)
    const cx = (random()<.5?1:-1)*1.79, cz = random()*3-2, top = ridge+.95
    box(0x675453,cx,top-1.47,cz,.62,2.94,.62)
    box(dark,cx,top,cz,.82,.28,.82)
    ball(snow,cx,top+.18,cz,.94,.18,.94)
    if(random()<.74) chimneys.push(vec(cx,top+.23,cz).applyMatrix4(frame))
  }
  for(const {x,z,y,length,width} of bridges) {
    if(importedProps)continue
    place(x,y,z)
    const n = Math.ceil(length/.37), step=length/n
    for(let j=0;j<n;j++) box(new THREE.Color(bark).multiplyScalar(.85+random()*.66),0,-.11,(j+.5)*step-length/2,width,.22,step-.014)
    for(const s of [-1,1]) {
      const edge = s*(width*.5-.16)
      box(dark,edge,-.36,0,.36,.36,length)
      box(snow,edge,.02,0,.54,.1,length)
      for(const h of [.52,1.02,1.13]) pole(h>1.1?snow:bark,[edge,h,-length/2],[edge,h,length/2],h===1.02?.18:.125)
      const count = Math.ceil(length/2.6)
      for(let j=0;j<=count;j++){
        const zz = (j/count-.5)*length
        pole(dark,[edge,-1,zz],[edge,1.28,zz],.27)
        ball(snow,edge,1.31,zz,.42,.22,.42)
      }
    }
  }
  place(0,0,0)
  for(const [x1,z1,x2,z2] of fences){
    const count = Math.ceil(Math.hypot(x1-x2,z1-z2)/2.75)
    let prev
    for(let j=0;j<=count && count;j++) {
      const x=x1+(x2-x1)*j/count, z=z1+(z2-z1)*j/count, y=height(x,z)
      pole(bark,[x,y-.28,z],[x,y+1.13,z],.18)
      ball(snow,x,y+1.15,z,.33,.19,.33)
      if(prev) for(const h of [.41,.88,.96]) pole(h>.9?snow:bark,[prev.x,prev.y+h,prev.z],[x,y+h,z],h>.9?.104:.135)
      prev={x,y,z}
    }
  }
  for (const [x,z] of lanterns) {
    place(x,height(x,z),z,x>0?Math.PI:0)
    if(importedProps){
      light(-1.05,2.59,0,2.55,0xff4813)
      continue
    }
    pole(dark,[0,-.2,0],[0,3.68,0],.2)
    pole(bark,[-1.43,3.37,0],[.29,3.37,0],.17)
    pole(snow,[-1.43,3.47,0],[.29,3.47,0],.13)
    pole(bark,[0,2.59,0],[-.64,3.35,0],.11)
    ball(snow,0,3.7,0,.35,.22,.35)
    const c=-1.05, gold=0xffba42
    pole(dark,[c,3.3,0],[c,2.97,0],.04)
    ball(0xff3022,c,2.59,0,.74,.84,.74,0,bright)
    for(const s of [-1,1]) add(logShape,gold,c,2.59+s*.39,0,.4,.085,.4)
    for(let j=0;j<8;j++){
      const a = Math.PI*j/4
      const point = (r,h)=>[c+Math.cos(a)*r,h,Math.sin(a)*r]
      for(const s of [-1,1]) {
        pole(0xbd2318,point(.374,2.59),point(.32,2.59+s*.22),.029)
        pole(gold,point(.32,2.59+s*.22),point(.178,2.59+s*.37),.018)
      }
    }
    ball(gold,c,2.11,0,.13,.15,.13)
    add(iceShape,0xe9321a,c,1.91,0,.126,.32,.126,Math.PI)
    light(c,2.59,.36,2.55,0xff4813)
  }

  for(const {shape,mat,items} of batches.values()) {
    const mesh = new THREE.InstancedMesh(shape,mat,items.length)
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
    mesh.castShadow = mesh.receiveShadow = mat===lit
    scene.add(mesh)
  }

  // A shared radial texture for the soft edges of rising smoke and lantern halos.
  const pixels = new Uint8Array(64*64*4).fill(255)
  for(let i=0;i<4096;i++) pixels[i*4+3]=255*Math.max(0,1-Math.hypot(i%64-31.5,(i>>6)-31.5)/32)**2
  const map = new THREE.DataTexture(pixels,64,64)
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.needsUpdate = true
  const plane = new THREE.PlaneGeometry()
  function cloud(count,glow) {
    const mat = new THREE.MeshBasicMaterial({
      map,transparent:true,depthWrite:false,opacity:glow ? .36 : .26,
      blending:glow?THREE.AdditiveBlending:THREE.NormalBlending,
      side:THREE.DoubleSide,forceSinglePass:true
    })
    mat.onBeforeCompile = shader=>{
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>',`
        vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
        mvPosition.xy += position.xy * instanceMatrix[0].x;
        gl_Position = projectionMatrix * mvPosition;
      `)
    }
    const mesh = new THREE.InstancedMesh(plane,mat,count)
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  }
  const halos = cloud(lights.length,true)
  lights.forEach(([p,size,color],i)=>{
    halos.setMatrixAt(i,frame.makeScale(size,size,size).setPosition(p))
    halos.setColorAt(i,color)
  })
  const smoke = cloud(chimneys.length*12,false)
  smoke.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  function update(dt,time) {
    chimneys.forEach(({x,y,z},i)=>{
      for(let j=0;j<12;j++) {
        const t=(time*.14+i*.379+j/12)%1
        const size = (.55+t*4.6)*(1-t**4)
        frame.makeScale(size,size,size).setPosition(x+t*t*4+Math.sin(t*10+i)*t*.6,y+t*6,z+t*Math.sin(i+t*9)*.53)
        smoke.setMatrixAt(i*12+j,frame)
      }
    })
    smoke.instanceMatrix.needsUpdate = true
  }
  update(0,0)
  return update
}

