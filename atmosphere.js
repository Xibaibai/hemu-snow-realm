import * as T from 'three'

export const atmosphere={time:{value:0},sun:{value:new T.Vector3()},day:{value:1},snow:{value:0}}

// World-space grain adds detail to the shared procedural building and rock meshes.
export function detailMaterial(mat){
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 detailPos;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec4 dp=vec4(position,1.);
   #ifdef USE_INSTANCING
    dp=instanceMatrix*dp;
   #endif
   detailPos=(modelMatrix*dp).xyz;`)
  s.fragmentShader=`varying vec3 detailPos;
   float detailHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float detailNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(detailHash(i),detailHash(i+vec2(1,0)),f.x),mix(detailHash(i+vec2(0,1)),detailHash(i+1.),f.x),f.y);}
   `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 uvD=vec2(detailPos.x+detailPos.y*.73,detailPos.z+detailPos.y*.91);
   float px=max(fwidth(uvD.x),fwidth(uvD.y));
   float coarse=detailNoise(uvD*1.8),fine=(detailNoise(uvD*19.)-.5)*(1.-smoothstep(.025,.14,px));
   float warm=smoothstep(1.05,1.6,(diffuseColor.r+.01)/(diffuseColor.b+.01));
   float rings=sin(uvD.x*3.+uvD.y*27.+coarse*5.)*(1.-smoothstep(.03,.17,px));
   diffuseColor.rgb*=.91+coarse*.17+fine*.17+warm*rings*.044;
   `)
 }
 mat.customProgramCacheKey=()=> 'world-grain-43';mat.needsUpdate=true
}

// Extend the snow shader while retaining its original lighting and texture logic.
export function wetShoreMaterial(mat,water){
 const original=mat.onBeforeCompile,pr=water.profile
 mat.onBeforeCompile=s=>{
  original(s)
  s.uniforms.riverProfile={value:pr.tex};s.uniforms.riverBounds={value:new T.Vector4(pr.lo,pr.hi,pr.xmin,pr.span)}
  s.uniforms.caustics={value:water.caustic};s.uniforms.waterDay=atmosphere.day
  s.fragmentShader=`uniform sampler2D riverProfile,caustics;uniform vec4 riverBounds;uniform float waterDay;
  float shoreCenter(float z){vec2 v=texture2D(riverProfile,vec2(clamp((z-riverBounds.x)/(riverBounds.y-riverBounds.x),0.,1.),.5)).rg;return riverBounds.z+dot(v,vec2(65280.,255.))/65535.*riverBounds.w;}
  `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>`)
  // Insert after the existing snow color calculation.
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   float shoreD=abs(wp.x-shoreCenter(wp.z));
   float riverRange=smoothstep(riverBounds.x-4.,riverBounds.x+2.,wp.z)*(1.-smoothstep(riverBounds.y-2.,riverBounds.y+4.,wp.z));
   float damp=(1.-smoothstep(.06,.57,wp.y+.295))*(1.-smoothstep(8.8,10.4,shoreD))*riverRange;
   float submerged=(1.-smoothstep(-.36,-.27,wp.y))*(1.-smoothstep(7.8,8.5,shoreD))*riverRange;
   float grit=sin(wp.x*23.+sin(wp.z*14.))*sin(wp.z*21.+wp.x*5.);
   vec3 gravel=mix(vec3(.075,.105,.105),vec3(.23,.24,.19),.5+.23*grit+.17*sin(wp.x*3.1+wp.z*2.));
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.60,.69,.72),damp*.78);
   float focusLight=texture2D(caustics,wp.xz/8.).r*3.;
   diffuseColor.rgb=mix(diffuseColor.rgb,gravel*(.72+pow(min(2.5,focusLight),2.)*waterDay*.65),submerged);
   #include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,.26,damp*.88);
  `)
 }
 mat.customProgramCacheKey=()=> 'snow-wet-shore-43'
 mat.needsUpdate=true
}

export function enhanceSky(sky){
 let mat=sky.material
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{skyTime:atmosphere.time,skySun:atmosphere.sun,skyDay:atmosphere.day,skySnow:atmosphere.snow})
  s.vertexShader='varying vec3 skyDir;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n skyDir=normalize(position);')
  s.fragmentShader=`varying vec3 skyDir;uniform float skyTime,skyDay,skySnow;uniform vec3 skySun;
   float skyHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float skyNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(skyHash(i),skyHash(i+vec2(1,0)),f.x),mix(skyHash(i+vec2(0,1)),skyHash(i+1.),f.x),f.y);}
  `+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec3 d=normalize(skyDir);float up=smoothstep(.08,.66,d.y);
   float toward=max(dot(d,skySun),0.);
   vec3 blue=mix(vec3(.016,.028,.078),vec3(.105,.285,.53),skyDay);
   diffuseColor.rgb=mix(diffuseColor.rgb,blue,up*.55);
   diffuseColor.rgb+=vec3(1.,.67,.37)*pow(toward,24.)*.22*skyDay;
   diffuseColor.rgb+=vec3(1.,.86,.61)*smoothstep(.99955,.99983,toward)*skyDay*(1.-skySnow*.75);
   vec2 cloudUV=d.xz/(max(.14,d.y)+.18)*2.7+vec2(skyTime*.007,skyTime*.002);
   float cloud=skyNoise(cloudUV)*.57+skyNoise(cloudUV*2.07+8.)*.28+skyNoise(cloudUV*4.1)*.15;
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.12,.17,.29),vec3(.75,.81,.89),skyDay),smoothstep(.52,.78,cloud)*up*(.22+skySnow*.37));
  `)
 }
 mat.customProgramCacheKey=()=> 'atmosphere-sky-43';mat.needsUpdate=true
}

export function tickAtmosphere(time,sun,climate){
 atmosphere.time.value=time;atmosphere.sun.value.copy(sun.position).sub(sun.target.position).normalize()
 atmosphere.day.value=T.MathUtils.clamp((sun.intensity-.49)/1.55,0,1)*(1-.55*climate.snow)
 atmosphere.snow.value=climate.snow
}
