import * as T from 'three'
import {randomSeed} from './land.js'

const {sin,cos,PI}=Math, tau=2*PI
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const horizontal=a=>vec(cos(a),0,sin(a))
const at=(p,dir,length,dy=0)=>{const q=p.clone().addScaledVector(dir,length);q.y+=dy;return q}

// Indexed sweeps keep normals continuous across the snow and along each limb.
// All dimensions are fractions of the tree height, including wind displacement.
function builder(){
  const positions=[],colors=[],indices=[],palette=new Map()
  function vertex(p,hex,value=1){
    if(!palette.has(hex))palette.set(hex,new T.Color(hex))
    const c=palette.get(hex)
    colors.push(c.r*value,c.g*value,c.b*value)
    positions.push(p.x,p.y,p.z)
    return colors.length/3-1
  }
  function join(a,b,n){
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      indices.push(a+i,a+j,b+i,b+i,a+j,b+j)
    }
  }
  function limb(points,radii,col,n=5){
    let last
    for(let k=0;k<points.length;k++){
      const dir=points[Math.min(points.length-1,k+1)].clone().sub(points[Math.max(0,k-1)]).normalize()
      const side=dir.clone().cross(Math.abs(dir.y)>.93?vec(1):vec(0,1)).normalize()
      const up=dir.clone().cross(side),base=colors.length/3
      for(let i=0;i<n;i++){
        const angle=i*tau/n
        const p=at(points[k],side,radii[k]*cos(angle)).addScaledVector(up,radii[k]*sin(angle))
        vertex(p,col,.86+.14*sin(i*17+k*1.7))
      }
      if(k)join(last,base,n)
      last=base
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setIndex(indices)
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    g.boundingSphere.radius+=.018
    return g
  }
  return {vertex,limb,join,indices,finish}
}

