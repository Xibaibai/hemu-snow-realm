import * as T from 'three'
import {terrain,randomSeed} from './land.js'

const {sin,cos,PI,hypot}=Math, tau=PI*2
const V=(...p)=>new T.Vector3(...p)
const snow=0xf3f8ff, timber=0x784734, brass=0xd69e55

// Bake the small pieces per site, keeping unlit surfaces in their own batch.
function batch(scene,name,bright=false){
  const pos=[],rgb=[],tint=new T.Color()
  function tri(a,b,c,color,end=color){
    pos.push(...a,...b,...c)
    tint.set(color)
    rgb.push(...tint,...tint,...tint.set(end))
  }
  function quad(a,b,c,d,color,end=color){
    tri(a,b,c,color,end)
    tri(c,d,a,end,color)
  }
  function band(x,y,z,r,top,h,color,n=12,yaw=0){
    const p=(i,R,Y)=>[x+R*sin(i*tau/n+yaw),Y,z+R*cos(i*tau/n+yaw)]
    for(let i=0;i<n;i++){
      quad(p(i,r,y),p(i+1,r,y),p(i+1,top,y+h),p(i,top,y+h),color)
      tri(p(i,top,y+h),p(i+1,top,y+h),[x,y+h,z],color)
    }
  }
  function beam(a,b,r,color,n=6){
    const axis=V(...b).sub(V(...a)).normalize()
    const u=V(0,1,0)
    if(Math.abs(axis.y)>.95)u.set(1,0,0)
    u.cross(axis).normalize().multiplyScalar(r)
    const v=axis.clone().cross(u)
    const edge=(p,i)=>V(...p).addScaledVector(u,cos(i*tau/n)).addScaledVector(v,sin(i*tau/n))
    for(let i=0;i<n;i++)quad(edge(a,i),edge(a,i+1),edge(b,i+1),edge(b,i),color)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.computeVertexNormals()
    const Material=bright?T.MeshBasicMaterial:T.MeshLambertMaterial
    const m=new T.Mesh(g,new Material({vertexColors:true,side:T.DoubleSide}))
    m.name=name
    m.castShadow=m.receiveShadow=!bright
    scene.add(m)
    return m
  }
  return {tri,quad,band,beam,finish}
}

