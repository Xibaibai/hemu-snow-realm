import * as T from 'three'
import {randomSeed,clamp,smooth} from './land.js'

const width=8192, depth=512, rows=384, mask=width-1

// Bake a cylindrical panorama from a wraparound height field. Only the
// visible ridges go into the texture, so the mountains cost one lookup.
function snowRange(random) {
  const field = new Float32Array(width*depth)
  function peak(x,z,h,sx,sz,skew){
    for(let j=0;j<depth;j++){
      const dz=Math.abs(j-z)*sz
      if(dz>h)continue
      const axis=x+(j-z)*skew
      const span=Math.ceil(h/sx)
      for(let i=Math.floor(axis)-span;i<=axis+span;i++){
        const dx=Math.abs(i-axis)*sx
        const v=h-.65*Math.sqrt(dx*dx+dz*dz)-.35*(dx+dz)
        const k=j*width+(i&mask)
        if(v>field[k])field[k]=v
      }
    }
  }
  for(let i=0;i<width;i+=134){
    const h = 150+random()*112
    const home=Math.abs(i-width/2)
    const turn=Math.sin(.25*i)
    peak(i+48*turn,320+random()*162,home<770?136+random()*52:h,.65+.19*turn,1.08,random()-.5)
    peak(i+64,56+random()*126,86+random()*78,.72,.87,random()-.45)
  }
  // A tall north face over the village, with two lower shoulders and
  // a spur leading into the valley toward the viewer.
  peak(4157,390,335,.91,.77,.61)
  peak(3960,332,220,.51,.94,.61)
  peak(4256,370,270,.86,.95,-.26)
  peak(4482,313,184,.53,.78,.36)
  peak(4057,139,197,.82,1.22,.16)
  peak(4093,345,253,.69,1.03,.52)
  peak(3890,380,213,.67,1.03,-.23)
  peak(4381,359,162,.53,.80,-.28)
  peak(4304,101,121,.53,.81,-.26)
  peak(4321,392,217,.87,1.09,.53)

  // Shear each octave in a different direction to break up the ridges
  // into crags. The sharp side of each fold reads as an exposed rock rib.
  const lo=new Float32Array(width), hi=new Float32Array(width)
  for(let size=128;size>=2;size/=2){
    const shear=random()*1.4-.7
    const amp=.53*size**.88
    const n=width/size
    for(let j=0;j<depth;j++){
      if(!(j%size)){
        for(let i=0;i<n;i++){
          lo[i]=hi[i]
          hi[i]=random()*2-1
        }
        lo[n]=lo[0]
        hi[n]=hi[0]
      }
      const shift=shear*j, stride=Math.floor(shift)
      const t=(j%size)/size
      for(let i=0;i<n;i++){
        const a=lo[i]+(hi[i]-lo[i])*t
        const b=lo[i+1]+(hi[i+1]-lo[i+1])*t
        for(let k=0;k<size;k++){
          const v=a+(b-a)*(k+stride+1-shift)/size
          field[j*width+((i*size+k+stride)&mask)]+=amp*(.32-Math.abs(v))
        }
      }
    }
  }
  const texels=new Uint8Array(width*rows*4)
  const horizon=new Uint16Array(width)
  for(let j=1;j<depth-1;j++){
    let shadow=0
    for(let i=-512;i<width;i++){
      const x=i&mask,k=j*width+x
      const h=field[k]
      shadow=Math.max(h,shadow-.41)
      if(i<0||h<=horizon[i])continue
      const dx=(field[j*width+((i+1)&mask)]-field[j*width+((i-1)&mask)])*.5
      const dz=(field[k+width]-field[k-width])*.5
      const up=1/Math.sqrt(1+dx*dx+dz*dz)
      const sun=smooth(.065,.56,(dx+.34)*up)*(1-.94*smooth(1,11,shadow-h))
      const snow=smooth(.42,.688,up+.046*(random()-.5)+.028*smooth(175,300,h))
      const fog=clamp(.1+.00042*j+.36*(1-smooth(55,180,h)))
      const r=(46+109*snow)+(171-15*snow)*sun
      const g=(81+111*snow)+(91-53*snow)*sun
      const b=(148+97*snow)+(10-75*snow)*sun
      const top=Math.min(rows,Math.round(h))
      for(let y=horizon[i];y<top;y++){
        // Stack the four quarters so no texture edge exceeds 2048.
        const u=(i+1024)&mask
        const id=4*((y+(u>>11)*rows)*2048+(u&2047))
        texels[id]=Math.min(255,r+(195-r)*fog)
        texels[id+1]=g+(211-g)*fog
        texels[id+2]=b+(255-b)*fog
        texels[id+3]=255
      }
      if(top>horizon[i])horizon[i]=top
    }
  }
  const map=new T.DataTexture(texels,2048,rows*4)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

const vertexShader=`
  varying vec3 direction;
  void main(){
    direction=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const fragmentShader=`
  uniform float time,polar,afterglow;
  uniform sampler2D mountains, wind;
  varying vec3 direction;
  float noise(vec2 p) { return texture2D(wind,p).r; }
  void main(){
    vec3 ray=normalize(direction);
    float azimuth=atan(ray.x,-ray.z);
    float h=asin(ray.y);
    vec3 sun=normalize(vec3(-157.,56.,-325.));
    float dist=length(ray-sun);
    vec3 color=mix(vec3(.94,.935,1.),vec3(.335,.71,1.),smoothstep(.028,.22,h));
    color=mix(color,vec3(.059,.318,.688),smoothstep(.18,.49,h));
    color=mix(color,vec3(.024,.13,.40),smoothstep(.47,1.39,h));
    float warmth=exp(-dist*dist*9.8);
    color=mix(color,vec3(1.,.74,.55),.48*warmth);

    if(h>.046){
      vec2 p=ray.xz/ max(.055,ray.y)*vec2(.019,.033);
      p.x+=.16*p.y+time*.00038;
      p.y-=1.18*p.x+.005*noise(p*.33)+.003*noise(p*.85);
      float n=.47*noise(p)+.26*noise(p*2.17)+.15*noise(p*4.35-.00024*time)
                 +.08*noise(p*8.67)+.04*noise(p*16.8);
      float cirrus=smoothstep(.47,.88,n)*smoothstep(.05,.2,h);
      color=mix(color,mix(vec3(.94,.96,1.),vec3(1.,.86,.73),warmth),.65*cirrus);
    }
    if(h<.30){
      float u=fract(azimuth/6.2831853+.625)*4.;
      float v=clamp(h*3.3953,.002,.998);
      vec4 rock=texture2D(mountains,vec2(fract(u),(floor(u)+v)*.25));
      color=color*(1.-rock.a)+rock.rgb;
      color+=vec3(.18,.053,.021)*warmth*rock.a;
    }
    color=mix(vec3(.746,.853,.982),color,smoothstep(.036,.093,h));
    if(h>.02 && h<.15){
      vec2 p=vec2(azimuth/6.2831853-time*.00043,h*.41);
      p.y+=.003*noise(p);
      float vapor=.61*noise(p)+.27*noise(p*2.)+.12*noise(p*4.);
      color=mix(color,vec3(.914,.918,.98),.42*smoothstep(.38,.82,vapor)
        *smoothstep(.02,.082,h)*(1.-smoothstep(.083,.131,h)));
    }
    color+=vec3(1.,.69,.29)*(.47*exp(-dist*9.)+.82*exp(-dist*36.));
    color=mix(color,vec3(1.,.993,.925),1.-smoothstep(.022,.024,dist));
    color=mix(color,color*vec3(1.05,.84,.78)+vec3(.18,.046,.012)*(1.-smoothstep(.0,.46,h)),afterglow);
    if(polar>.001){
      vec3 twilight=color*vec3(.31,.42,.6)+vec3(.035,.036,.095);
      if(h>.14){
        vec2 field=ray.xz/(1.+ray.y);
        float star=noise(field*.91);
        float sparkle=smoothstep(.902,1.,star)*smoothstep(.18,.42,h);
        twilight+=vec3(.75,.94,1.)*sparkle*(.57+.33*sin(time*1.7+star*153.));
        float strands=noise(field*vec2(.73,.019)+.004*time);
        float arc=h-.41-.105*sin(ray.x*7.+ray.z*5.-time*.15)-.035*sin(azimuth*14.+.27*time);
        float ribbon=smoothstep(-.055,.018,arc)*exp(-max(0.,arc)*5.5);
        twilight+=mix(vec3(.071,.51,.34),vec3(.26,.13,.48),smoothstep(.0,.27,arc))*ribbon*(.27+strands*.73);
      }
      color=mix(color,twilight,polar);
    }
    gl_FragColor=vec4(color,1.);
  }`

export function sky(scene) {
  const random=randomSeed(2063)
  const mountains=snowRange(random)
  const wind=new T.DataTexture(Uint8Array.from({length:256*256},()=>random()*256),256,256,T.RedFormat)
  wind.wrapS=wind.wrapT=T.RepeatWrapping
  wind.magFilter=T.LinearFilter
  wind.minFilter=T.LinearMipmapLinearFilter
  wind.generateMipmaps=wind.needsUpdate=true
  const shell=new T.Mesh(new T.SphereGeometry(405,48,22),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{mountains:{value:mountains},wind:{value:wind},time:{value:0},polar:{value:0},afterglow:{value:0}},
    vertexShader,fragmentShader
  }))
  shell.renderOrder=100
  scene.add(shell)
  return shell
}
