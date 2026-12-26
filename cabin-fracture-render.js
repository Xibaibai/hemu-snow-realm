import * as T from 'three'

// Clip the original, textured cabin surfaces into spatial cells. UVs and normals
// interpolate along the cuts, so the intact and separated surfaces match.
function fractureParts(parts) {
  const bounds=new T.Box3(), transformed=parts.map(({geometry,material,matrix})=>{
    const g=geometry.index?geometry.toNonIndexed():geometry.clone()
    g.applyMatrix4(matrix)
    g.computeBoundingBox()
    bounds.union(g.boundingBox)
    return {g,material}
  })
  const count=[4,4,4], extent=bounds.getSize(new T.Vector3())
  const min=bounds.min.toArray(), step=extent.toArray().map((n,i)=>n/count[i])
  const cells=new Map()
  function clip(poly,axis,plane,sign) {
    if(!poly.length)return poly
    const out=[]
    let a=poly[poly.length-1], da=(a[axis]-plane)*sign
    for(const b of poly) {
      const db=(b[axis]-plane)*sign
      if((da>=0)!==(db>=0)){
        const t=da/(da-db)
        out.push(a.map((v,i)=>v+(b[i]-v)*t))
      }
      if(db>=0)out.push(b)
      a=b;da=db
    }
    return out
  }
  for(let m=0;m<transformed.length;m++){
    const {g,material}=transformed[m]
    const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv
    const vertex=i=>[p.getX(i),p.getY(i),p.getZ(i),n?.getX(i)??0,n?.getY(i)??1,n?.getZ(i)??0,uv?.getX(i)??0,uv?.getY(i)??0]
    for(let i=0;i<p.count;i+=3){
      const tri=[vertex(i),vertex(i+1),vertex(i+2)]
      const cellIndex=(v,a)=>Math.max(0,Math.min(count[a]-1,Math.floor((v-min[a])/step[a])))
      const lo=[0,1,2].map(a=>cellIndex(Math.min(...tri.map(v=>v[a])),a))
      const hi=[0,1,2].map(a=>cellIndex(Math.max(...tri.map(v=>v[a])),a))
      for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){
        const ids=[x,y,z]
        let poly=tri
        for(let a=0;a<3&&poly.length;a++){
          poly=clip(poly,a,min[a]+ids[a]*step[a],1)
          poly=clip(poly,a,min[a]+(ids[a]+1)*step[a],-1)
        }
        if(poly.length<3)continue
        const key=x+4*y+16*z
        if(!cells.has(key))cells.set(key,{bounds:new T.Box3(),materials:new Map()})
        const cell=cells.get(key)
        if(!cell.materials.has(m))cell.materials.set(m,{material,vertices:[]})
        const verts=cell.materials.get(m).vertices
        for(let j=1;j<poly.length-1;j++)for(const v of [poly[0],poly[j],poly[j+1]]){
          verts.push(v)
          cell.bounds.expandByPoint(new T.Vector3(v[0],v[1],v[2]))
        }
      }
    }
    g.dispose()
  }
  // The cabin's timber core is a box in make_cabins.py. Close its internal
  // cut planes so detached pieces have visible wood faces from every angle.
  const woodIndex=parts.findIndex(p=>p.material.name.toLowerCase().includes('pine'))
  if(woodIndex>=0){
    const coreMin=[-3.9,-.7,-2.9],coreMax=[3.9,3.4,2.9]
    for(const [key,cell] of cells){
      const ids=[key%4,Math.floor(key/4)%4,Math.floor(key/16)%4]
      const lo=ids.map((id,a)=>Math.max(coreMin[a],min[a]+id*step[a]))
      const hi=ids.map((id,a)=>Math.min(coreMax[a],min[a]+(id+1)*step[a]))
      if(lo.some((v,a)=>v>=hi[a]))continue
      for(let a=0;a<3;a++)for(const sign of [-1,1]){
        const plane=min[a]+(ids[a]+(sign>0?1:0))*step[a]
        if(plane<=coreMin[a]+1e-4||plane>=coreMax[a]-1e-4)continue
        const b=(a+1)%3,c=(a+2)%3
        const corners=[[0,0],[1,0],[1,1],[0,1]].map(([j,k])=>{
          const p=[0,0,0],n=[0,0,0]
          p[a]=plane;p[b]=j?hi[b]:lo[b];p[c]=k?hi[c]:lo[c];n[a]=sign
          const uv=a===1?[p[0]/3,p[2]/3]:[p[a===0?2:0]/3,p[1]/1.5]
          return [...p,...n,...uv]
        })
        if(sign<0)corners.reverse()
        if(!cell.materials.has(woodIndex))cell.materials.set(woodIndex,{material:parts[woodIndex].material,vertices:[]})
        const verts=cell.materials.get(woodIndex).vertices
        for(const j of [0,1,2,0,2,3]){
          const v=corners[j];verts.push(v)
          cell.bounds.expandByPoint(new T.Vector3(v[0],v[1],v[2]))
        }
      }
    }
  }
  return [...cells.entries()].sort((a,b)=>a[0]-b[0]).map(([,cell])=>{
    const center=cell.bounds.getCenter(new T.Vector3())
    const meshes=[]
    for(const {material,vertices} of cell.materials.values()){
      const p=[],n=[],uv=[]
      for(const v of vertices){
        p.push(v[0]-center.x,v[1]-center.y,v[2]-center.z)
        n.push(v[3],v[4],v[5]);uv.push(v[6],v[7])
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
      geo.setAttribute('normal',new T.Float32BufferAttribute(n,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geo.computeBoundingSphere()
      meshes.push({geometry:geo,material})
    }
    return {center,bounds:cell.bounds,meshes}
  })
}

export function createCabinFractureRenderer(scene,parts,houses,height) {
  const cells=fractureParts(parts), dummy=new T.Object3D(), tmp=new T.Matrix4()
  const instanceMeshes=[]
  const tones=[[.48,.78,.83],[.88,.57,.32],[.68,.48,.39],[.75,.78,.58]]
  const records=houses.map(({x,z,yaw=0,scale=1})=>{
    dummy.position.set(x,height(x,z),z)
    dummy.rotation.set(0,yaw,0)
    dummy.scale.setScalar(scale)
    dummy.updateMatrix()
    const matrix=dummy.matrix.clone(), inverse=matrix.clone().invert()
    const rotation=dummy.quaternion.clone()
    const chunks=cells.map(c=>{
      const worldBounds=c.bounds.clone().applyMatrix4(matrix)
      return {center:c.center.clone().applyMatrix4(matrix),size:worldBounds.getSize(new T.Vector3()),
        localBounds:c.bounds.clone(),inverseCabinMatrix:inverse}
    })
    const sphere=new T.Sphere(new T.Vector3(x,dummy.position.y+scale*3,z),7.65*scale)
    return {matrix,rotation,scale,chunks,groups:null,materials:[],sphere}
  })
  for(const {geometry,material,matrix:local} of parts){
    const mesh=new T.InstancedMesh(geometry,material,houses.length)
    records.forEach((r,i)=>{
      mesh.setMatrixAt(i,tmp.multiplyMatrices(r.matrix,local))
      if(material.name.includes('cedar'))mesh.setColorAt(i,new T.Color().setRGB(...tones[(i*7+1)%tones.length]))
      else if(material.name.includes('pine')){
        const shade=.83+.17*((i*37%17)/16)
        mesh.setColorAt(i,new T.Color().setRGB(shade,shade*.98,shade*.96))
      }
    })
    mesh.castShadow=!material.emissiveIntensity||!material.name.includes('windows')
    mesh.receiveShadow=true
    mesh.computeBoundingSphere()
    scene.add(mesh)
    const colors=mesh.instanceColor?.array.slice()
    instanceMeshes.push({mesh,colors,originals:records.map((_,i)=>{const m=new T.Matrix4();mesh.getMatrixAt(i,m);return m})})
  }
  const frustum=new T.Frustum(),projection=new T.Matrix4(),visible=[]
  let dirty=true
  function cull(camera,p,quality){
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let count=0
    for(let i=0;i<records.length;i++){
      const {groups,sphere}=records[i]
      if(groups)continue
      const dx=sphere.center.x-p.x,dz=sphere.center.z-p.z
      const d2=dx*dx+dz*dz
      if(d2>185*185)continue
      if((quality==='low'||d2>38*38)&&!frustum.intersectsSphere(sphere))continue
      if(visible[count]!==i)dirty=true
      visible[count++]=i
    }
    if(!dirty&&visible.length===count)return
    visible.length=count
    for(const {mesh,originals,colors} of instanceMeshes){
      for(let j=0;j<count;j++){
        const i=visible[j]
        mesh.setMatrixAt(j,originals[i])
        if(colors)mesh.instanceColor.setXYZ(j,colors[i*3],colors[i*3+1],colors[i*3+2])
      }
      mesh.count=count
      mesh.instanceMatrix.needsUpdate=true
      if(colors)mesh.instanceColor.needsUpdate=true
    }
    dirty=false
  }
  function activate(i){
    const r=records[i]
    if(!r||r.groups)return
    dirty=true
    const tinted=new Map()
    const getMaterial=source=>{
      if(tinted.has(source))return tinted.get(source)
      const m=source.clone()
      if(source.name.includes('cedar'))m.color.multiply(new T.Color().setRGB(...tones[(i*7+1)%tones.length]))
      else if(source.name.includes('pine')){
        const s=.83+.17*((i*37%17)/16)
        m.color.multiply(new T.Color().setRGB(s,s*.98,s*.96))
      }
      tinted.set(source,m);r.materials.push(m)
      return m
    }
    r.groups=cells.map((c,j)=>{
      const group=new T.Group()
      group.position.copy(r.chunks[j].center)
      group.quaternion.copy(r.rotation)
      group.scale.setScalar(r.scale)
      for(const {geometry,material} of c.meshes){
        const mesh=new T.Mesh(geometry,getMaterial(material))
        mesh.castShadow=mesh.receiveShadow=true
        group.add(mesh)
      }
      scene.add(group)
      return group
    })
  }
  function setChunk(i,j,position,deltaRotation){
    const r=records[i],g=r?.groups?.[j]
    if(!g)return
    g.position.copy(position)
    g.quaternion.copy(deltaRotation).multiply(r.rotation)
  }
  function reset(){
    records.forEach((r,i)=>{
      if(!r.groups)return
      for(const g of r.groups)scene.remove(g)
      for(const m of r.materials)m.dispose()
      r.groups=null;r.materials=[]
      dirty=true
    })
  }
  return {getChunks:i=>records[i]?.chunks??[],activate,setChunk,reset,cull}
}
