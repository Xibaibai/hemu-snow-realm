// Shared, allocation-free weights for the sky, village lighting and final pass.
// x = alpenglow, y = night, z = clear sky, w = elevation of the visible disc.
const smooth=(lo,hi,x)=>{
 const t=Math.min(1,Math.max(0,(x-lo)/(hi-lo)))
 return t*t*(3-2*t)
}
export function lightPhase(hour,snow,out){
 const clear=1-smooth(.03,.86,snow)
 const night=1-smooth(4.8,7.5,hour)+smooth(17.3,20.3,hour)
 const glow=smooth(5.2,7.8,hour)*(1-smooth(8,12,hour))+smooth(14,17,hour)*(1-smooth(17,19.2,hour))
 return out.set(glow*clear,night,clear,.12+.34*smooth(7.9,13,hour)*(1-smooth(13,17,hour))+.05*night)
}

// Keep the original map on the material for river reflections. Its painted sun
// and blue sky are replaced above the skyline, preserving the snow and rock.
export function installMountainSky(mat,phase,fog,atmosphere){
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{skyPhase:{value:phase},skyFog:{value:fog},skyTime:atmosphere.time,skySun:atmosphere.sun,skySnow:atmosphere.snow})
  sh.fragmentShader=`
   uniform vec4 skyPhase;
   uniform vec3 skyFog,skySun;
   uniform float skyTime,skySnow;
   float skyRand(vec2 p){
    vec3 a=fract(vec3(p.xyx)*.1031);
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
   }
   `+sh.fragmentShader.replace('#include <map_fragment>',`
   float gold=skyPhase.x,night=skyPhase.y,clearSky=skyPhase.z;
   float a=vMapUv.x*3.14159265;
   vec2 bearing=vec2(sin(a),cos(a));
   float y=(vMapUv.y-.242)*.81;
   vec3 dir=normalize(vec3(bearing.x,y,bearing.y));
   vec2 sunBearing=normalize(skySun.xz);
   vec3 source=normalize(vec3(sunBearing.x,skyPhase.w,sunBearing.y));
   float facing=max(0.,dot(dir,source));
   // Place a summit along the valley axis and expose more sky at riding height.
   vec2 uv=vec2(vMapUv.x+.5,.27+y*1.85);
   vec3 rock=texture2D(map,uv).rgb;
   float x=fract(uv.x);
   float crest=max(.39,max(.624-1.64*abs(x-.505),.46-1.36*abs(x-.26)));
   float air=smoothstep(crest-.016,crest+.045,uv.y);
   air=max(air,smoothstep(.36,.46,uv.y)*smoothstep(.25,.58,rock.b-rock.r));
   vec3 peak=rock*mix(vec3(.88,.96,1.04),vec3(.068,.132,.265),night);
   float lit=smoothstep(.35,.92,rock.r);
   peak+=gold*lit*vec3(.26,.067,.009);
   peak*=mix(vec3(1.),vec3(.78,.88,1.),gold*(1.-lit));
   float bank=.12+.54*(1.-smoothstep(.12,.42,uv.y));
   peak=mix(peak,skyFog,bank);
   vec3 high=mix(vec3(.056,.285,.68),vec3(.004,.012,.055),night);
   vec3 horizon=mix(skyFog,vec3(1.,.54,.25),gold*.52);
   vec3 sky=mix(horizon,high,smoothstep(.04,.34,y));
   // Reuse high cirrus from the upper strip of the panorama.
   float cloud=texture2D(map,vec2(uv.x+skyTime*.0006,.64+.68*y)).r;
   sky+=smoothstep(.07,.54,cloud)*vec3(.33,.27,.21)*(1.-night);
   vec3 shine=mix(mix(vec3(1.,.92,.71),vec3(1.,.53,.19),gold),vec3(.38,.65,1.),night);
   sky+=shine*(.31*pow(facing,16.)+.69*pow(facing,180.)+1.25*smoothstep(.99981,.99992,facing))*clearSky;
   if(night>.06 && clearSky>.01){
    float t=skyTime*.13;
    float arc=.116+.036*sin(a*4.+t)+.012*sin(a*13.-t);
    float h=y-arc;
    float fold=.59+.24*sin(77.*a+h*5.+t)+.17*sin(193.*a+h*17.-t);
    float curtain=smoothstep(-.02,.018,h)*exp(-max(0.,h)*16.)*fold;
    vec2 cell=vec2(vMapUv.x*514.,y*164.);
    float seed=skyRand(floor(cell));
    float point=step(.979,seed)*(1.-smoothstep(.035,.29,length(fract(cell)-.5)));
    sky+=night*night*clearSky*(curtain*mix(vec3(.019,.42,.29),vec3(.24,.08,.54),smoothstep(.01,.11,h))+point*(.67+.26*sin(seed*792.+skyTime)));
   }
   vec3 panorama=mix(peak,sky,air);
   diffuseColor.rgb=mix(panorama,skyFog,smoothstep(.12,1.,skySnow)*.96);
   `)
 }
 mat.customProgramCacheKey=()=> 'mountain-sky-64'
 mat.needsUpdate=true
}