function spruce(lod){
  const {vertex,limb,join,indices,finish}=builder()
  const pine=[0x164440,0x215249,0x275948,0x15423c,0x305e52]
  const frost=[0xe8f5ff,0xf2f8ff,0xe1f2ff,0xf9faff]
  const pick=(arr,r)=>arr[Math.floor(r()*arr.length)]
  const root=y=>vec(.008*y*y*sin(5*y),y,.009*y*y)
  limb([root(-.07),root(.07),root(.43),root(.83),root(1)],[.032,.021,.014,.006,.0007],0x664039,[13,7,5,3][lod])
  if(lod===0){
    const r=randomSeed(4731)
    for(let j=0;j<25;j++){
      const angle=tau*j/25
      const outer=at(root(-.02),horizontal(angle),.031+r()*.011)
      const shoulder=at(root(.052),horizontal(angle+.05),.022)
      const seam=at(root(.087+r()*.13),horizontal(angle-.06),.0195)
      limb([outer,shoulder,seam],[.007,.0026,.0004],r()<.5?0x56362b:0x80523b,5)
    }
  }

  // Cross sections follow a loaded, bowed branch. A separate closed sweep
  // gives the snow cap a rounded rim and a shaded underside.
  function bough(path,width,col,r,snow,small){
    const n=small?(snow?6:4):[9,7,5,4][lod]
    const steps=small?(snow?4:2):[6,4,3,2][lod]
    const dir=path(1).sub(path(0))
    const side=vec(dir.z,0,-dir.x).normalize()
    const build=snow?(.7+r()*.33):1
    let previous
    for(let k=0;k<=steps;k++){
      const t=k/steps
      const mid=path(t*(snow?.965:1))
      const w=width*(k===0||k===steps?0:Math.pow(sin(t*PI),snow?.44:.68))*(.88+.22*r())
      if(snow)mid.y+=width*(.21+.18*sin(PI*t))
      let base
      for(let j=0;j<(k===0||k===steps?1:n);j++){
        const a=j*tau/n+PI/2
        const h=sin(a),scale=.85+r()*.26
        const q=at(mid,side,cos(a)*w*scale,(h*(snow?.56*build:.44)-.09*Math.abs(cos(a)))*w*scale)
        const shade=snow?(.8+.19*h):(.79+.27*h)
        const v=vertex(q,col,shade*(.73+.3*t)*(.93+r()*.12))
        if(j===0)base=v
      }
      if(k===steps){
        for(let i=0;i<n;i++)indices.push(previous+i,previous+(i+1)%n,base)
      }else if(k===1){
        for(let i=0;i<n;i++)indices.push(previous,base+(i+1)%n,base+i)
      }else if(k)join(previous,base,n)
      previous=base
    }
  }
  function spray(start,end,width,col,r){
    const dir=end.clone().sub(start)
    const side=vec(dir.z,0,-dir.x).normalize()
    const a=vertex(start,col,.55)
    const m=start.clone().lerp(end,.47)
    const b=vertex(at(m,side,width,-width*.6),col,.8)
    const c=vertex(at(m,side,-width,-width*.6),col,.8)
    const d=vertex(end,col,1.25)
    const e=vertex(at(m,side,0,width*.65),col,1)
    indices.push(a,b,e,a,e,c,b,d,e,e,d,c)
    if(lod===0){
      // Curving, alternating shoots break the silhouette into fine needles.
      for(let j=0;j<5;j++){
        const sign=j%2?1:-1
        const center=start.clone().lerp(end,.14+j*.14)
        const edge=at(center,side,width*sign*(1.2+r()),-width*(.8+r())).addScaledVector(dir,.28)
        const f=vertex(at(center,side,width*.23*sign),col,.83)
        vertex(edge,col,1.22)
        vertex(center.addScaledVector(dir,.18),col,.96)
        indices.push(f,f+1,f+2)
      }
    }
  }
  for(let level=0;level<15;level++){
    const f=level<8?level/12:.63+(level-7)*.053
    const count=level<6?8:level<12?7:5
    for(let j=0;j<count;j++){
      if(lod===3&&j%2)continue
      const r=randomSeed(729+level*2971+j*16429)
      const a=(j+.48*r())*tau/count+level*2.39+.35*sin(level*1.8)
      const dir=horizontal(a),side=horizontal(a+PI/2)
      const y=.232+f*.768+(r()-.5)*(.056-.032*f)
      const base=root(y)
      const length=(.025+.196*(1-f**1.52))*(.77+r()*.34)
      const width=(.014+length*.19)*[1,1.1,1.24,1.52][lod]*(r()*.26+.88)
      const drop=length*(.32+.29*r())+.014*f
      const bend=(r()-.5)*length*.36
      function path(t){
        const p=at(base,dir,length*t,-drop*(1.39*t-.39*t*t)+length*.081*t**6)
        return p.addScaledVector(side,bend*sin(PI*.84*t))
      }
      const needles=pick(pine,r),snow=pick(frost,r)
      if(lod===0)limb([base,path(.39),path(.83)],[.0065*(1-.68*f),.003,.0005],0x674834)
      bough(path,width,needles,r,false,false)
      bough(path,width*1.05,snow,r,true,false)
      if(lod>=2){
        for(const sign of [-1,1]){
          const p=path(.56),q=path(.96)
          q.y-=width*.85
          q.addScaledVector(side,sign*width*.86)
          const i=vertex(at(p,side,sign*width*.72),needles,.72)
          vertex(q,needles,1.14)
          vertex(path(.89),needles,.95)
          indices.push(i,i+1,i+2)
        }
        continue
      }
      const pairs=lod===0&&level<7?4:3
      for(let k=0;k<pairs;k++)for(const sign of [-1,1]){
        const t=.16+k*.68/pairs+r()*.06
        const joint=path(t)
        const outward=width*sign*(1.5-t*.51)*(.8+r()*.38)
        const forward=length*(.35-.19*t)
        const down=width*(.67+r()*.61)+drop*.14
        const shoot=u=>at(joint,dir,forward*u,-down*u*(.6+.4*u)).addScaledVector(side,outward*u)
        const green=pick(pine,r)
        if(lod===0){
          bough(shoot,width*.47,green,r,false,true)
          if(r()<.86)bough(shoot,width*.62,snow,r,true,true)
        }
        for(let i=0;i<(lod===0&&level<9?3:2);i++){
          const from=shoot(.3+i*.14)
          const tip=at(from,dir,forward*(.4+r()*.43),-down*(.28+r()*.68))
          tip.addScaledVector(side,outward*(.18+r()*.52))
          spray(from,tip,width*(lod===0?.18:.32),pick(pine,r),r)
        }
      }
    }
  }
  return finish()
}