function valley(scene,crystalModel){
  const instances=[]
  const rock=batch(scene,'valley · ruins'),ice=batch(scene,'valley · ice',true)
  const glyph=batch(scene,'valley · seals',true),rand=randomSeed(541)
  const facets=[0x2c73be,0x64d8ff,0x3ca5ea,0x4884d5,0x9aefff,0x4aaae5]
  function shard(x,z,h,r,dx,dz){
    const y=terrain(x,z),phase=rand()*tau
    if(crystalModel){
      const c=cos(phase)*r,s=sin(phase)*r
      instances.push(new T.Matrix4().set(
        c,dx,s,x,
        0,h+.7,0,y-.7,
        -s,dz,c,z,
        0,0,0,1
      ))
      return
    }
    const point=(i,t,w)=>[x+dx*t+r*w*sin(phase+i*PI/3),y+t*h,z+dz*t+r*w*cos(phase+i*PI/3)]
    const base=i=>point(i,-.7/h,1),shoulder=i=>point(i,.72+.07*cos(i*PI/3),.78)
    for(let i=0;i<6;i++){
      const a=shoulder(i),b=shoulder(i+1),tip=point(0,1,0)
      ice.quad(base(i),base(i+1),b,a,i%2?0x334990:0x437ac0,facets[i])
      ice.tri(a,b,tip,facets[(i+2)%6],0xf4ffff)
      if(i%2===0)ice.beam(a,tip,.022,0xe3ffff,3)
    }
  }
  for(const [x,z,h] of [[-7,-108,6],[-4,-122,10],[3,-128,14],[17,-128,12],[24,-122,9],[27,-108,7]]){
    const side=Math.sign(x-10)
    shard(x,z,h,1.26,side*h*.16,-.75)
    for(let i=0;i<7;i++){
      const a=i*tau/7,k=i%2?.65:.36
      shard(x+1.12*cos(a),z+1.12*sin(a),h*k*(.65+rand()*.5),.42+rand()*.34,
        cos(a)*k*4,sin(a)*k*3)
    }
    rock.band(x,terrain(x,z)-.84,z,2.3,1.55,1.28,snow,9)
  }
  for(const [x,z,h] of [[-7,-116,3.6],[0,-125,6],[20,-125,5],[27,-116,4.2]]){
    const y=terrain(x,z),angle=Math.atan2(10-x,-111-z)
    const stone=(d,r,R,H,c)=>rock.band(x,y+d,z,r,R,H,c,8,angle+PI/8)
    stone(-.8,1.35,1.29,1.22,0x47577a)
    stone(.42,1.26,.94,.27,0x8396ae)
    stone(.69,.94,.78,h-.69,0x4a6386)
    for(const d of [.8,h-.68]){
      stone(d,1.02,1.02,.24,0x2e4164)
      stone(d+.24,1.04,1.04,.07,brass)
    }
    for(let i=0;i<8;i++){
      const a=angle+i*PI/4
      const p=(r,H)=>[x+r*sin(a),y+H,z+r*cos(a)]
      ice.beam(p(.86,1.19),p(.75,h-.79),.038,0x84ebff,4)
      const H=h+.25+rand()*.92
      rock.beam(p(.5,h-.12),p(.5,H),.31,0x607699)
      rock.band(x+.5*sin(a),y+H-.07,z+.5*cos(a),.34,.2,.13,snow,6)
    }
    const mark=(u,v)=>[x+cos(angle)*u,y+h+2.62+v,z-sin(angle)*u]
    for(const s of [-1,1])for(const t of [-1,1]){
      glyph.beam(mark(0,t*1.16),mark(s*.72,0),.052,0x56eaff,4)
      glyph.beam(mark(s*.91,t*.04),mark(s*.62,t*.51),.032,0xcfffff,4)
      glyph.tri(mark(0,t*.86),mark(s*.2,0),mark(0,0),0x3bcaff,0xffffff)
    }
  }
  if(crystalModel){
    for(const {geometry,material,matrix} of crystalModel){
      const mesh=new T.InstancedMesh(geometry,material,instances.length),m=new T.Matrix4()
      instances.forEach((transform,i)=>mesh.setMatrixAt(i,m.multiplyMatrices(transform,matrix)))
      mesh.castShadow=mesh.receiveShadow=true
      mesh.computeBoundingSphere()
      scene.add(mesh)
    }
  }
  rock.finish()
  if(!crystalModel)ice.finish()
  return glyph.finish()
}

