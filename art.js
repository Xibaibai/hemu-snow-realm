import * as T from 'three'
import {detailMaterial} from './atmosphere.js'
import {PI,sin,cos,clamp,hypot} from './world.js'
export function rng(seed=147){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
const cache={}
const shape=(id,fn)=>cache[id]??=fn()
export const vec=(...p)=>new T.Vector3(...p)
const box=shape('cube',()=>new T.BoxGeometry())
const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
detailMaterial(paint)
const luminous=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
export class Form{
 constructor(){this.pos=[];this.norm=[];this.col=[];this.idx=[]}
 geo(g,x,y,z,w,h,d,c,rot=0){
   const a=g.attributes,n=a.position.count,base=this.pos.length/3,p=vec(),q=rot?.isQuaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...(Array.isArray(rot)?rot:[0,rot,0]),'YXZ'))
   const rgb=c?.isColor?c:new T.Color(c)
   for(let i=0;i<n;i++){
     p.fromBufferAttribute(a.position,i);p.set(p.x*w,p.y*h,p.z*d).applyQuaternion(q)
     this.pos.push(p.x+x,p.y+y,p.z+z)
     p.fromBufferAttribute(a.normal,i);p.set(p.x/w,p.y/h,p.z/d).normalize().applyQuaternion(q)
     this.norm.push(p.x,p.y,p.z);this.col.push(rgb.r,rgb.g,rgb.b)
   }
   if(g.index){for(const j of g.index.array)this.idx.push(base+j)}
   else for(let j=0;j<n;j++)this.idx.push(base+j)
   return this
 }
 box(...args){return this.geo(box,...args)}
 oval(x,y,z,w,h,d,c,rot=0,n=10){
   return this.geo(shape('o'+n,()=>new T.SphereGeometry(1,n,Math.round(n*.7))),x,y,z,w,h,d,c,rot)
 }
 rock(x,y,z,w,h,d,c,rot=0,n=0){
   return this.geo(shape('r'+n,()=>new T.IcosahedronGeometry(1,n)),x,y,z,w,h,d,c,rot)
 }
 cone(x,y,z,r,h,c,n=8,ratio=0,rot=0){
   return this.geo(shape('c'+n+'_'+ratio,()=>new T.CylinderGeometry(ratio,1,1,n)),x,y,z,r,h,r,c,rot)
 }
 stick(a,b,r,c,tip=1,n=7){
   const v=vec(...b).sub(vec(...a)),l=v.length(),q=new T.Quaternion().setFromUnitVectors(vec(0,1,0),v.normalize())
   return this.cone((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,l,c,n,tip,q)
 }
 mesh(parent,mode='lit'){
   const g=new T.BufferGeometry()
   for(const [key,data] of [['position',this.pos],['normal',this.norm],['color',this.col]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
   g.setIndex(this.idx)
   const a=new T.Mesh(g,mode==='lit'?paint:mode==='glow'?luminous:mode)
   if(mode==='lit')a.castShadow=a.receiveShadow=true
   parent?.add(a)
   return a
 }
}

// Horizontal, interlocked timber courses for traditional Hemu log houses.
export function logWalls(form,w,d,bottom,top,seed=0){
 const random=rng(901+seed),colors=[0x805238,0x895a3b,0x946342,0x795039,0x8b5738]
 const rows=Math.max(1,Math.round((top-bottom)/.35)),step=(top-bottom)/rows
 for(let i=0;i<rows;i++){
  let y=bottom+(i+.5)*step,r=step*.53,tail=.22+random()*.12
  for(let s of [-1,1]){
   let c=colors[Math.floor(random()*colors.length)],z=s*d/2
   form.stick([-w/2-tail,y,z],[w/2+tail,y,z],r,c,1,6)
   let x=s*w/2,sy=y+step*.46
   form.stick([x,sy,-d/2-tail],[x,sy,d/2+tail],r,colors[Math.floor(random()*colors.length)],1,6)
   // Pale cut ends remain visible at the crossed corners.
   for(let end of [-1,1]){
    form.stick([end*(w/2+tail),y,z],[end*(w/2+tail+.012),y,z],r*.72,0xa6774c,1,6)
    form.stick([x,sy,end*(d/2+tail)],[x,sy,end*(d/2+tail+.012)],r*.72,0xa6774c,1,6)
   }
  }
 }
}
export function tex(size,draw){
  const c=document.createElement('canvas');c.width=c.height=size
  draw(c.getContext('2d'),size)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
  return t
}
export const haze=tex(128,(ctx,s)=>{
  const g=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [at,a] of [[0,1],[.13,.89],[.4,.43],[.7,.12],[1,0]])g.addColorStop(at,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,s,s)
})
export const plane=new T.PlaneGeometry(1,1).rotateX(-PI/2)
export function stain(parent,c,size,alpha=1,add=false,map=haze){
  const m=new T.Mesh(plane,new T.MeshBasicMaterial({map,color:c,transparent:true,depthWrite:false,opacity:alpha,blending:add?T.AdditiveBlending:T.NormalBlending}))
  m.scale.set(size,1,size);parent.add(m);return m
}
export function glow(parent,x,y,z,size,color=0xffab45,opacity=.56){
 const a=new T.Sprite(new T.SpriteMaterial({map:haze,color,transparent:true,depthWrite:false,opacity,blending:T.AdditiveBlending}))
 a.scale.setScalar(size);a.position.set(x,y,z);parent.add(a);return a
}
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
}
export const frost=0xe6f4ff

