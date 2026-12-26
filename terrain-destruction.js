import * as T from 'three'
import {height,terrain,shore,lake,bridges,houses,limit,fixtures,onPier} from './land.js'

// World-space field shared by the snow shader and gameplay queries.
export const DAMAGE_SPAN=432
const SIZE=1024, STEP=DAMAGE_SPAN/SIZE, DEPTH=.55, RIM=.16
const MAX_SCARS=18, TERRAIN_STEP=.75
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const defaults={slash1:[1.3,.36],slash2:[1.5,.43],slash3:[2.15,.68],
  ice:[3.1,.72],fire:[4.2,1],storm:[2.65,.76],wolf:[.85,.24],golem:[2.6,.83],dragon:[4.6,1]}
function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function segmentDistance(x,z,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1]
  const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1))
  return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)
}
// Exclude water, bridge decks and cabin footprints, including a small margin.
export function canDamageSnow(x,z,margin=0){
  if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>limit-2||Math.abs(z)>limit-2)return false
  if(shore(x,z)<11+margin||lake(x,z)<19+margin)return false
  if(onPier(x,z)||fixtures.some(([cx,cz,w,d])=>Math.abs(x-cx)<w+margin+.35&&Math.abs(z-cz)<d+margin+.35))return false
  if(bridges.some(b=>Math.abs(x-b.x)<b.width*.5+margin+.4&&Math.abs(z-b.z)<b.length*.5+margin+.4))return false
  if(houses.some(h=>{
    const dx=x-h.x,dz=z-h.z
    return Math.abs(h.c*dx-h.s*dz)<5.2*h.scale+margin&&
      Math.abs(h.s*dx+h.c*dz)<4.25*h.scale+margin
  }))return false
  return terrain(x,z)<25
}