function birch(lod){
  const {vertex,limb,indices,finish}=builder()
  const bark=0xeee6d7,wood=0x604031
  const gold=[0xfcc85c,0xb56322,0xfa942a,0xffcf65,0xe57821,0xffdf87]
  const trunk=t=>vec(.022*sin(t*7)*t,t,.049*t*t)
  const radius=t=>.019*(1.08-t)*(.95+.32*Math.exp(-t*14))
  const spine=Array.from({length:10},(_,i)=>i===0?-.047:i/9)
  limb(spine.map(trunk),spine.map(radius),bark,[12,8,6,4][lod])
  if(lod<2){
    const r=randomSeed(73345)
    // Short broken bands and dark lenticels follow the papery white trunk.
    for(let i=0;i<(lod===0?135:49);i++){
      const y=.011+r()**1.7*.77,a=tau*r(),span=.27+r()*1.4
      const h=.001+.006*r()**3
      const col=r()>.29?0x483831:0x957e6a
      for(let j=0;j<5;j++){
        const dir=horizontal(a+j*span/4),t=y+.0014*r()
        const p=at(trunk(t),dir,radius(t)*(t<.06?1.15:1.04))
        const idx=vertex(p,col)
        vertex(at(p,dir,0,h*(.23+sin(j*PI/4)*r())),col)
        if(j)indices.push(idx-2,idx,idx-1,idx,idx+1,idx-1)
      }
    }
  }
  function leaf(origin,angle,size,r){
    const dir=horizontal(angle),side=horizontal(angle+PI/2)
    const col=gold[Math.floor(r()*gold.length)]
    const drop=size*(r()*1.26-.33)
    const m=at(origin,dir,.36*size,-drop*.25)
    const e=at(origin,dir,size,-drop)
    const tilt=(r()-.5)*size*.62
    const i=vertex(origin,col,.7)
    vertex(at(m,side,size*.315,tilt),col,1.15)
    vertex(e,col,1.35)
    vertex(at(m,side,-size*.315,-tilt),col,.82)
    if(lod===0){
      vertex(at(m,dir,0,size*.13),col,1.1)
      indices.push(i,i+1,i+4,i+1,i+2,i+4,i+2,i+3,i+4,i+3,i,i+4)
    }else indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  for(let j=0;j<20;j++){
    const r=randomSeed(68711+j*148049)
    const y=.265+.032*j+.02*r()
    const a=j*2.4+.45*r()
    const axis=horizontal(a),side=horizontal(a+PI/2)
    const length=(.05+.17*sin(PI*(y-.12)))*(.68+r()*.45)
    const rise=(1.01-y)*(.23+.25*r())
    const kink=(r()-.5)*.1
    const start=trunk(y)
    function branch(t){
      return at(start,axis,length*t,rise*(1.39*t-.39*t*t)+.008*sin(t*9)).addScaledVector(side,kink*sin(5*t))
    }
    const knots=lod<2?[0,.3,.54,.82,1]:[0,.54,1]
    const points=knots.map(branch)
    if(lod<2)limb(points,[.007,.005,.0035,.002,.0008],y<.54?0xad947f:wood,5)
    else limb(points,[.008,.004,.001],wood,3)
    const forks=[6,5,4,3][lod]
    for(let k=0;k<forks;k++){
      const rng=randomSeed(3137+j*34271+k*7433)
      const dir=horizontal(a+(k%2?1:-1)*(.65+rng()*.71))
      // Attach shoots to the actual segments, even on the coarsest model.
      const t=.32+.675*k/(forks-1)
      const next=knots.findIndex(value=>value>=t)
      const base=points[next-1].clone().lerp(points[next],(t-knots[next-1])/(knots[next]-knots[next-1]))
      const tip=at(base,dir,.042+rng()*.069,.043+rng()*.095)
      const mid=base.clone().lerp(tip,.49).addScaledVector(axis,lod<2?.018:0)
      if(lod<2)limb([base,mid,tip],[.0028,.0017,.0006],wood,4)
      else limb([base,tip],[.003,.001],wood,3)
      const shoots=[5,4,3,2][lod]
      for(let h=0;h<shoots;h++){
        const az=a+2.4*h+rng()
        const twig=horizontal(az)
        const origin=mid.clone().lerp(tip,(h+1)/shoots)
        const end=at(origin,twig,.024+rng()*.046,.054-rng()*.131)
        if(lod<2)limb([origin,end],[.00095,.00032],wood,3)
        const leaves=[9,6,4,2][lod]
        const size=[.018,.026,.037,.055][lod]
        for(let n=0;n<leaves;n++){
          const p=origin.clone().lerp(end,(n+.8)/leaves)
          leaf(p,az+n*2.4,size*(.68+rng()*.58),rng)
        }
      }
    }
  }
  return finish()
}

function windMaterial(material,clock,focus){
  material.onBeforeCompile=s=>{
    s.uniforms.woodlandTime=clock
    s.vertexShader='uniform float woodlandTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 root=instanceMatrix[3].xz;
      float phase=dot(root,vec2(.157,.083));
      float gust=sin(woodlandTime*1.24+phase)+.42*sin(woodlandTime*2.17+phase*.8);
      vec2 lean=vec2(.008,.003)*gust*position.y*position.y;
      transformed+=transpose(mat3(instanceMatrix))*vec3(lean.x,0.,lean.y)/length(instanceMatrix[0].xyz);
      transformed.y+=.108*dot(position.xz,position.xz)*sin(woodlandTime*2.14+phase+position.y*14.);
    `)
    if(material.isMeshLambertMaterial){
      s.uniforms.woodlandFocus=focus
      s.fragmentShader='uniform vec3 woodlandFocus;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      // Clear only the branches between the chase camera and the character.
      // Sample in eye space so the opening follows the player when zooming.
      if(vViewPosition.z<woodlandFocus.z+.25){
        float f=clamp(vViewPosition.z/max(.2,woodlandFocus.z),0.,1.);
        vec2 offset=(vViewPosition.xy-woodlandFocus.xy*f*.55)*vec2(1.,.95);
        float aperture=.62+vViewPosition.z*mix(.88,.31,f*f);
        float edge=smoothstep(.93,1.06,length(offset)/aperture);
        float fade=max(edge,smoothstep(woodlandFocus.z-.11,woodlandFocus.z+.17,vViewPosition.z));
        fade*=smoothstep(1.88,2.19,vViewPosition.z);
        if(fade<1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>fade)discard;
      }
    `)
    }
  }
  return material
}

