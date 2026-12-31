import {createContacts64,contactUniforms64,contactLight64,sparkle64} from './snow64.js'

// Rolling 20 m window. Texels remain anchored to world coordinates while walking
// so tiny imprints do not slide as the camera moves or the texture wraps.
const size=160, perMetre=8, half=size/2, span=size/perMetre
const encode=v=>Math.round(255*Math.min(1,Math.max(0,v)))
const wrap=i=>(i%size+size)%size

export function createSnowRenderer(T,world,touch=false){
 const pixels=new Uint8Array(size*size*4)
 const texture=new T.DataTexture(pixels,size,size,T.RGBAFormat)
 texture.minFilter=texture.magFilter=T.LinearFilter
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 const uniforms={
  snowField:{value:texture},
  snowCentre:{value:new T.Vector2()},
  regionalDepth:{value:.025}
 }
 const contacts=createContacts64(T,uniforms)
 let lastX,lastZ,lastTime=-Infinity,lastHour=0,row=0,revision=-1
 function sampleRect(x0,z0,x1,z1){
  for(let j=z0;j<z1;j++){
   const z=j/perMetre,base=wrap(j)*size
   for(let i=x0;i<x1;i++){
    const x=i/perMetre,k=(base+wrap(i))*4,s=world.smoothSample(x,z)
    pixels[k]=encode(s.depth/.65)
    pixels[k+1]=encode(s.ice/.15)
    pixels[k+2]=encode(s.water/.035)
    pixels[k+3]=encode(s.track??world.trackAt(x,z))
   }
  }
 }
 function update(x,z){
  const cx=Math.round(x*perMetre),cz=Math.round(z*perMetre)
  const elapsed=world.time-lastTime
  const skipped=revision!==world.revision||Math.abs(world.elapsedHours-lastHour)>.15
  revision=world.revision
  if(!skipped&&cx===lastX&&cz===lastZ&&elapsed>=0&&elapsed<.06)return
  const x0=cx-half,x1=cx+half,z0=cz-half,z1=cz+half
  const dx=cx-lastX,dz=cz-lastZ
  if(skipped||lastX===undefined||Math.abs(dx)>=size||Math.abs(dz)>=size||elapsed<0){
   sampleRect(x0,z0,x1,z1)
  }else{
   // Only refill newly exposed strips, the active area around the feet
   // and a slice of the rest of the window for settling and melt.
   if(dx>0)sampleRect(x1-dx,z0,x1,z1)
   if(dx<0)sampleRect(x0,z0,x0-dx,z1)
   if(dz>0)sampleRect(x0,z1-dz,x1,z1)
   if(dz<0)sampleRect(x0,z0,x1,z0-dz)
   sampleRect(cx-12,cz-12,cx+13,cz+13)
   // Advance in fixed world rows so travel never cancels the refresh.
   const start=z0+wrap(row-z0)
   sampleRect(x0,start,x1,Math.min(start+10,z1))
   if(start+10>z1)sampleRect(x0,z0,x1,z0+start+10-z1)
   row=wrap(row+10)
  }
  // Keep far terrain coherent with the surrounding snow, not a single
  // compressed footprint or hot patch immediately beneath the player.
  let ambient=0
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6
   ambient+=world.sample(cx/perMetre+12*Math.cos(a),cz/perMetre+12*Math.sin(a)).depth
  }
  const blend=skipped||lastX===undefined||Math.abs(dx)+Math.abs(dz)>size||elapsed<0?1:Math.min(1,elapsed*2)
  uniforms.regionalDepth.value+=(ambient/12-uniforms.regionalDepth.value)*blend
  uniforms.snowCentre.value.set(cx/perMetre,cz/perMetre)
  texture.needsUpdate=true
  lastX=cx;lastZ=cz;lastTime=world.time;lastHour=world.elapsedHours
 }
 const common=`
 uniform sampler2D snowField;
 uniform vec2 snowCentre;
 uniform float regionalDepth;
 varying vec3 snowLocation;
 vec4 snowAtWorld(vec2 p){
  vec2 delta=abs(p-snowCentre);
  float influence=1.-smoothstep(7.4,9.7,max(delta.x,delta.y));
  vec4 localSnow=texture2D(snowField,(p+${.5/perMetre})/${span.toFixed(1)});
  return mix(vec4(regionalDepth,0.,0.,0.),localSnow*vec4(.65,.15,.035,1.),influence);
 }
 `
 function surface(material,kind){
  // Form meshes normally share their paint with bridges, walls and props.
  // Clone just the road material before adding the snow shader.
  const mat=kind==='road'?material.clone():material
  const original=material.onBeforeCompile,cache=material.customProgramCacheKey()
  mat.customProgramCacheKey=()=>cache+'-snow-field-'+kind+'-'+touch
  mat.onBeforeCompile=function(shader,renderer){
   original.call(this,shader,renderer)
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader=common+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    snowLocation=(modelMatrix*vec4(position,1.)).xyz;
    vec4 snowLayer=snowAtWorld(snowLocation.xz);
    float groundMask=smoothstep(-.22,-.07,snowLocation.y);
    float rise=clamp(snowLayer.r-.025,0.,.13);
    transformed.y+=groundMask*max(0.,rise-min(.035,rise)*snowLayer.a);
   `)
   // snowMat supplies the existing wind drift and grain noise on terrain.
   const terrain=kind==='ground'&&shader.fragmentShader.includes('float driftNoise')
   shader.fragmentShader=common+contactUniforms64+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    vec4 field=snowAtWorld(snowLocation.xz);
    float bankMask=smoothstep(-.22,-.07,snowLocation.y);
    float imprint=field.a*bankMask*smoothstep(.0005,.009,field.r);
    float clumps=sin(snowLocation.x*2.7+sin(snowLocation.z*3.1))*cos(snowLocation.z*1.9);
    float coverField=smoothstep(.009,.106,field.r*(1.+clumps*.21))*bankMask;
    float exposed=bankMask*(1.-smoothstep(.006,.048,field.r));
    float glaze=smoothstep(.001,.024,field.g)*exposed;
    float wetFilm=smoothstep(.0003,.009,field.b)*exposed;
    vec3 powder=vec3(.805,.879,.985)*(.98+.02*clumps);
    ${kind==='ground'?`float bare=(1.-smoothstep(.001,.018,field.r))*bankMask;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.235,.196,.156)*(.9+.13*clumps),bare*.86);`:''}
    diffuseColor.rgb=mix(diffuseColor.rgb,powder,coverField*${kind==='ground'?'.34':'.96'}*(1.-.53*imprint));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.66,.78),wetFilm);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.53,.72),glaze*.67);
    float loose64=${kind==='ground'?'bankMask*smoothstep(.003,.021,field.r)':'coverField'}*(1.-imprint)*(1.-max(glaze,wetFilm));
    float powderRim=4.*imprint*(1.-imprint);
    diffuseColor.rgb*=1.-vec3(.39,.31,.21)*imprint+.042*powderRim;
    #ifdef STANDARD
     roughnessFactor=mix(roughnessFactor,.92,coverField);
     roughnessFactor=mix(roughnessFactor,.19,max(glaze,wetFilm)*.95);
    #endif
    // Fine tread is smaller than a terrain triangle. Reconstruct the
    // local height gradient in view space for light-reactive groove walls.
    float groove=-.052*imprint+.008*powderRim;
    ${terrain?`groove+=loose64*(.068*(driftNoise-.5)+.006*grain+.009*clumps);`:''}
    vec3 dX=dFdx(-vViewPosition),dY=dFdy(-vViewPosition);
    vec3 axisX=cross(dY,normal),axisY=cross(normal,dX);
    float jac=dot(dX,axisX);
    vec3 grad=(axisX*dFdx(groove)+axisY*dFdy(groove))*sign(jac)/max(1e-8,abs(jac));
    normal=normalize(normal-grad*min(1.,.72/max(.001,length(grad))));
   `).replace('#include <opaque_fragment>',`
    ${sparkle64(touch)}
    ${contactLight64}
    #include <opaque_fragment>
   `)
  }
  mat.needsUpdate=true
  return mat
 }
 return {surface,update,contacts}
}