export function createTerrainDestruction(scene){
  const data=new Uint8Array(SIZE*SIZE*4)
  const field=new T.DataTexture(data,SIZE,SIZE,T.RGBAFormat)
  field.minFilter=field.magFilter=T.LinearFilter
  field.needsUpdate=true
  const maxChips=160, chips=new Array(maxChips), dummy=new T.Object3D()
  const chipGeo=new T.IcosahedronGeometry(1,0)
  const chipMat=new T.MeshStandardMaterial({roughness:.85,flatShading:true})
  const debris=new T.InstancedMesh(chipGeo,chipMat,maxChips)
  debris.instanceMatrix.setUsage(T.DynamicDrawUsage)
  debris.frustumCulled=false;debris.castShadow=true;debris.receiveShadow=true
  debris.count=0;scene.add(debris)
  const scars=[]
  const scarMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,
    side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  // Fade the fine detail before coarser terrain LODs become visible.
  scarMaterial.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 scarWorld;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n scarWorld=position;')
    s.fragmentShader='varying vec3 scarWorld;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      diffuseColor.a*=1.-smoothstep(29.,46.,distance(cameraPosition,scarWorld));
      #include <opaque_fragment>
    `)
  }
  let serial=0,write=0
  function offset(x,z){
    if(!Number.isFinite(x)||!Number.isFinite(z))return 0
    const u=(x+DAMAGE_SPAN/2)/STEP-.5,v=(z+DAMAGE_SPAN/2)/STEP-.5
    if(u<0||v<0||u>=SIZE-1||v>=SIZE-1)return 0
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
    const at=(ix,iz)=>{
      const k=(iz*SIZE+ix)*4
      return (-DEPTH*data[k]+RIM*data[k+1])/255
    }
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b
  }
  function sampleHeight(x,z){return height(x,z)+offset(x,z)}
  // Match the full-detail terrain triangles, including their displaced vertices.
  // Evaluating the continuous terrain alone can put a thin decal below a triangle.
  function surfaceSampler(){
    const cache=new Map(),origin=-DAMAGE_SPAN/2
    function vertex(i,j){
      const key=i+','+j
      if(!cache.has(key)){
        const x=origin+i*TERRAIN_STEP,z=origin+j*TERRAIN_STEP
        cache.set(key,terrain(x,z)+offset(x,z))
      }
      return cache.get(key)
    }
    return (x,z)=>{
      const u=(x-origin)/TERRAIN_STEP,v=(z-origin)/TERRAIN_STEP
      const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
      if(a+b<=1)return vertex(i,j)*(1-a-b)+vertex(i+1,j)*a+vertex(i,j+1)*b
      return vertex(i+1,j+1)*(a+b-1)+vertex(i,j+1)*(1-a)+vertex(i+1,j)*(1-b)
    }
  }
  function buildScar(scar){
    const ground=surfaceSampler(),pos=[],rgb=[],idx=[],color=new T.Color()
    const dark=scar.kind==='fire'?0x514752:scar.kind==='ice'?0x39769c:0x536783
    const edge=scar.kind==='fire'?0x9e969c:0xa8c7df
    const snow=0xe6f2ff
    const vert=(x,z,lift,c,alpha=1)=>{
      color.setHex(c);pos.push(x,ground(x,z)+lift,z);rgb.push(color.r,color.g,color.b,alpha)
      return pos.length/3-1
    }
    // Join segments at their shared endpoints so the rim stays continuous.
    const paths=[]
    for(const [a,b] of scar.rays){
      const path=paths.find(p=>Math.hypot(p.at(-1)[0]-a[0],p.at(-1)[1]-a[1])<.0001)
      if(path)path.push(b)
      else paths.push([a,b])
    }
    for(const path of paths){
      let prev=-1
      for(let s=0;s<path.length-1;s++){
        const a=path[s],b=path[s+1],before=path[Math.max(0,s-1)],after=path[Math.min(path.length-1,s+2)]
        const len=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.max(2,Math.ceil(len/.14))
        for(let i=s?1:0;i<=steps;i++){
          const t=i/steps,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
          if(!canDamageSnow(x,z,.25)){prev=-1;continue}
          let dx=(b[0]-a[0])*(1-t)+(b[0]-before[0])*.5*t
          let dz=(b[1]-a[1])*(1-t)+(b[1]-before[1])*.5*t
          if(i===0){dx=b[0]-before[0];dz=b[1]-before[1]}
          if(i===steps){dx=after[0]-a[0];dz=after[1]-a[1]}
          const norm=Math.hypot(dx,dz)||1,nx=-dz/norm,nz=dx/norm
          const along=(s+t)/(path.length-1)
          const taper=scar.kind.startsWith('slash')?Math.max(.035,Math.sin(Math.PI*along)**.55):
            Math.max(.045,1-smooth(.48,1,along))
          const width=(.022+.008*scar.r)*taper*(.88+.19*Math.sin(x*9+z*7))
          const profile=[[-2.4,.016,snow,0],[-1,.025,edge,.42],[-.38,.022,dark,.92],
            [.38,.022,dark,.92],[1,.025,edge,.42],[2.4,.016,snow,0]]
          const first=pos.length/3
          for(const [side,lift,c,alpha] of profile){
            vert(x+nx*width*side,z+nz*width*side,lift,c,alpha)
          }
          if(prev>=0)for(let k=0;k<profile.length-1;k++){
            idx.push(prev+k,first+k,prev+k+1,prev+k+1,first+k,first+k+1)
          }
          prev=first
        }
      }
    }
    // Small irregular facets expose earth in fire craters and blue ice in frost.
    if(scar.kind==='fire'||scar.kind==='ice'){
      const rand=random(scar.seed)
      for(let n=0;n<Math.round(scar.r*2);n++){
        const ang=rand()*Math.PI*2,d=rand()*scar.r*.52
        const x=scar.x+Math.cos(ang)*d,z=scar.z+Math.sin(ang)*d
        if(!canDamageSnow(x,z,.3))continue
        const radius=.06+rand()*.14,vertices=5
        const core=vert(x,z,.035,scar.kind==='fire'?0x625765:0x75bad5,.74)
        const ring=[]
        for(let k=0;k<vertices;k++){
          const a=k*Math.PI*2/vertices,r=radius*(.64+rand()*.56)
          const c=scar.kind==='fire'?(rand()<.5?0x514954:0x786873):(rand()<.5?0x82c5df:0xb2e0ee)
          ring.push(vert(x+Math.cos(a)*r,z+Math.sin(a)*r,.022,c,.32))
        }
        for(let k=0;k<vertices;k++)idx.push(core,ring[(k+1)%vertices],ring[k])
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,4))
    geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere()
    return geo
  }
  function refreshScars(x,z,r){
    for(const scar of scars){
      if(Math.hypot(scar.x-x,scar.z-z)>scar.r+r+.6)continue
      const geometry=buildScar(scar)
      if(scar.mesh){scar.mesh.geometry.dispose();scar.mesh.geometry=geometry}
      else{
        scar.mesh=new T.Mesh(geometry,scarMaterial)
        scar.mesh.renderOrder=2;scar.mesh.receiveShadow=true
        scene.add(scar.mesh)
      }
    }
  }
  function removeScar(scar){
    if(scar.mesh){scene.remove(scar.mesh);scar.mesh.geometry.dispose()}
  }
  function impact({kind='fire',x,z,yaw=0,radius,strength}={}){
    const spec=defaults[kind]
    if(!spec||!canDamageSnow(x,z))return false
    const r=clamp(Number.isFinite(radius)?radius:spec[0],.8,6)
    const power=clamp(Number.isFinite(strength)?strength:spec[1],.1,1)
    const rand=random((++serial*1973+Math.round(x*37)+Math.round(z*73))>>>0)
    const rays=[],twigs=[]
    const slash=kind.startsWith('slash'),heading=Number.isFinite(yaw)?yaw:0
    if(slash){
      const ux=Math.cos(heading),uz=-Math.sin(heading),vx=-Math.sin(heading),vz=-Math.cos(heading)
      let last=[x-ux*r,z-uz*r]
      for(let j=1;j<=8;j++){
        const t=j/8,u=(2*t-1)*r,v=(Math.sin(t*Math.PI)*.16+(rand()-.5)*.10)*r
        const next=[x+ux*u+vx*v,z+uz*u+vz*v]
        rays.push([last,next,.10*(.5+Math.sin(t*Math.PI)*.5)])
        if((j===3||j===6)&&rand()>.25){
          const side=rand()>.5?1:-1
          twigs.push([next,[next[0]+(ux*.12+vx*side*.22)*r,next[1]+(uz*.12+vz*side*.22)*r],.055])
        }
        last=next
      }
    }else{
      const count=6+Math.floor(rand()*4)
      for(let j=0;j<count;j++){
        const ang=(j+rand()*.54)*Math.PI*2/count+heading
        const dx=Math.cos(ang),dz=Math.sin(ang),end=r*(.65+rand()*.35)
        let last=[x+dx*r*.13,z+dz*r*.13]
        for(let s=1;s<=5;s++){
          const d=end*s/5,bend=(rand()-.5)*r*.16
          const next=[x+dx*d-dz*bend,z+dz*d+dx*bend]
          rays.push([last,next,(.075+.032*r)*(1-s*.12)])
          if(s===2&&rand()>.37){
            const side=rand()>.5?1:-1
            twigs.push([next,[next[0]+(dx-dz*side)*r*.20,next[1]+(dz+dx*side)*r*.20],.065])
          }
          last=next
        }
      }
    }
    rays.push(...twigs)
    const loX=Math.max(0,Math.floor((x-r+DAMAGE_SPAN/2)/STEP))
    const hiX=Math.min(SIZE-1,Math.ceil((x+r+DAMAGE_SPAN/2)/STEP))
    const loZ=Math.max(0,Math.floor((z-r+DAMAGE_SPAN/2)/STEP))
    const hiZ=Math.min(SIZE-1,Math.ceil((z+r+DAMAGE_SPAN/2)/STEP))
    for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++){
      const wx=(i+.5)*STEP-DAMAGE_SPAN/2,wz=(j+.5)*STEP-DAMAGE_SPAN/2
      const dx=wx-x,dz=wz-z
      const d=slash?Math.hypot((dx*Math.cos(heading)-dz*Math.sin(heading))/r,
        (dx*Math.sin(heading)+dz*Math.cos(heading))/(r*.42)):Math.hypot(dx,dz)/r
      if(d>1||!canDamageSnow(wx,wz))continue
      const bowl=(1-smooth(.12,.79,d))*power*.72
      const rim=(1-smooth(.035,.21,Math.abs(d-.79)))*power*.72
      let crack=0
      for(const [a,b,w] of rays){
        const dist=segmentDistance(wx,wz,a,b)
        crack=Math.max(crack,(1-smooth(w*.25,w+STEP*.48,dist))*power)
      }
      const soot=kind==='fire'?(1-smooth(.18,.92,d))*power:0
      const k=(j*SIZE+i)*4
      // Saturating accumulation keeps repeated strikes bounded and matches GPU sampling.
      data[k]=Math.round(data[k]+(255-data[k])*bowl)
      data[k+1]=Math.round(data[k+1]+(255-data[k+1])*rim)
      data[k+2]=Math.max(data[k+2],Math.round(crack*255))
      data[k+3]=Math.max(data[k+3],Math.round(soot*255))
    }
    field.needsUpdate=true
    // Repeated hits deepen the field but share the visible fracture mesh.
    const existing=scars.find(s=>s.kind===kind&&Math.hypot(s.x-x,s.z-z)<Math.min(s.r,r)*.25)
    if(!existing){
      scars.push({x,z,r,kind,rays,seed:serial*1973})
      if(scars.length>MAX_SCARS)removeScar(scars.shift())
    }
    refreshScars(x,z,r)
    for(let j=0;j<Math.round(8+power*r*6);j++){
      const a=rand()*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a)
      const d=rand()*r*.38,px=x+dx*d,pz=z+dz*d
      chips[write++%maxChips]={x:px,y:sampleHeight(px,pz)+.08,z:pz,
        vx:dx*(1+rand()*r*.92),vz:dz*(1+rand()*r*.92),vy:1.4+rand()*power*5,
        age:0,life:.45+rand()*.55,size:.045+rand()*.115*power,
        rx:rand()*7,ry:rand()*7,spin:(rand()-.5)*12,
        color:kind==='fire'&&rand()<.23?0x8592aa:rand()<.22?0xb3d3ed:0xe4efff}
    }
    return true
  }
  function update(dt){
    let n=0
    const h=clamp(dt,0,.08)
    for(let i=0;i<maxChips;i++){
      const c=chips[i]
      if(!c)continue
      c.age+=h
      if(c.age>=c.life){chips[i]=null;continue}
      c.vy-=9.8*h;c.x+=c.vx*h;c.z+=c.vz*h;c.y+=c.vy*h
      const floor=sampleHeight(c.x,c.z)
      if(c.y<floor+c.size*.35){
        c.y=floor+c.size*.35;c.vy=0;c.vx*=Math.exp(-h*16);c.vz*=Math.exp(-h*16)
      }
      dummy.position.set(c.x,c.y,c.z)
      dummy.rotation.set(c.rx+c.age*c.spin,c.ry+c.age*3,c.age*2)
      const size=c.size*(1-smooth(c.life*.7,c.life,c.age))
      dummy.scale.set(size,size*.63,size*.82);dummy.updateMatrix()
      debris.setMatrixAt(n,dummy.matrix);debris.setColorAt(n,new T.Color(c.color));n++
    }
    debris.count=n
    if(n){debris.instanceMatrix.needsUpdate=true;debris.instanceColor.needsUpdate=true}
  }
  function attach(material){
    const original=material.onBeforeCompile
    material.onBeforeCompile=function(s,renderer){
      original.call(this,s,renderer)
      s.uniforms.damageField={value:field}
      const decl='uniform sampler2D damageField; varying vec2 damageUV;\n'
      s.vertexShader=decl+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        damageUV=position.xz/${DAMAGE_SPAN}.+.5;
        vec4 damage=texture2D(damageField,damageUV);
        transformed.y+=-${DEPTH}*damage.r+${RIM}*damage.g;
      `)
      s.fragmentShader=decl+s.fragmentShader
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          vec4 scar=texture2D(damageField,damageUV);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.72,.84),scar.r*.73);
          diffuseColor.rgb*=1.-scar.b*.59;
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.49,.48,.53),scar.a*.75);
          // The scorched center exposes the textured ground below the snow.
          float grit=texture2D(grain,land.xz*.081).r;
          vec3 earth=texture2D(rockMap,land.xz*.29).rgb*vec3(.53,.48,.45);
          float scarExposed=smoothstep(.47,.90,scar.a+(grit-.5)*.24);
          diffuseColor.rgb=mix(diffuseColor.rgb,earth,scarExposed*.72);
          diffuseColor.rgb+=scar.g*.075;
        `)
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec2 stepUV=vec2(${1/SIZE},0.);
          vec4 nx=texture2D(damageField,damageUV+stepUV.xy)-texture2D(damageField,damageUV-stepUV.xy);
          vec4 nz=texture2D(damageField,damageUV+stepUV.yx)-texture2D(damageField,damageUV-stepUV.yx);
          float gx=(-${DEPTH}*nx.r+${RIM}*nx.g)/${2*STEP};
          float gz=(-${DEPTH}*nz.r+${RIM}*nz.g)/${2*STEP};
          normal=normalize(normal+mat3(viewMatrix)*vec3(-gx,0.,-gz));
        `)
    }
    material.needsUpdate=true
  }
  function reset(){
    data.fill(0);field.needsUpdate=true;chips.fill(null);debris.count=0;write=serial=0
    for(const scar of scars)removeScar(scar)
    scars.length=0
  }
  function dispose(){
    for(const scar of scars)removeScar(scar)
    scars.length=0
    scene.remove(debris);chipGeo.dispose();chipMat.dispose();field.dispose();scarMaterial.dispose()
  }
  return {impact,update,offset,sampleHeight,attach,reset,dispose}
}
