// Metres in world space. Keep navigation's inflated footprints separate from
// the actual walls, eaves and ledges used by a vertical character capsule.
const {min,max,abs,hypot,cos,sin}=Math
const EPS=1e-6,skin=.04
const roofData={
 // Width, depth, normalisation height, wall height and rise from winter-art/houses.py.
 cabin:[6.2,8,5.2,3.14,.66],inn:[9,8,9.1,6.31,.61],shop:[10,6,5.8,3.58,.65]
}
function shape(source,kind,w,d,top,x=source.x,z=source.z){
 const a=source.angle||0
 return {source,kind,x,z,c:cos(a),s:sin(a),w,d,top}
}
function roof(b,base,local){
 const w=local?b.w/2:b.w-.14,d=local?b.d/2:b.d-.14
 let o
 if(b.info){
  const old=b.info.name==='百年老屋',desk=b.info.name==='禾木山庄前台'
  o=shape(b,'roof',w,d,base+3.97)
  o.outline=b.outline
  if(b.info.type==='ger'){
   o.radius=min(w,d)
   o.top=base+2.14
   o.slope=.62/o.radius
  }else if(b.info.name!=='禾木山庄餐厅'){
   o.slope=old?.54:desk?.83:.63
   o.top=base+(old?2.48:desk?3.65:2.95)+w*o.slope+.4
  }
  return o
 }
 const name=local?b.name:b.mesh?.userData.winterName||(b.kind>=4||b.kind===2?'inn':b.kind===3?'shop':'cabin')
 const [width,depth,unit,eave,k]=roofData[name]
 const sy=(local?b.top:6.9*b.h*(name==='inn'?1.55:1))/unit
 const sx=w*2/width,sz=d*2/depth,turn=name==='shop'
 const peak=eave+(turn?depth:width)*.5*k
 o=shape(b,'roof',w+sx*.54,d+sz*.54,base+(peak+.4)*sy)
 o.wallW=w;o.wallD=d;o.skirt=.58*sy;o.turn=turn
 o.slope=k*sy/(turn?sz:sx)
 return o
}
function high(o,u,v){
 if(!o.slope)return o.top
 if(o.radius)return o.top-o.slope*hypot(u,v)
 return o.top-o.slope*min(o.turn?o.d:o.w,abs(o.turn?v:u))
}
function touches(o,u,v,r){
 if(abs(u)>o.w+r+EPS||abs(v)>o.d+r+EPS)return false
 if(o.radius)return u*u+v*v<=(o.radius+r)**2+EPS
 if(!o.outline)return max(0,abs(u)-o.w)**2+max(0,abs(v)-o.d)**2<=r*r+EPS
 let inside=false
 const points=o.outline
 for(let i=0;i<points.length;i++){
  const [x,z]=points[i],[a,b]=points[(i+1)%points.length],dx=a-x,dz=b-z
  if((z>v)!==(b>v)&&u<x+dx*(v-z)/dz)inside=!inside
  const t=max(0,min(1,((u-x)*dx+(v-z)*dz)/(dx*dx+dz*dz||1)))
  if((u-x-dx*t)**2+(v-z-dz*t)**2<=r*r+EPS)return true
 }
 return inside
}
function polygons(o){
 if(o.outline)return o.outline
 const {w,d}=o
 return [[-w,-d],[w,-d],[w,d],[-w,d]]
}
// Cache one set of narrow-phase shapes per static obstruction. The camera
// samples the same grid without querying snow, water or the walkable terrain.
export function createCollisionWorld({walls=[],models=[],buildings=[],grid,cell,floorAt,inWorld,villagePhysics}){
 const instances=new Set(buildings)
 const houses=new Map(models.map(o=>[o.x+','+o.z,o]))
 const compiled=new Map()
 for(const w of walls){
  const local=houses.get(w.x+','+w.z)
  const list=[]
  if(local||instances.has(w)){
   const base=local?local.p.position.y:w.matrix?.elements[13]??floorAt(w.x,w.z)
   list.push(roof(local||w,base,!!local))
  }else if(w.cargo){
   for(let i=0;i<min(3,w.cargo);i++){
    const rows=Math.floor((w.cargo-1-i)/3)
    const box=i===1,half=box?.52:.455
    const piece=shape(w,'crate',half,half,(box?1.08:1.13)+rows*1.17,w.x-.94+i*1.02,w.z+(rows?.02:0))
    if(!box)piece.radius=half
    list.push(piece)
   }
  }else{
   const tree=w.kind==='tree',kind=tree?'wall':w.kind||'wall'
   // Old lamps and trunks include walking clearance in their original half widths.
   const cut=tree?.14:kind==='wall'&&w.w<=.4?.15:0
   const top=w.top??floorAt(w.x,w.z)+(tree?7:8)
   const item=shape(w,kind,max(.06,w.w-cut),max(.06,w.d-cut),top)
   if(tree&&w.w===w.d||kind==='rock'&&w.w===w.d)item.radius=item.w
   list.push(item)
  }
  compiled.set(w,list)
 }
 const buckets=new Map()
 if(grid?.size&&cell){
  for(const [key,items] of grid){
   const list=[]
   for(const o of items)if(compiled.has(o))list.push(...compiled.get(o))
   buckets.set(key,list)
  }
 }
 const fallback=buckets.size?null:[...compiled.values()].flat()
 const empty=[]
 const near=(x,z)=>fallback||buckets.get(cell(x,z))||empty
 function obstacle(x,z,r=0,ceiling=Infinity){
  let highest=-Infinity,kind,object
  for(const o of near(x,z)){
   if(o.source.broken)continue
   const a=x-o.x,b=z-o.z,u=a*o.c-b*o.s,v=b*o.c+a*o.s
   if(!touches(o,u,v,r))continue
   const y=high(o,u,v)
   if(y>highest&&y<=ceiling){highest=y;kind=o.kind;object=o.source}
  }
  const gate=villagePhysics?.gateAt?.(x,z,r)
  if(gate&&gate.top>highest&&gate.top<=ceiling)return {y:gate.top,kind:'fence',object:gate}
  return object?{y:highest,kind,object}:null
 }
 function support(x,z,y,r=0){
  const top=obstacle(x,z,r,y+skin),floor=floorAt(x,z)
  return top&&top.y>floor?top:{y:floor,kind:'ground',object:null}
 }
 function sample(x,z,r=0){return support(x,z,Infinity,r)}
 function overlaps(x,z,bottom,head,r){
  for(const o of near(x,z)){
   if(o.source.broken)continue
   const a=x-o.x,b=z-o.z,u=a*o.c-b*o.s,v=b*o.c+a*o.s
   if(!touches(o,u,v,r))continue
   const y=high(o,u,v)
   if(bottom>=y)continue
   // Outside the log walls only the sloping roof shell is solid.
   if(o.skirt&&head<y-o.skirt&&max(0,abs(u)-o.wallW)**2+max(0,abs(v)-o.wallD)**2>r*r)continue
   return true
  }
  const gate=villagePhysics?.gateAt?.(x,z,r)
  return !!gate&&bottom<gate.top
 }
 function canStand(x,z,y,r=.24){
  return inWorld(x,z)&&!overlaps(x,z,y+skin,y+1.7,r)
 }
 function intersects(x,z,y,r=.1){return overlaps(x,z,y-r,y+r,r)}

 // Intersect the facing ray with each finite edge. Winding is immaterial;
 // the returned normal always faces the approaching player.
 function ledge(x,z,y,dx,dz,range=1.25){
  let result=null,distance=range+EPS
  for(const o of near(x+dx*range*.5,z+dz*range*.5)){
   if(o.source.broken||o.kind==='wall'||o.top<=y+skin)continue
   const a=x-o.x,b=z-o.z,u=a*o.c-b*o.s,v=b*o.c+a*o.s
   if(abs(u)>o.w+range||abs(v)>o.d+range)continue
   const du=dx*o.c-dz*o.s,dv=dz*o.c+dx*o.s
   function consider(t,nu,nv){
    // When already beneath an overhang, a jump may catch its near lip.
    if(t<-(o.skirt?max(o.w-o.wallW,o.d-o.wallD):EPS)||t>=distance)return
    const tu=u+t*du,tv=v+t*dv
    if(!touches(o,tu+du*.01,tv+dv*.01,0)||touches(o,tu-du*.01,tv-dv*.01,0))return
    const h=high(o,tu,tv)
    if(h<=y+skin)return
    const X=x+dx*t,Z=z+dz*t
    if(!canStand(X,Z,h,.03))return
    distance=t
    result={x:X,z:Z,y:h,nx:nu*o.c+nv*o.s,nz:nv*o.c-nu*o.s,kind:o.kind,object:o.source}
   }
   if(o.radius){
    const dot=u*du+v*dv,disc=dot*dot+o.radius**2-u*u-v*v
    if(disc>=0){
     const t=-dot-Math.sqrt(disc)
     consider(t,(u+du*t)/o.radius,(v+dv*t)/o.radius)
    }
    continue
   }
   const points=o.edges??=polygons(o)
   for(let i=0;i<points.length;i++){
    const [a,b]=points[i],[c,d]=points[(i+1)%points.length],s=c-a,q=d-b
    const det=du*q-dv*s
    if(abs(det)<EPS)continue
    const along=((a-u)*dv-(b-v)*du)/det
    if(along<0||along>1)continue
    const sign=(det>0?-1:1)/hypot(s,q)
    consider(((a-u)*q-(b-v)*s)/det,sign*q,-sign*s)
   }
  }
  return result
 }
 return {sample,support,canStand,ledge,intersects,obstacle}
}
