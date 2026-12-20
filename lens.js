import * as T from 'three'

// Grade just the 3D framebuffer. HUD artwork and text stay at native contrast.
// Render in display space after the transparent spell layers and refraction.
export function createLens(scene){
  const size=new T.Vector2()
  const uniforms={frame:{value:null},texel:{value:new T.Vector2()},accent:{value:new T.Vector3()},
    storm:{value:0},hardLight:{value:0},ultra:{value:false}}
  const mat=new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,toneMapped:false,uniforms,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform vec2 texel;
      uniform vec3 accent;
      uniform sampler2D frame;
      uniform float storm,hardLight;
      uniform bool ultra;
      varying vec2 v;
      vec3 flare(vec2 offset){
        vec3 s=texture2D(frame,v+texel*offset).rgb;
        float peak=max(max(s.r,s.g),s.b);
        float spread=peak-min(min(s.r,s.g),s.b);
        return s*s*smoothstep(.82,1.,peak)*(.16+.84*smoothstep(.15,.48,spread));
      }
      void main(){
        vec3 s=texture2D(frame,v).rgb;
        vec2 uv=v-.5;
        float vignette=clamp(dot(uv,uv)*1.75,0.,1.);
        float l=dot(s,vec3(.25,.65,.10));
        vec3 chroma=s-vec3(l);
        // A shallow contrast curve keeps the powder detail at the top end.
        vec3 c=s+.30*s*(1.-s)*(s-.53)+chroma*.042;
        c+=vec3(-.005,.005,.019)*(1.-smoothstep(.08,.58,l));
        c+=vec3(.023,.012,-.009)*smoothstep(.58,.94,l);
        vec3 spread=flare(vec2(2.,1.))+flare(vec2(-1.,2.))+flare(vec2(-2.,-1.))+flare(vec2(1.,-2.));
        if(ultra){
          spread+=flare(vec2(6.,-3.))+flare(vec2(3.,6.))+flare(vec2(-6.,3.))+flare(vec2(-3.,-6.));
          spread*=.56;
        }
        c+=spread*.075*(1.-c);
        c*=1.-vec3(.23,.18,.06)*storm*(.66+.65*vignette);
        c+=accent*(.07+vignette*.31)*(1.-c);
        c*=1.-vignette*(.084+.19*hardLight);
        gl_FragColor=vec4(c,1.);
      }`
  })
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  screen.renderOrder=900;screen.frustumCulled=false
  screen.onBeforeRender=renderer=>{
    renderer.getDrawingBufferSize(size)
    let frame=uniforms.frame.value
    if(!frame||frame.image.width!==size.x||frame.image.height!==size.y){
      frame?.dispose()
      frame=new T.FramebufferTexture(size.x,size.y)
      frame.minFilter=frame.magFilter=T.LinearFilter
      uniforms.frame.value=frame
      uniforms.texel.value.set(1/size.x,1/size.y)
    }
    renderer.copyFramebufferToTexture(frame)
  }
  scene.add(screen)
  let sky=0
  function pulse(kind){
    const rgb=kind==='storm'?[.55,.16,1]:kind==='fire'?[1,.32,.04]:[.035,.62,1]
    uniforms.accent.value.set(...rgb)
    if(kind==='storm')sky=.84
  }
  function update(dt,quality,trauma){
    screen.visible=quality!=='low'
    sky=Math.max(0,sky-dt*1.72)
    uniforms.storm.value=T.MathUtils.damp(uniforms.storm.value,sky,dt>1?100:9,dt)
    uniforms.accent.value.multiplyScalar(Math.exp(-dt*6.3))
    uniforms.hardLight.value=trauma
    uniforms.ultra.value=quality==='ultra'
  }
  return {update,pulse}
}
