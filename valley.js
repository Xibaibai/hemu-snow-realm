import * as T from 'three'
import {terrain,trees,houses,fences,lanterns,bridges,river,road,clamp,smooth,fixtures,trailDistance,shore,lake,height,randomSeed} from './land.js'

const {abs,min,max,hypot,ceil,PI}=Math
const span=432
const clocks=new WeakMap()
function clock(scene){
  if(!clocks.has(scene))clocks.set(scene,{value:0})
  return clocks.get(scene)
}

function maskTexture(data,w,h){
  const tex=new T.DataTexture(data,w,h,T.RedFormat)
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

// Bake shelter under the eaves, branches, trunks and posts once in world space.
// One single-channel lookup also works with dynamic shadows disabled.
function contactMap(){
  const n=2048,scale=n/span,data=new Uint8Array(n*n)
  function stamp(x,z,r,strength,w=0,d=0,c=1,s=0){
    const u=(x+span/2)*scale-.5,v=(z+span/2)*scale-.5
    const extent=(r+w+d)*scale
    const x0=max(0,ceil(u-extent)),x1=min(n-1,u+extent)
    const z0=max(0,ceil(v-extent)),z1=min(n-1,v+extent)
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const dx=(i-u)/scale,dz=(j-v)/scale
      const a=max(0,abs(c*dx-s*dz)-w),b=max(0,abs(s*dx+c*dz)-d)
      const falloff=1-(a*a+b*b)/(r*r)
      if(falloff>0){
        const k=j*n+i
        data[k]+=(255-data[k])*falloff*falloff*strength
      }
    }
  }
  for(const {x,z,h,type} of trees){
    stamp(x,z,h*.31,type?.21:.39)
    stamp(x,z,h*.11,.87)
  }
  for(const {x,z,scale,c,s} of houses)stamp(x,z,1.87,.84,4.1*scale,3.32*scale,c,s)
  for(const [x,z,w,d] of fixtures)stamp(x,z,1.16,.78,w,d)
  for(const [x,z] of lanterns)stamp(x,z,.79,.88)
  for(const [a,b,c,d] of fences){
    const steps=ceil(hypot(c-a,d-b)/2.75)
    for(let i=0;i<=steps;i++)stamp(a+(c-a)*i/steps,b+(d-b)*i/steps,.65,.77)
  }
  for(const {x,z,width,length} of bridges)stamp(x,z,1,.78,width*.45,length*.47)
  return maskTexture(data,n,n)
}

