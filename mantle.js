function mantle58(e){
 const {k,root}=e
 if(k==='t')return
 const mesh=new T.Mesh(new T.CylinderGeometry(1,1,1,80,20,true),new T.ShaderMaterial({
  defines:{[{f:'FIRE',u:'WIND',i:'METEOR',o:'GRAVITY'}[k]]:1},
  side:T.DoubleSide,transparent:true,depthWrite:false,
  uniforms:{age:{value:0}},
  vertexShader:`
  uniform float age;
  varying vec2 st;
  void main(){
   st=uv;
   float h=uv.y,a=uv.x*6.283185,t=age;
   vec3 p=position;
   #ifdef FIRE
    p.xz*=3.6-1.65*h+.36*sin(a*5.+h*7.-t*9.)+.21*sin(11.*a+t*4.);
    p.y=.09+h*(3.8+.59*cos(7.*a-t*6.));
   #elif defined(WIND)
    p.xz*=min(1.,t/.405)*(4.5+3.4*h+.39*sin(4.*a-9.*t+h*5.));
    p.y=.1+h*3.8+.32*h*sin(3.*a-7.*t);
   #elif defined(METEOR)
    float b=t-1.06;
    if(b<0.){
     p.xz*=.92-.68*h;
     p.y=0.;
     p+=vec3(0.,.62,0.)+vec3(-3.6,12.,-5.)*(h*.78-b);
    }else{
     p.xz*=.6+b*12.+h*1.7;
     p.y=.14+sin(h*3.14159)*(.48+.23*sin(a*19.-t*7.));
    }
   #else
    float d=1.+h*3.3;
    p.xz*=d*clamp((2.6-t)*3.,0.,1.);
    p.y=.38*p.x+.17*p.z+.15*sin(3.*a-t*4.+h*4.);
   #endif
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,
  fragmentShader:`
  varying vec2 st;
  uniform float age;
  void main(){
   float a=st.x*6.283185,h=st.y,t=age;
   float v=a*7.+h*9.-t*12.;
   float n=.5+.26*sin(v)+.15*sin(3.*v+h*12.+t*4.)+.09*cos(a*45.-t*23.+h*13.);
   float fade=smoothstep(0.,.14,t);
   vec3 c;
   #ifdef FIRE
    float flame=n-h*.86;
    fade*=smoothstep(-.08,.18,flame)*(1.-h)*(1.-smoothstep(2.1,2.92,t));
    c=mix(vec3(.87,.045,.008),vec3(1.,.91,.36),smoothstep(.14,.81,flame));
   #elif defined(WIND)
    float band=.5+.5*sin(3.*a+24.*h-t*22.+.75*n);
    fade*=(.24*n+.69*pow(band,9.))*sin(3.14159*h)*(1.-smoothstep(.4,1.21,t));
    c=mix(vec3(.36,.8,.85),vec3(.95,1.,1.),band);
   #elif defined(METEOR)
    if(t<1.06){
     fade*=(1.-smoothstep(.05,.98,h))*(.45+.55*n);
     c=mix(vec3(.67,.045,.01),vec3(1.,.92,.35),n*(1.-h));
    }else{
     fade*=sin(h*3.14159)*(.43+.57*n)*(1.-smoothstep(1.08,1.83,t));
     c=mix(vec3(1.,.36,.07),vec3(.9,.88,.84),smoothstep(1.1,1.45,t));
    }
   #else
    float line=pow(.5+.5*sin(4.*a+39.*h+t*15.+n*2.),5.);
    fade*=(.39+.59*line)*(1.-smoothstep(.25,1.,h))*(1.-smoothstep(2.39,2.6,t));
    c=mix(vec3(.21,.026,.46),vec3(1.,.78,1.),max(line,1.-h*3.));
   #endif
   gl_FragColor=vec4(c,fade);
  }`
 }))
 mesh.userData.dispose=true;mesh.frustumCulled=false;root.add(mesh)
 e.mantle=mesh
}
