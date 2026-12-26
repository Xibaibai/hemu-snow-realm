import * as T from 'three'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const Q=()=>new T.Quaternion()
const clamp=T.MathUtils.clamp
const vec=o=>V(o.x,o.y,o.z)
const up=V(0,1,0)
const gravity=9.81

// The renderer supplies clipped pieces of each cabin. Pieces remain fixed until
// their local damage or the loss of a path to the foundation releases them.
export function createBuildingDestruction(scene,houses,height,fixtures=[]){
  const solids=fixtures.map(([x,z,w,d,h])=>{
    const y=height(x,z)
    return new T.Box3(V(x-w,y-.45,z-d),V(x+w,y+h,z+d))
  })
  let renderer=null, seed=839217
  const random=()=>((seed=seed*16807%2147483647)-1)/2147483646
  const active=new Map(), cache=new Map(), particles=[]
  const chipMesh=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.96}),200)
  chipMesh.count=0;chipMesh.frustumCulled=false;chipMesh.castShadow=true
  chipMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(chipMesh)
  const dummy=new T.Object3D(), color=new T.Color()
  const crackMat=new T.MeshStandardMaterial({color:0x312119,roughness:1,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2})
  const decals=new T.Group();scene.add(decals)
  const decalRecords=[]
  const scorchPixels=new Uint8Array(64*64*4)
  for(let i=0;i<64*64;i++){
    const x=(i%64-31.5)/32,y=((i>>6)-31.5)/32
    const r=Math.hypot(x,y),noise=.78+.22*Math.sin(i*71.73)*Math.sin(i*17.19)
    scorchPixels.set([40,28,23,Math.round(255*Math.max(0,1-r)**.6*noise)],i*4)
  }
  const scorchMap=new T.DataTexture(scorchPixels,64,64);scorchMap.colorSpace=T.SRGBColorSpace
  scorchMap.needsUpdate=true;scorchMap.magFilter=T.LinearFilter
  const scorchMat=new T.MeshStandardMaterial({map:scorchMap,transparent:true,depthWrite:false,roughness:1,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3})
  function setRenderer(r){renderer=r;cache.clear()}
  function chunks(i){
    if(!renderer)return []
    if(cache.has(i))return cache.get(i)
    const list=renderer.getChunks(i).map((d,j)=>{
      const center=d.center.clone(), size=d.size.clone()
      const bounds=d.localBounds?.clone()||new T.Box3().setFromCenterAndSize(center,size)
      const inv=d.inverseCabinMatrix?.clone()||new T.Matrix4()
      const world=inv.clone().invert(), normalMatrix=new T.Matrix3().getNormalMatrix(world)
      const corners=[]
      for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])
        corners.push(V(x,y,z).applyMatrix4(world).sub(center))
      const dimensions=bounds.getSize(V()).multiplyScalar(world.getMaxScaleOnAxis())
      const mass=Math.max(1,dimensions.x*dimensions.y*dimensions.z*550)
      const orientation=Q().setFromRotationMatrix(new T.Matrix4().extractRotation(world))
      const inertia=V(dimensions.y**2+dimensions.z**2,dimensions.x**2+dimensions.z**2,dimensions.x**2+dimensions.y**2).multiplyScalar(mass/12)
      return {j,center,size,bounds,inv,world,normalMatrix,corners,mass,orientation,inertia,pos:center.clone(),q:Q(),v:V(),omega:V(),hp:1,state:'fixed',neighbors:[],base:bounds.min.y<-.1,age:0,quiet:0}
    })
    // Touching faces in cabin coordinates form a lightweight support graph.
    for(let a=0;a<list.length;a++)for(let b=a+1;b<list.length;b++){
      const A=list[a].bounds,B=list[b].bounds,eps=.025
      const overlap=['x','y','z'].map(k=>Math.min(A.max[k],B.max[k])-Math.max(A.min[k],B.min[k]))
      if(overlap.every(v=>v>=-eps)&&overlap.filter(v=>v>eps).length>=1){
        list[a].neighbors.push(b);list[b].neighbors.push(a)
      }
    }
    cache.set(i,list);return list
  }
  function near(i,p,extra=0){
    const h=houses[i],r=8*(h.scale||1)+extra
    return Math.abs(h.x-p.x)<=r&&Math.abs(h.z-p.z)<=r
  }
  function localRay(c,origin,dir){
    const iq=c.q.clone().invert()
    const o=vec(origin).sub(c.pos).applyQuaternion(iq).add(c.center)
    const d=vec(dir).applyQuaternion(iq).normalize()
    return new T.Ray(o,d).applyMatrix4(c.inv)
  }
  function intersect(c,origin,dir,max){
    const ray=localRay(c,origin,dir),p=ray.intersectBox(c.bounds,V())
    if(!p)return null
    const n=V(),lo=c.bounds.min,hi=c.bounds.max
    let best=Infinity
    for(const k of ['x','y','z'])for(const sign of [-1,1]){
      const d=Math.abs(p[k]-(sign<0?lo[k]:hi[k]))
      if(d<best){best=d;n.set(0,0,0);n[k]=sign}
    }
    p.applyMatrix4(c.world).sub(c.center).applyQuaternion(c.q).add(c.pos)
    const distance=p.distanceTo(vec(origin))
    if(distance>max)return null
    n.applyMatrix3(c.normalMatrix).normalize().applyQuaternion(c.q)
    return {point:p,normal:n,distance}
  }
  function raycast(origin,direction,maxDistance=100){
    if(!renderer||!Number.isFinite(maxDistance)||maxDistance<0)return null
    const d=vec(direction)
    if(d.lengthSq()<1e-10)return null
    d.normalize()
    let best=null
    if(solids.length){
      const ray=new T.Ray(vec(origin),d),point=V()
      for(const box of solids){
        if(!ray.intersectBox(box,point))continue
        const distance=ray.origin.distanceTo(point)
        if(distance>maxDistance||distance>=(best?.distance??Infinity))continue
        const normal=box.getParameter(point,V()).subScalar(.5)
        const axis=['x','y','z'].reduce((a,b)=>Math.abs(normal[a])>Math.abs(normal[b])?a:b)
        best={fixture:true,point:point.clone(),distance,normal:V().setComponent('xyz'.indexOf(axis),Math.sign(normal[axis]))}
      }
    }
    for(let i=0;i<houses.length;i++){
      // Falling pieces can travel beyond the original cabin footprint.
      if(!active.has(i)){
        const h=houses[i],dx=h.x-origin.x,dz=h.z-origin.z,t=clamp(dx*d.x+dz*d.z,0,maxDistance)
        if(Math.hypot(dx-d.x*t,dz-d.z*t)>9*(h.scale||1))continue
      }
      for(const c of chunks(i)){
        const h=intersect(c,origin,d,best?.distance??maxDistance)
        if(h)best={...h,houseIndex:i,chunkIndex:c.j}
      }
    }
    return best
  }
  function chip(p,dir,kind,amount){
    for(let k=0;k<amount;k++){
      if(particles.length>=200)particles.shift()
      const snow=kind==='ice'||random()<.24
      const v=vec(dir).normalize().multiplyScalar(1+random()*3).add(V((random()-.5)*3,1+random()*3,(random()-.5)*3))
      particles.push({p:vec(p),v,q:Q(),omega:V(random()*8,random()*8,random()*8),size: .025+random()*.075,life:1.4+random()*1.5,color:snow?0xd8e4e9:random()<.4?0x8e6846:0x59402c})
    }
  }
  function mark(i,c,p,n,kind){
    if(decalRecords.filter(d=>d.i===i).length>=24)return
    const h=houses[i]
    // Splits follow the timber grain on vertical faces and along the ridge.
    let u
    if(Math.abs(n.y)>.75){
      u=V(Math.sin(h.yaw||0),0,Math.cos(h.yaw||0))
      u.addScaledVector(n,-u.dot(n)).normalize()
    }else u=up.clone().cross(n).normalize()
    if(u.lengthSq()<.01)u=V(1,0,0)
    const v=n.clone().cross(u).normalize()
    const group=new T.Group(),positions=[]
    const at=(x,y)=>vec(p).addScaledVector(u,x).addScaledVector(v,y).addScaledVector(n,.026)
    function line(a,b,w){
      const s=b.clone().sub(a).cross(n).normalize().multiplyScalar(w)
      positions.push(...a.clone().add(s),...a.clone().sub(s),...b,...b,...a.clone().sub(s),...b.clone().sub(s))
    }
    for(let k=0;k<4;k++){
      const side=k%2?1:-1,length=.28+random()*.55
      let x=0,y=(random()-.5)*.055,prev=at(x,y)
      for(let j=1;j<=4;j++){
        x=side*length*j/4;y+=(random()-.5)*.06
        const next=at(x,y);line(prev,next,.012*(1-j/5));prev=next
        if(j===2&&k<2)line(next,at(x+side*.13,y+(random()-.5)*.15),.004)
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.computeVertexNormals()
    group.add(new T.Mesh(geo,crackMat))
    if(kind==='fire'){
      const spot=new T.Mesh(new T.PlaneGeometry(1.25,1.25),scorchMat)
      spot.position.copy(p).addScaledVector(n,.018);spot.quaternion.setFromUnitVectors(V(0,0,1),n);group.add(spot)
    }
    // Geometry is authored in its initial world pose. Transform around the piece.
    decals.add(group);decalRecords.push({i,c,group})
  }
  function release(c,direction,p,power,unsupported=false){
    if(c.state!=='fixed')return
    c.state='falling';c.hp=0;c.age=0;c.quiet=0
    const d=vec(direction).normalize()
    if(unsupported){
      // Unloaded pieces fall from their current pose after losing support.
      c.v.set(0,0,0)
      c.omega.set((random()-.5)*.35,0,(random()-.5)*.35)
      return
    }
    const speed=(.6+Math.min(power,3)*1.7)*clamp(Math.cbrt(1800/c.mass),.35,1.7)
    c.v.copy(d).multiplyScalar(speed)
    const impulse=c.v.clone().multiplyScalar(c.mass)
    c.omega.copy(vec(p).sub(c.center).cross(impulse)).applyQuaternion(c.orientation.clone().invert())
    c.omega.x/=c.inertia.x;c.omega.y/=c.inertia.y;c.omega.z/=c.inertia.z
    c.omega.applyQuaternion(c.orientation)
  }
  function unsupported(list){
    const seen=new Set(),queue=[]
    for(const c of list)if(c.state==='fixed'&&c.base){seen.add(c.j);queue.push(c.j)}
    for(let k=0;k<queue.length;k++)for(const n of list[queue[k]].neighbors){
      if(!seen.has(n)&&list[n].state==='fixed'){seen.add(n);queue.push(n)}
    }
    return list.filter(c=>c.state==='fixed'&&!seen.has(c.j))
  }
  function damage(i,j,p,d,power,kind,hitNormal=null){
    const list=chunks(i),c=list[j]
    if(!c||c.state!=='fixed')return false
    if(!active.has(i)){active.set(i,true);renderer.activate(i)}
    const normal=hitNormal?vec(hitNormal).normalize():vec(d).normalize().negate()
    c.hp-=power
    mark(i,c,p,normal,kind)
    chip(p,normal.clone().multiplyScalar(.65).addScaledVector(d,.35),kind,Math.min(24,Math.ceil(5+power*7)))
    if(c.hp<=0){
      release(c,d,p,power)
      for(const other of unsupported(list))release(other,d,p,0,true)
    }
    return true
  }
  function hit(point,direction,power=.35,kind='slash'){
    if(!renderer||!(power>0))return false
    // Probe slightly inward from the impact surface to select the struck cell.
    const d=vec(direction).normalize();if(d.lengthSq()<.01)d.set(0,-1,0)
    const start=vec(point).addScaledVector(d,-.55)
    let h=raycast(start,d,1.2)
    if(h?.fixture){
      chip(h.point,h.normal,kind,Math.ceil(4+power*8))
      return true
    }
    if(!h){
      // A cast may land exactly on a box boundary, or use a broad surface normal.
      let best=.38
      for(let i=0;i<houses.length;i++)if(near(i,point))for(const c of chunks(i)){
        if(c.state!=='fixed')continue
        const local=vec(point).sub(c.pos).applyQuaternion(c.q.clone().invert()).add(c.center).applyMatrix4(c.inv)
        const q=c.bounds.clampPoint(local,V()).applyMatrix4(c.world).sub(c.center).applyQuaternion(c.q).add(c.pos)
        const dist=q.distanceTo(vec(point))
        if(dist<best){best=dist;h={houseIndex:i,chunkIndex:c.j,point:q}}
      }
    }
    return h?damage(h.houseIndex,h.chunkIndex,h.point,d,power,kind,h.normal):false
  }
  function areaImpact(point,radius,power=1,kind='fire',origin=null){
    if(!renderer||!(radius>0&&power>0))return 0
    const source=origin?vec(origin):vec(point).add(V(0,.8,0)),candidates=[]
    for(let i=0;i<houses.length;i++)if(near(i,point,radius))for(const c of chunks(i)){
      if(c.state!=='fixed')continue
      const local=source.clone().sub(c.pos).applyQuaternion(c.q.clone().invert()).add(c.center).applyMatrix4(c.inv)
      const p=c.bounds.clampPoint(local,V()).applyMatrix4(c.world).sub(c.center).applyQuaternion(c.q).add(c.pos)
      const dist=p.distanceTo(vec(point));if(dist>radius)continue
      const dir=p.clone().sub(source);if(dir.lengthSq()<1e-8)dir.copy(c.pos).sub(source)
      if(dir.lengthSq()<1e-8)dir.set(0,-1,0)
      dir.normalize()
      const h=raycast(source,dir,source.distanceTo(p)+.35)
      if(h&&h.houseIndex===i&&h.chunkIndex===c.j)candidates.push({h,dir,dist})
    }
    candidates.sort((a,b)=>a.dist-b.dist)
    let count=0
    for(const {h,dir,dist} of candidates.slice(0,8)){
      if(damage(h.houseIndex,h.chunkIndex,h.point,dir,power*(.35+.65*(1-dist/radius)),kind,h.normal))count++
    }
    return count
  }
  function worldBox(c){
    const box=new T.Box3()
    for(const p of c.corners)box.expandByPoint(p.clone().applyQuaternion(c.q).add(c.pos))
    return box
  }
  function blocks(x,z,r=.4){
    const y=height(x,z)
    return !!wall(x,y+.5,z)||!!wall(x+r,y+.5,z)||!!wall(x-r,y+.5,z)||!!wall(x,y+.5,z+r)||!!wall(x,y+.5,z-r)
  }
  function wall(x,y,z){
    // Include the overhang and the near plane, even in gaps between stalls.
    if(solids.some(b=>x>b.min.x-.57&&x<b.max.x+.57&&z>b.min.z-.53&&z<b.max.z+.53&&y>=b.min.y&&y<b.max.y+.52))return true
    for(let i=0;i<houses.length;i++){
      if(!active.has(i)&&!near(i,{x,z},0))continue
      if(!renderer||!active.has(i)){
        const h=houses[i],s=h.scale||1,co=Math.cos(h.yaw||0),si=Math.sin(h.yaw||0)
        const u=co*(x-h.x)-si*(z-h.z),v=si*(x-h.x)+co*(z-h.z)
        if(Math.abs(u)>4.99*s||Math.abs(v)>3.91*s)continue
        const localY=(y-(h.y??height(h.x,h.z)))/s
        if(localY>-.74&&localY<6.44-.64*Math.abs(u/s))return true
      }else for(const c of chunks(i)){
        const p=V(x,y,z).sub(c.pos).applyQuaternion(c.q.clone().invert()).add(c.center).applyMatrix4(c.inv)
        if(c.bounds.containsPoint(p))return true
      }
    }
    return false
  }
  function resolve(x,z,r=.4){
    for(let iteration=0;iteration<3;iteration++){
      let changed=false
      for(let i=0;i<houses.length;i++){
        if(!active.has(i)&&!near(i,{x,z},r))continue
        const h=houses[i],floor=height(x,z)
        // Use the same oriented footprint as movement before a cabin is hit.
        if(!active.has(i)||!renderer){
          const co=Math.cos(h.yaw||0),si=Math.sin(h.yaw||0),s=h.scale||1
          let u=co*(x-h.x)-si*(z-h.z),v=si*(x-h.x)+co*(z-h.z)
          const w=4.33*s+r-Math.abs(u),d=3.53*s+r-Math.abs(v)
          if(w>0&&d>0){
            if(w<d)u+=w*Math.sign(u||1);else v+=d*Math.sign(v||1)
            x=h.x+co*u+si*v;z=h.z-si*u+co*v;changed=true
          }
        }else {
          const list=chunks(i)
          if(list.length){
            const first=list[0],local=V(x,floor,z).applyMatrix4(first.inv)
            const scale=1/first.inv.getMaxScaleOnAxis(),rr=r/scale
            const rects=list.filter(c=>c.state==='fixed'&&local.y+1.65/scale>=c.bounds.min.y&&local.y<=c.bounds.max.y-.08).map(c=>c.bounds)
            const overlaps=(u,v,b)=>Math.hypot(u-clamp(u,b.min.x,b.max.x),v-clamp(v,b.min.z,b.max.z))<rr-1e-7
            if(rects.some(b=>overlaps(local.x,local.z,b))){
              // Resolve against the union so shared cell boundaries cannot push
              // a character back and forth inside an intact wall.
              let best=null,dist=Infinity
              function candidate(u,v){
                const d=Math.hypot(u-local.x,v-local.z)
                if(d<dist&&!rects.some(b=>overlaps(u,v,b))){best=[u,v];dist=d}
              }
              for(const b of rects){
                candidate(b.min.x-rr,local.z);candidate(b.max.x+rr,local.z)
                candidate(local.x,b.min.z-rr);candidate(local.x,b.max.z+rr)
                const u=clamp(local.x,b.min.x,b.max.x),v=clamp(local.z,b.min.z,b.max.z)
                const dx=local.x-u,dz=local.z-v,d=Math.hypot(dx,dz)
                if(d>1e-8)candidate(u+dx*rr/d,v+dz*rr/d)
              }
              if(best){
                const p=V(best[0],local.y,best[1]).applyMatrix4(first.world)
                x=p.x;z=p.z;changed=true
              }
            }
          }
          for(const c of list)if(c.state!=='fixed'){
            const b=worldBox(c)
            if(b.min.y>floor+1.65||b.max.y<floor+.08)continue
            const nx=clamp(x,b.min.x,b.max.x),nz=clamp(z,b.min.z,b.max.z)
            let dx=x-nx,dz=z-nz,d=Math.hypot(dx,dz)
            if(d>=r)continue
            if(d>1e-8){x+=dx*(r-d)/d;z+=dz*(r-d)/d}
            else {
              const sides=[x-b.min.x,b.max.x-x,z-b.min.z,b.max.z-z],s=sides.indexOf(Math.min(...sides))
              if(s===0)x=b.min.x-r;else if(s===1)x=b.max.x+r;else if(s===2)z=b.min.z-r;else z=b.max.z+r
            }
            changed=true
          }
        }
      }
      if(!changed)break
    }
    return {x,z}
  }
  function integrate(c,dt){
    c.age+=dt
    const oldPos=c.pos.clone(),oldQ=c.q.clone()
    const contacts=[]
    for(const i of active.keys()){
      for(const other of chunks(i)){
        if(other===c||other.state==='falling'||other.pos.distanceToSquared(c.pos)>120)continue
        contacts.push({other,box:other.state==='fixed'?null:worldBox(other)})
      }
    }
    c.v.y-=gravity*dt;c.pos.addScaledVector(c.v,dt)
    const spin=c.omega.length()
    if(spin>1e-6)c.q.premultiply(Q().setFromAxisAngle(c.omega.clone().multiplyScalar(1/spin),spin*dt)).normalize()
    let penetration=0
    for(const corner of c.corners){
      const p=corner.clone().applyQuaternion(c.q).add(c.pos)
      penetration=Math.max(penetration,height(p.x,p.z)-p.y)
      const old=corner.clone().applyQuaternion(oldQ).add(oldPos)
      if(p.y>=old.y)continue
      // Catch downward crossings of the top of a nearby piece. Ignore existing
      // overlap at release so adjacent pieces can separate freely.
      for(const {other,box} of contacts){
          if(box){
            if(p.x<box.min.x||p.x>box.max.x||p.z<box.min.z||p.z>box.max.z)continue
            if(old.y>=box.max.y-.03&&p.y<box.max.y)penetration=Math.max(penetration,box.max.y-p.y)
          }else{
            const local=p.clone().applyMatrix4(other.inv),previous=old.clone().applyMatrix4(other.inv)
            const b=other.bounds
            if(local.x<b.min.x||local.x>b.max.x||local.z<b.min.z||local.z>b.max.z)continue
            if(previous.y>=b.max.y-.03&&local.y<b.max.y){
              const top=V(local.x,b.max.y,local.z).applyMatrix4(other.world)
              penetration=Math.max(penetration,top.y-p.y)
            }
          }
      }
    }
    if(penetration>0){
      c.pos.y+=penetration
      if(c.v.y<0)c.v.y*=-.17
      c.v.x*=Math.pow(.12,dt);c.v.z*=Math.pow(.12,dt)
      c.omega.multiplyScalar(Math.pow(.07,dt))
      c.quiet+=dt
    }else c.quiet=0
    if(c.quiet>.65&&(c.v.length()<.8&&c.omega.length()<.6)||c.age>15){
      c.state='settled';c.v.set(0,0,0);c.omega.set(0,0,0)
    }
  }
  function update(dt){
    if(!(dt>0))return
    dt=Math.min(dt,.1)
    for(const i of active.keys())for(const c of chunks(i))if(c.state==='falling'){
      // Small substeps avoid tunnelling into the snow on slow frames.
      const steps=Math.ceil(dt/.025)
      for(let k=0;k<steps&&c.state==='falling';k++)integrate(c,dt/steps)
      renderer.setChunk(i,c.j,c.pos,c.q)
      for(const d of decalRecords)if(d.c===c){
        d.group.quaternion.copy(c.q)
        d.group.position.copy(c.pos).sub(c.center.clone().applyQuaternion(c.q))
      }
    }
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];p.life-=dt
      if(p.life<=0){particles.splice(i,1);continue}
      p.v.y-=gravity*dt;p.p.addScaledVector(p.v,dt)
      const floor=height(p.p.x,p.p.z)+p.size*.45
      if(p.p.y<floor){p.p.y=floor;p.v.y=Math.abs(p.v.y)*.24;p.v.x*=.66;p.v.z*=.66}
      const a=p.omega.length();if(a>1e-6)p.q.premultiply(Q().setFromAxisAngle(p.omega.clone().multiplyScalar(1/a),a*dt))
    }
    chipMesh.count=particles.length
    particles.forEach((p,i)=>{
      dummy.position.copy(p.p);dummy.quaternion.copy(p.q);dummy.scale.set(p.size*1.5,p.size*.58,p.size)
      dummy.updateMatrix();chipMesh.setMatrixAt(i,dummy.matrix);chipMesh.setColorAt(i,color.setHex(p.color))
    })
    chipMesh.instanceMatrix.needsUpdate=true
    if(chipMesh.instanceColor)chipMesh.instanceColor.needsUpdate=true
  }
  function reset(){
    if(renderer)renderer.reset()
    active.clear();cache.clear();particles.length=0;chipMesh.count=0
    for(const d of decalRecords){
      d.group.traverse(o=>{if(o.geometry)o.geometry.dispose()})
      decals.remove(d.group)
    }
    decalRecords.length=0;seed=839217
  }
  function dispose(){
    reset();scene.remove(chipMesh,decals);chipMesh.geometry.dispose();chipMesh.material.dispose()
    crackMat.dispose();scorchMat.dispose();scorchMap.dispose()
  }
  return {setRenderer,hit,areaImpact,raycast,resolve,blocks,wall,update,reset,dispose}
}