// Offline Blender export and the in-game fallback share exactly the same meshes.
export function forestModels(){return [spruce(0),birch(0)]}

export function createWoodland(scene,models,trees){
  const clock={value:0},rng=randomSeed(1543)
  const focus={value:new T.Vector3()}
  const material=windMaterial(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),clock,focus)
  const depth=windMaterial(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}),clock)
  const shapes=[spruce,birch].map((build,i)=>[models?.[i]??build(0),build(1),build(2),build(3)])
  const groups=new Map(),part=new T.Object3D()
  for(const tree of trees){
    const {x,y,z,h,type}=tree
    const key=type*100000+Math.floor(x/56)*256+Math.floor(z/56)
    if(!groups.has(key))groups.set(key,{type,items:[],batches:[]})
    part.position.set(x,y-.095,z)
    part.rotation.set((rng()-.5)*.045,rng()*tau,(rng()-.5)*.05)
    const w=h*(.82+rng()*.31)
    part.scale.set(w,h,w*(.92+rng()*.17))
    part.updateMatrix()
    const tint=new T.Color(0xffffff).multiplyScalar(.85+rng()*.18)
    if(type)tint.b*=.78+rng()*.23
    groups.get(key).items.push({x,y:y+h*.45,z,h,level:-1,matrix:part.matrix.clone(),tint})
  }
  const previous=vec(Infinity),thresholds=[15,35,76]
  const frustum=new T.Frustum(),projection=new T.Matrix4(),bound=new T.Sphere()
  const previousAim=new T.Quaternion()
  let lastQuality
  return (camera,time=0,quality='high',player)=>{
    clock.value=time
    focus.value.set(player.x,player.y+1,player.z).applyMatrix4(camera.matrixWorldInverse).negate()
    const cameraPosition=camera.position
    if(previous.distanceToSquared(cameraPosition)<.36&&lastQuality===quality&&previousAim.angleTo(camera.quaternion)<.04)return
    previous.copy(cameraPosition)
    previousAim.copy(camera.quaternion)
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    lastQuality=quality
    const scale=quality==='low'?.69:quality==='balanced'?.82:quality==='ultra'?1.24:1
    for(const {type,items,batches} of groups.values()){
      let dirty=false
      for(const t of items){
        const dx=t.x-previous.x,dy=t.y-previous.y,dz=t.z-previous.z
        const distance=Math.sqrt(dx*dx+dy*dy+dz*dz)
        const d=distance/(scale*(.52+t.h*.048))
        let level=distance>(quality==='low'?145:183)?-1:d<thresholds[0]?0:d<thresholds[1]?1:d<thresholds[2]?2:3
        // Keep off-screen casters close to the hero, prune individual distant
        // crowns rather than submitting an entire forest tile on its boundary.
        if(level>=0&&distance> (quality==='low'?10:32)){
          bound.center.set(t.x,t.y,t.z)
          bound.radius=t.h*.64+1+distance*.045
          if(!frustum.intersectsSphere(bound))level=-1
        }
        // Hysteresis avoids switching back and forth when the orbit camera sways.
        if(level===t.level+1&&t.level>=0&&d<thresholds[t.level]*1.07)level=t.level
        if(t.level!==level){t.level=level;dirty=true}
      }
      if(!dirty)continue
      for(const mesh of batches)if(mesh)mesh.count=0
      for(const t of items){
        if(t.level<0)continue
        let mesh=batches[t.level]
        if(!mesh){
          mesh=new T.InstancedMesh(shapes[type][t.level],material,items.length)
          mesh.count=0
          mesh.name=(type?'Birch':'Spruce')+' LOD '+t.level
          mesh.castShadow=t.level<2
          mesh.receiveShadow=t.level<3
          mesh.customDepthMaterial=depth
          batches[t.level]=mesh
          scene.add(mesh)
        }
        mesh.setMatrixAt(mesh.count,t.matrix)
        mesh.setColorAt(mesh.count++,t.tint)
      }
      for(const mesh of batches)if(mesh){
        mesh.visible=mesh.count>0
        if(mesh.visible){
          mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
          mesh.computeBoundingSphere()
        }
      }
    }
  }
}
