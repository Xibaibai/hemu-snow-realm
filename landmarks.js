import * as T from 'three'
import {Form,logWalls} from './art.js'

// Horizontal dimensions come from the projected way. Heights and facades are illustrative.
export function landmarkModel(m){
 const f=new Form,snow=0xe8f3ff,timber=0x573b2d,glass=0x829da3
 const w=m.w-.14,d=m.d-.14,{name,type}=m.info
 if(type==='ger'){
  const r=Math.min(w,d)
  f.cone(0,.75,0,r,1.5,0xd8cbb2,16,1)
  for(const h of [.19,1.33])f.cone(0,h,0,r+.02,.11,0x395a68,16,1)
  f.cone(0,1.79,0,r+.08,.64,snow,16,.24)
  f.cone(0,2.13,0,r*.25,.14,0x6e4732,16,1)
  f.box(0,.7,r,.74,1.4,.12,timber).box(0,.67,r+.07,.56,1.25,.06,0x954735)
 }else if(name==='禾木山庄餐厅'){
  const shape=new T.Shape(m.outline.map(([x,z])=>new T.Vector2(x,-z)))
  for(const [y,h,color] of [[0,3.35,0x855035],[3.35,.22,timber],[3.57,.4,snow]]){
   const g=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2)
   f.geo(g,0,y,0,1,1,1,color)
  }
  for(const [i,[x,z]] of m.outline.entries()){
   const [a,b]=m.outline[(i+1)%m.outline.length],dx=a-x,dz=b-z
   const n=Math.floor(Math.hypot(dx,dz)/1.65),angle=Math.atan2(-dz,dx)
   for(let j=0;j<n;j++){
    const t=(j+.5)/n,u=x+t*dx,v=z+t*dz,door=i===0&&j===0
    f.box(u,door?1.2:1.81,v,1.43,door?2.4:1.72,.15,timber,angle)
    f.box(u,door?1.12:1.81,v,1.21,door?2.24:1.48,.19,door?0x593728:0xe2b878,angle)
    f.box(u,1.81,v,.08,1.5,.22,timber,angle)
   }
  }
 }else{
  const old=name==='百年老屋',shop=name==='超市',desk=name==='禾木山庄前台'
  const h=old?2.48:desk?3.65:2.95,slope=old?.54:desk?.83:.63
  f.box(0,h/2,0,w*2,h,d*2,old?0x50382b:0x785039)
  if(old)logWalls(f,w*2,d*2,.12,h,71)
  const peak=h+w*slope,e=w+.37
  for(let j=0;j<8;j++)f.box(0,h+w*slope*(j+.5)/8,0,2*w*(1-j/8),w*slope/8+.02,d*2,timber)
  for(const s of [-1,1]){
   const rot=[0,0,-s*Math.atan(slope)]
   for(const [dy,thick,color] of [[0,.2,timber],[.23,.32,snow]])
    f.box(s*e/2,peak-e*slope/2+dy,0,e*Math.hypot(1,slope)+.08,thick,2*d+.83,color,rot)
   for(let j=0;j<3;j++){
    const z=(j-1)*d*.61,x=s*(w+.18),width=shop?d*.54:1.04
    f.box(x,1.47,z,.14,shop?1.9:1.22,width+.16,timber)
    f.box(x+s*.08,1.47,z,.06,shop?1.68:1.04,width,old?0xbd9966:glass)
    f.box(x+s*.13,1.47,z,.05,1.06,.07,timber)
   }
  }
  f.box(0,1.08,d+.16,1.28,2.16,.19,timber).box(0,1,d+.27,1.04,2,.05,desk?glass:0x875138)
  if(desk||shop){
   for(const s of [-1,1])f.box(s*(w-.19),1.34,d+.98,.16,2.68,.16,timber)
   f.box(0,2.63,d+.61,w*2+.32,.23,1.45,desk?0x375969:0x476449).box(0,2.81,d+.61,w*2+.4,.15,1.51,snow)
  }
  if(old)f.box(w*.55,peak,-d*.6,.42,1.48,.42,0x63544b)
 }
 return f.mesh(null)
}