export function snowfields(scene,noise,surfaces,destruction=null){
  const snow=new T.MeshStandardMaterial({vertexColors:true,roughness:.81,
    normalMap:surfaces.snow,normalScale:new T.Vector2(.52,.52)})
  const contact=contactMap()
  snow.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{
      grain:{value:noise},rockMap:{value:surfaces.rock},rockNormals:{value:surfaces.rockNormal},
      contact:{value:contact},winterTime:clock(scene)
    })
    const varying='varying vec3 land; varying vec3 ground;\n'
    s.vertexShader=varying+'attribute vec2 roadOffset;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      land=position;
      ground=vec3(1.-normal.y,roadOffset);
    `)
    s.fragmentShader=varying+`
      uniform sampler2D grain, rockMap, rockNormals, contact;
      uniform float winterTime;
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=land.xz;
      float shelter=texture2D(contact,p/${span}.+.5).r;
      // Coarse snow pillows, smaller wind-sculpted ridges, then fine crystals.
      vec2 wind=mat2(.94,-.34,.34,.94)*p;
      float drift=texture2D(grain,wind*vec2(.00068,.0017)).r-.5;
      vec2 ridgeUV=wind*vec2(.0021,.012)+drift*.018;
      float ridge=texture2D(grain,ridgeUV).r-.5;
      float powder=texture2D(grain,p*.034).r-.5;
      float fleck=texture2D(grain,p*.102).r;
      float sunward=smoothstep(-.55,.51,drift+ridge*.53);
      diffuseColor.rgb*=mix(vec3(.81,.88,1.03),vec3(1.06,1.015,.97),sunward);
      diffuseColor.rgb*=1.+ridge*.082+powder*.093+(fleck-.5)*.07;

      // Broken sled grooves with snow pushed up on their outside edges.
      float lateral=ground.y+.30*drift+.065*ridge;
      float lane=abs(lateral);
      float side=ground.z*1.17+.26*drift+.05*ridge;
      float wear=(1.-smoothstep(111.,130.,abs(p.y)))*(1.-smoothstep(1.65,2.82,lane+ridge*.44+powder*.28));
      float trail=(1.-smoothstep(1.46,2.65,side+ridge*.5+powder*.26))*(1.-wear*.65);
      lane=min(lane,side);
      wear=max(wear,trail);
      float groove=lane-.97+.078*ridge+.047*powder;
      float trough=1.-smoothstep(.05,.33,abs(groove));
      float runner=1.-smoothstep(.015,.085,abs(groove-.045));
      float shoulder=1.-smoothstep(.015,.15,abs(groove-.35));
      float rut=wear*(.82+.34*ridge+.51*powder);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.93,.882,.827),wear);
      diffuseColor.rgb*=1.-trail*vec3(.055,.087,.102)*(.8+drift);
      diffuseColor.rgb*=1.-rut*(trough+.41*runner)*vec3(.39,.338,.293);
      diffuseColor.rgb+=rut*shoulder*.137;
      diffuseColor.rgb*=1.-shelter*vec3(.79,.72,.57);
      float exposed=smoothstep(.12,.38,ground.x+drift*.21+ridge*.12+powder*.063)*smoothstep(9.,22.,land.y);
      vec2 cragUV=p*.086+land.y*vec2(.017,.055);
      diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(rockMap,cragUV).rgb,exposed*.93);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 rockN=texture2D(rockNormals,cragUV).xy*2.-1.;
      float bank=-groove*(1.-smoothstep(.16,.35,abs(groove)))*sign(lateral)*rut;
      normal=normalize(normal+mat3(viewMatrix)*vec3(bank+.61*exposed*rockN.x,0.,.61*exposed*rockN.y));
    `).replace('#include <opaque_fragment>',`
      // Intermittent glints stay pinned to the ground and disappear in shade.
      float seed=smoothstep(.88,.98,fleck);
      float pulse=.5+.5*sin(4.1*winterTime+drift*59.+powder*37.);
      float glint=seed*pulse*pulse*(1.-wear*.67)*(1.-shelter)*(1.-exposed);
      float spindrift=texture2D(grain,ridgeUV-vec2(.0025,.00072)*winterTime).r;
      outgoingLight+=reflectedLight.directDiffuse*(glint*2.9+smoothstep(.64,1.,spindrift)*.062);
      #include <opaque_fragment>
    `)
  }

  destruction?.attach(snow)
  // A shared height grid with a one-sample border keeps normals identical
  // across independently culled tiles, including the river banks.
  const tiles=8,steps=72,width=span/tiles,step=width/steps,stride=steps*tiles+3
  // Every boundary vertex is retained, including where different levels touch.
  // Coarser tiles share their index buffers and the full-resolution normal field.
  const patches=[]
  function patchIndex(skip){
    const indices=[],idx=(x,z)=>x+(steps+1)*z
    for(let z=0;z<steps;z+=skip)for(let x=0;x<steps;x+=skip){
      const a=idx(x,z),b=idx(x,z+skip),c=idx(x+skip,z+skip),d=idx(x+skip,z)
      if(x&&z&&x+skip<steps&&z+skip<steps){
        indices.push(a,b,d,b,c,d);continue
      }
      const center=idx(x+skip/2,z+skip/2)
      const edge=(from,to,fine)=>{
        const n=fine?skip:1
        for(let i=0;i<n;i++)indices.push(center,from+i*(to-from)/n,from+(i+1)*(to-from)/n)
      }
      edge(a,b,x===0);edge(b,c,z+skip===steps);edge(c,d,x+skip===steps);edge(d,a,z===0)
    }
    return new T.Uint16BufferAttribute(indices,1)
  }
  const medium=patchIndex(2),far=patchIndex(4)
  const heights=new Float32Array(stride*stride)
  for(let j=0;j<stride;j++)for(let i=0;i<stride;i++){
    heights[j*stride+i]=terrain((i-1)*step-span/2,(j-1)*step-span/2)
  }
  const tint=new T.Color(),stone=new T.Color(0x9cb5d2),shore=new T.Color(0x86c5d4)
  for(let j=0;j<tiles;j++)for(let i=0;i<tiles;i++){
    const g=new T.PlaneGeometry(width,width,steps,steps).rotateX(-PI/2)
      .translate((i+.5)*width-span/2,0,(j+.5)*width-span/2)
    const {position,normal}=g.attributes
    const rgb=new Float32Array(position.count*3),offset=new Float32Array(position.count*2)
    for(let k=0;k<position.count;k++){
      const index=(j*steps+1+Math.floor(k/(steps+1)))*stride+i*steps+1+k%(steps+1)
      const x=position.getX(k),z=position.getZ(k),y=heights[index]
      const a=heights[index-1],b=heights[index+1],c=heights[index-stride],d=heights[index+stride]
      position.setY(k,y)
      normal.setXYZ(k,a-b,2*step,c-d)
      offset[2*k]=x-road(z)
      offset[2*k+1]=trailDistance(x,z)
      tint.setHex(0xf4f8ff)
      if(y>12)tint.lerp(stone,smooth(12,51,y)*.81)
      if(y<.7)tint.lerp(shore,smooth(.7,-.35,y))
      tint.multiplyScalar(1-clamp((a+b+c+d-4*y)*.35,0,.23)).toArray(rgb,k*3)
    }
    g.normalizeNormals()
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    g.setAttribute('roadOffset',new T.BufferAttribute(offset,2))
    const mesh=new T.Mesh(g,snow)
    mesh.receiveShadow=true
    scene.add(mesh)
    patches.push({g,full:g.index,x:(i+.5)*width-span/2,z:(j+.5)*width-span/2})
  }
  return (p,quality)=>{
    for(const tile of patches){
      const d=hypot(tile.x-p.x,tile.z-p.z)*(quality==='low'?1.36:quality==='ultra'?.8:1)
      tile.g.index=d<70?tile.full:d<125?medium:far
    }
  }
}

// A two-row height profile of both river banks. Project reflected rays into
// this profile instead of drawing the entire village a second time.
function bankProfile(){
  const n=2048,data=new Uint8Array(n*2)
  function mark(x,z,h,r,flat){
    const offset=z-river(x)
    if(abs(offset)>35)return
    const row=offset<0?0:n
    const center=(x/span+.5)*n-.5,radius=r*n/span
    for(let i=max(0,ceil(center-radius));i<=min(n-1,center+radius);i++){
      const f=abs(center-i)/radius
      const peak=h*(1-.68*max(f-flat,0))/(1+abs(abs(offset)-15)*.043)
      data[row+i]=max(data[row+i],min(255,peak*17))
    }
  }
  for(const t of trees)mark(t.x,t.z,t.h,t.h*.18,0)
  for(const h of houses)mark(h.x,h.z,7.8*h.scale,4.9*h.scale,.52)
  return maskTexture(data,n,2)
}

export function water(scene,noise,surfaces){
  const time=clock(scene),profile=bankProfile()
  const waves=Array.from({length:6},()=>new T.Vector4(0,0,9,0))
  const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshPhongMaterial({
    color:0xadeeff,specular:0xffffff,emissive:0x2d829c,shininess:87,transparent:true,opacity:.76,depthWrite:false
  }),120)
  spray.name='River · droplets'
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage)
  spray.frustumCulled=false; spray.count=0;scene.add(spray)
  const drops=Array.from({length:spray.instanceMatrix.count},()=>({life:0}))
  const dummy=new T.Object3D(),rand=randomSeed(312)
  let cursor=0,write=0,footTime=0
  function impact({x,z,strength=1}){
    const ice=lake(x,z)<16.6
    if(!ice&&(shore(x,z)>6.7||height(x,z)>.13))return
    const force=clamp(strength,.15,1.5)
    waves[cursor++%waves.length].set(x,z,0,force)
    if(ice)return
    for(let j=0;j<Math.ceil(force*34);j++){
      const a=rand()*2*PI,v=(.85+rand()*3.43)*Math.sqrt(force)
      const drop=drops[write++%drops.length]
      Object.assign(drop,{x,z,y:.065,vx:Math.cos(a)*v+.46,vz:Math.sin(a)*v,vy:v*(1.18+rand()*.98),
        life:2,size:(.018+rand()*.061)*Math.sqrt(force)})
    }
  }
  function reset(){
    for(const w of waves)w.set(0,0,9,0)
    for(const d of drops)d.life=0
    spray.count=footTime=0
  }
  function advance(dt,p,quality){
    for(const w of waves)if(w.z<3.7)w.z+=dt
    footTime-=dt
    if(footTime<=0&&!p.airborne&&p.speed>1&&p.y<.12&&shore(p.x,p.z)<6.5){
      impact({x:p.x,z:p.z,strength:p.action==='dash'?.34:.15})
      footTime=.21
    }
    let count=0
    for(const d of drops)if(d.life>0){
      d.life-=dt
      d.x+=d.vx*dt;d.z+=d.vz*dt
      d.y+=d.vy*dt-4.905*dt*dt;d.vy-=9.81*dt
      if(d.y<0||d.life<=0){d.life=0;continue}
      if(quality==='low'&&count>=42)continue
      dummy.position.set(d.x,d.y,d.z)
      dummy.scale.set(d.size,d.size*(1+abs(d.vy)*.18),d.size)
      dummy.rotation.z=-Math.atan2(d.vx,d.vy)
      dummy.updateMatrix()
      spray.setMatrixAt(count++,dummy.matrix)
    }
    spray.count=count;spray.visible=!!count
    if(count)spray.instanceMatrix.needsUpdate=true
  }
  function waterMaterial(lake){
    const mat=new T.MeshStandardMaterial({roughness:lake?.34:.23,metalness:.04,
      normalMap:lake?surfaces.ice:surfaces.water,normalScale:new T.Vector2(.24,.24)})
    mat.customProgramCacheKey=()=>lake?'lakeIce':'riverWater'
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{winterTime:time,grain:{value:noise},bankHeights:{value:profile},wakes:{value:waves}})
      s.vertexShader='varying vec3 land;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        land=(modelMatrix*vec4(position,1.)).xyz;
      `)
      s.fragmentShader=`
        varying vec3 land;
        uniform sampler2D grain, bankHeights;
        uniform vec4 wakes[6];
        uniform float winterTime;
        const bool lake=${lake};
      `+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=land.xz;
        float center=5.+6.*sin(.047*p.x)+2.*sin(.078*p.x);
        float sideways=p.y-center;
        float radius=length((p-vec2(108.,-86.))*vec2(.84,1.));
        float depth=lake?17.-radius:7.05+.29*sin(p.x*.42)+.17*cos(p.x*.31)-abs(sideways);
        float swirl=texture2D(grain,p*.0017).r-.5;
        float shards=texture2D(grain,p*.013).r-.5;
        float edge=depth+swirl*1.52+shards*.48;
        float rim=1.-smoothstep(.15,1.48,edge);
        float shallows=1.-smoothstep(.4,lake?7.8:5.7,depth+swirl*1.3);
        float current=winterTime*.74;
        vec2 flow=vec2((p.x-current)*.005,(sideways+.42*swirl)*.034);
        float curl=texture2D(grain,flow).r-.5;
        float ripples=texture2D(grain,flow*vec2(1.61,.68)+vec2(.0014*current,.021*curl)).r-.5;
        float wave=curl*.64+ripples*.36;
        float frost=1.-smoothstep(.015,.091,abs(edge-.29));
        vec3 shallow=vec3(.19,.67,.72);
        vec3 deep=lake?vec3(.095,.365,.57):vec3(.018,.186,.272);
        vec3 base=mix(deep,shallow,shallows);
        vec2 waveSlope=vec2(0.);
        float foam=0.;
        for(int j=0;j<6;j++){
          vec4 wake=wakes[j];
          float age=wake.z;
          if(age>(lake?3.55:2.1))continue;
          vec2 delta=p-wake.xy;
          if(!lake)delta.x-=age*.64;
          float r=length(delta);
          if(r>9.)continue;
          if(lake){
            float spoke=atan(delta.y,delta.x)*5.+swirl*1.2+shards*.23;
            float ink=1.-smoothstep(.013,.066+fwidth(spoke),abs(sin(spoke)));
            float front=min(4.8*wake.w,age*11.);
            foam+=ink*(1.-smoothstep(front-.6,front,r))*(1.-smoothstep(.33,3.55,age));
          }else{
            float t=r-age*(2.8+wake.w);
            float amp=wake.w*exp(-1.3*age-1.8*t*t);
            foam+=amp*(.56+.44*cos(12.*t));
            waveSlope+=delta/max(.1,r)*sin(12.*t)*amp;
          }
        }
        if(lake){
          // Fine frost seams below the cloudy ice, fixed to the lake bed.
          float seam=texture2D(grain,p*vec2(.0013,.00092)+shards*.0005).r;
          float crack=1.-smoothstep(.001,.012+fwidth(seam),abs(seam-.53));
          base+=vec3(.28,.36,.4)*(.38+swirl*.38+shards*.28+crack*(.5+swirl));
        }else{
          base*=1.+wave*.32+swirl*.16;
          base+=smoothstep(.28,.46,wave)*vec3(.26,.48,.54);
        }
        diffuseColor.rgb=mix(base,vec3(.70,.88,1.)+shards*.17,rim*.91)+frost*.18+foam*vec3(.45,.57,.67);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor+=rim*.28;
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        if(!lake)normal=normalize(normal+mat3(viewMatrix)*vec3(.115*ripples+.42*waveSlope.x,0.,.16*curl+.42*waveSlope.y)*(1.-rim));
      `).replace('#include <opaque_fragment>',`
        vec3 worldN=inverseTransformDirection(normal,viewMatrix);
        vec3 eye=normalize(cameraPosition-land);
        vec3 ray=reflect(-eye,worldN);
        float grazing=1.-clamp(dot(worldN,eye),0.,1.);
        float sun=max(0.,dot(ray,vec3(-.42,.23,-.878)));
        vec3 sky=mix(vec3(.66,.82,.97),vec3(.12,.39,.81),smoothstep(.025,.93,ray.y));
        sky+=vec3(1.,.56,.21)*pow(sun,21.);
        if(!lake){
          // Reflect only the broad ripples in the horizon profile. The fine
          // normal map would otherwise alias at grazing angles downstream.
          vec3 bankRay=reflect(-eye,normalize(vec3(.042*ripples,1.,.059*curl)));
          float side=step(0.,bankRay.z);
          float travel=abs((side*30.-15.)-sideways)/max(.12,abs(bankRay.z));
          vec2 uv=vec2((p.x+bankRay.x*travel)/${span}.+.5,.25+.5*side);
          float top=texture2D(bankHeights,uv).r*15.;
          float silhouette=1.-smoothstep(top-1.,top+1.,travel*max(bankRay.y,.025));
          silhouette*=1.-smoothstep(28.,60.,travel);
          sky=mix(sky,vec3(.048,.14,.185)+shards*.042,silhouette*.77);
        }
        float fresnel=.07+.67*pow(grazing,3.);
        outgoingLight=mix(outgoingLight,sky,fresnel*(1.-rim*.87)*(lake?.63:1.));
        outgoingLight+=vec3(1.,.76,.43)*pow(sun,490.)*(1.-rim)*.74;
        #include <opaque_fragment>
      `)
    }
    return mat
  }
  const riverMesh=new T.Mesh(new T.PlaneGeometry(430,42).rotateX(-PI/2).translate(0,0,5),waterMaterial(false))
  const ice=new T.Mesh(new T.CircleGeometry(16.96,96).rotateX(-PI/2),waterMaterial(true))
  ice.position.set(108,8.027,-86)
  ice.scale.x=1/.84
  riverMesh.receiveShadow=ice.receiveShadow=true
  scene.add(riverMesh,ice)
  return {time,impact,advance,reset}
}