function camp(scene){
  const cloth=batch(scene,'camp · felt and timber'),lit=batch(scene,'camp · hearth',true)
  const fx=95.8,fz=58.5,fy=terrain(fx,fz)
  for(const [x,z,c] of [[98,55,0x9e3541],[98.5,61,0x246782],[91,62,0xac4831]]){
    const y=terrain(x,z),yaw=Math.atan2(fx-x,fz-z)
    const p=(u,v,w)=>[x+cos(yaw)*u+sin(yaw)*w,y+v,z-sin(yaw)*u+cos(yaw)*w]
    const ring=(d,r,R,H,color)=>cloth.band(x,y+d,z,r,R,H,color,16,yaw+PI/16)
    ring(-.65,1.74,1.66,2.37,0xf1d8b4)
    ring(.12,1.75,1.75,.22,c)
    ring(1.38,1.7,1.7,.32,c)
    ring(1.49,1.72,1.72,.05,brass)
    ring(1.7,1.86,.44,.91,c)
    ring(1.82,1.78,.44,.87,snow)
    ring(2.62,.5,.46,.21,c)
    ring(2.83,.49,.15,.14,snow)
    for(let i=0;i<16;i++){
      const a=i*PI/8+yaw
      const at=(d,r,A=a)=>[x+r*sin(A),y+d,z+r*cos(A)]
      cloth.beam(at(-.46,1.72),at(1.72,1.67),.026,timber)
      cloth.tri(at(1.41,1.69,a-.119),at(1.41,1.69,a+.119),at(1.19,1.69),c)
    }
    lit.quad(p(-.46,-.1,1.71),p(.46,-.1,1.71),p(.46,1.46,1.71),p(-.46,1.46,1.71),0xff9537,0xffeeb2)
    for(const s of [-1,1]){
      cloth.beam(p(.5*s,-.46,1.73),p(.5*s,1.59,1.73),.082,timber)
      cloth.tri(p(.46*s,0,1.75),p(.46*s,1.44,1.75),p(0,1.44,1.75),c)
    }
    cloth.beam(p(-.64,1.54,1.76),p(.64,1.54,1.76),.1,timber)
    cloth.beam(p(0,-.22,1.73),p(0,1.49,1.73),.034,timber)
  }
  for(let i=0;i<12;i++){
    const a=i*tau/12,x=fx+.78*sin(a),z=fz+.78*cos(a)
    cloth.band(x,terrain(x,z)-.16,z,.27,.18,.39+.064*cos(3*a),i%2?0x605764:0x837777,6,a)
    if(i%2===0)cloth.beam([x,fy+.14,z],[fx-.2*sin(a),fy+.59,fz-.2*cos(a)],.123,0x572e26)
  }
  lit.band(fx,fy-.13,fz,.74,.58,.33,0xff5412)
  cloth.finish()
  lit.finish()
  const fire=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),32)
  fire.name='camp · sparks'
  const part=new T.Object3D()
  for(let i=0;i<fire.count;i++)fire.setColorAt(i,new T.Color([0xff6416,0xffbc27,0xfff6ab][i%3]))
  fire.boundingSphere=new T.Sphere(V(fx,fy+1,fz),2.4)
  scene.add(fire)
  return time=>{
    for(let i=0;i<fire.count;i++){
      const a=i*2.4,t=(time*(.54+.1*sin(i))+i*.372)%1
      if(i<12){
        const h=.35+.15*sin(i+time*8)+.12*cos(i*7+time*6)
        part.position.set(fx+.32*sin(a),fy+.34+h*.54,fz+.32*cos(a))
        part.scale.set(.22,h,.22)
        part.rotation.z=.32*sin(time*4+i)
      }else{
        part.position.set(fx+.41*sin(a)+t*t*.58,fy+.54+t*2.35,fz+.38*cos(a+2*t))
        part.scale.setScalar(.046*(1-t))
      }
      part.updateMatrix()
      fire.setMatrixAt(i,part.matrix)
    }
    fire.instanceMatrix.needsUpdate=true
  }
}

function lookout(scene){
  const wood=batch(scene,'lookout · pennants')
  const dyes=[0xd44839,0xf6b541,0x26a399,0x3165a5,0xf6e2bd]
  for(const s of [-1,1]){
    const corners=[[-1+3*s,125],[-1+7*s,128],[-1+7*s,132]]
    for(const [x,z] of corners){
      const y=terrain(x,z)
      wood.band(x,y-.4,z,.16,.12,4.33,timber,8)
      for(const d of [.95,3.47,3.79])wood.band(x,y+d,z,.16,.16,.09,brass,8)
      wood.band(x,y+3.93,z,.21,.09,.34,0x943732,8)
      wood.band(x,y+4.16,z,.19,.06,.17,snow,8)
    }
    for(let i=0;i<2;i++){
      const [x,z]=corners[i],[X,Z]=corners[i+1]
      const point=(t,d)=>[x+(X-x)*t,terrain(x,z)*(1-t)+terrain(X,Z)*t+d,z+(Z-z)*t]
      for(const d of [.42,.97,1.06])wood.beam(point(0,d),point(1,d),d>1?.055:.094,d>1?snow:timber)
      const [mx,,mz]=point(.5,0)
      wood.band(mx,terrain(mx,mz)-.32,mz,.125,.12,1.52,timber,8)
      wood.band(mx,point(.5,1.15)[1],mz,.18,.1,.12,snow,8)
      const rope=t=>point(t,3.7-2.64*t*(1-t))
      for(let j=0;j<9;j++){
        const t=(j+.5)/9,bottom=rope(t)
        bottom[1]-=.57+.11*sin(j*4)
        bottom[0]+=.17
        bottom[2]+=.14
        wood.beam(rope(j/9),rope((j+1)/9),.022,timber,4)
        wood.tri(rope(t-.048),rope(t+.048),bottom,dyes[(i*2+j)%5])
      }
    }
  }
  wood.finish()
}

export function createLandmarks(scene,crystalModel=null){
  const seals=valley(scene,crystalModel),flame=camp(scene)
  lookout(scene)
  flame(0)
  return (dt,time,player)=>{
    seals.position.y=.2*sin(time*1.43)
    if(hypot(player.x-96,player.z-58)<65)flame(time)
  }
}
