// World coordinates and OSM positions share this projection. All dimensions below are game metres.
const buildings42=[],snowEdges=[],platforms=[],districtMeshes=[],merchantSigns=[],grid42=new Map,roadGrid=new Map
const cell42=(x,z)=>Math.floor(x/12)+512*Math.floor(z/12)
function spread42(map,o,x,z,r){
 for(let i=Math.floor((x-r)/12);i<=Math.floor((x+r)/12);i++)
 for(let j=Math.floor((z-r)/12);j<=Math.floor((z+r)/12);j++){
 let k=i+j*512;if(!map.has(k))map.set(k,[]);map.get(k).push(o)
 }
}
function inWorld(x,z){
 if(x>=200)return x<=2750&&abs(z)<118&&!trench(x,z)
 return x> -1920&&x<200&&z> -1496&&z<174&&(x<66||abs(z)<77)}
function blocked42(x,z,pad){
 const a=grid42.get(cell42(x,z))
 if(a)for(let o of a){
  if(o.broken)continue
 let u=x-o.x,v=z-o.z
 let a=o.c*u-o.s*v,b=o.s*u+o.c*v
 if(abs(a)>=o.w+pad||abs(b)>=o.d+pad)continue
 if(!o.outline)return true
 let inside=false
 for(let j=0;j<o.outline.length;j++){
  let [x,z]=o.outline[j],[X,Z]=o.outline[(j+1)%o.outline.length],dx=X-x,dz=Z-z
  if((z>b)!==(Z>b)&&a<x+dx*(b-z)/dz)inside=!inside
  let t=limit(((a-x)*dx+(b-z)*dz)/(dx*dx+dz*dz||1),0,1)
  if(hypot(a-x-dx*t,b-z-dz*t)<pad+.14)return true
 }
 if(inside)return true
 }
 return false
}
function indexWall(o){o.c=cos(o.angle);o.s=sin(o.angle);spread42(grid42,o,o.x,o.z,hypot(o.w,o.d)+2)}
function clearSite(x,z,r){
 if(blocked42(x,z,r))return false
 let a=roadGrid.get(cell42(x,z))
 return !a||!a.some(b=>hypot(x-b[0],z-b[1])<b[2]+r)
}
function district42(x,z){
 if(x>50)return '吉克普林'
 if(x> -100)return '霜角岭'
 if(x> -600&&z> -710)return '入口服务区'
 if(x<riverX(z))return '禾木河西岸'
 return z< -473?'禾木新村':'禾木老村'
}
function riverX(z){
 let a=atlas42.water,l=0,r=a.length-1
 while(l+1<r){let m=(l+r)>>1;if(a[m][1]<z)l=m;else r=m}
 let [x,v]=a[l],[u,w]=a[r]
 return x+(z-v)*(u-x)/(w-v)
}
function riverAt(x,z){return abs(x-riverX(z))}
function nearBridge(x,z){
 for(let [u,v,n,a,L] of crossings)if(abs((x-u)*cos(a)-(z-v)*sin(a))<2.23&&abs((x-u)*sin(a)+(z-v)*cos(a))<L*.5+4)return true
 return false
}
function canCross(x,z){return riverAt(x,z)>6.4||nearBridge(x,z)||frozen42(x,z)}
function buildLand(){
 const random=rng(743),m=snowMat()
 riverWater=makeWater(scene,atlas42.water,riverX);wetShoreMaterial(m,riverWater);snowRender.surface(m,'ground')
 for(let i=-1960;i<200;i+=120)for(let j=-1560;j<240;j+=120){
 let g=new T.PlaneGeometry(120,120,60,60).rotateX(-A).translate(i+60,0,j+60),a=g.attributes.position,colors=[]
 for(let t=0;t<a.count;t++){
 let x=a.getX(t),z=a.getZ(t),d=riverAt(x,z)
 let ridge=min(1,max(0,-z-1495,z-175,-1920-x)*.018)
 a.setY(t,height(x,z)-.065+ridge*(22+9*sin(.043*x)+11*sin(z*.067))-limit((8.2-d)*.62,0,1.2))
 let c=.97+.025*sin(x*.4)+.02*sin(z*.7)+.05*random();colors.push(.8*c,.87*c,c)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
 let patch=mesh(scene,g,m,0,0,0);patch.castShadow=false
 }
 for(let z=-1510;z<192;z+=2){
 let x=riverX(z),u=riverX(z+2)
 if(z%2===0)for(let s of [-1,1]){
 if(random()<.29)continue
 let b=x+s*(7.1+random()*2.25);if(nearBridge(b,z))continue
 let h=.23+random()**1.7*1.18,r=.49+random()*.94,w=.57+random()*1.97,a=random()*.63
 scatterWinter('rock'+(1+Math.floor(random()*4)),b,-.33,z,a,r*.94,h*1.35,w*1.12)
 if(random()<.26&&!nearBridge(x+s*5.5,z))scatterWinter('ice'+(1+Math.floor(random()*3)),x+s*5.5,-.47,z,0,.57,.72,.68)
 }}
 let gravel=new Form,verges=[]
 for(let {path,major,name}of atlas42.roads){
 if(name?.endsWith('桥'))continue
 for(let j=1;j<path.length;j++){
 let [a,b]=path[j-1],[u,v]=path[j],L=hypot(u-a,v-b),w=major?5.7:1.8,angle=atan2(u-a,v-b)
 let count=Math.ceil(L/2.8)
 for(let k=0;k<count;k++){
 let x=a+(u-a)*(k+.5)/count,z=b+(v-b)*(k+.5)/count
 if(riverAt(x,z)<6.7)continue
 spread42(roadGrid,[x,z,w/2],x,z,w/2+10)
 let y=terrace(x,z)
 let village=x< -620&&z> -1000&&z<190
 gravel.box(x,y-.066,z,w,.175,L/count+.44,village?(major?0xb5c3d5:0xcbd7e5):(major?0x8796ac:0xc2cedc),angle)
 if(major){
 for(let s of [-1,1])gravel.box(x+s*1.04*cos(angle),y+.024,z-s*1.04*sin(angle),village?.31+.07*sin(z*.7+x*.3):.37,.016,L/count+.09,village?0x9faec2:0x738497,angle)
 if(k%3===0&&random()>.6&&!village)gravel.box(x,y+.03,z,.11,.015,1.15,0xeee4b9,angle)
 }
 if(village){
  // Snow remains along the edges of the packed village tracks.
  for(let s of [-1,1]){
   let offset=s*(w*.46+.12*sin(x*.8+z*.6))
   if(major&&hypot(x-OX,z-OZ)>29)verges.push([x,z,s,angle,L/count])
   gravel.box(x+offset*cos(angle),y+.018,z-offset*sin(angle),.22+.12*cos(z*.4),.035,L/count+.21,0xd3dfed,angle)
  }
 }
 }
 }}
 let road=gravel.mesh(scene)
 road.material=snowRender.surface(road.material,'road');road.castShadow=false
 for(let [x,z,name,a,L] of crossings){
 let root=group(scene,x,0,z);root.rotation.y=a
 let b=new Form,l=L*.5+3
 for(let i=-l;i<=l;i+=.36)b.box(0,.1,i,4.65,.24,.35,random()<.5?0x96644d:0x7b543d)
 for(let s of [-1,1]){
 for(let i=-l;i<l;i+=2.15)b.box(2.23*s,.78,i,.22,1.52,.21,0x703f2c).box(2.23*s,1.58,i,.29,.13,.27,snow)
 for(let y of [.57,1.26,1.38])b.box(s*2.23,y,0,.14,.12,2*l,y>1.3?snow:0x81402d)
 }
 if(name==='禾木桥')for(let end of [-1,1]){
  // Timber portals frame the two approaches to the Hemu bridge.
  let z=end*(l-.85)
  for(let side of [-1,1]){
   let x=side*2.2
   b.box(x,1.86,z,.34,3.62,.35,0x69442e)
   b.box(x,.24,z,.48,.35,.48,0x4d4238)
   b.stick([x,2.48,z],[side*1.18,3.43,z],.115,0x80583b,1,6)
  }
  b.box(0,3.49,z,5.22,.3,.4,0x71492f)
  for(let side of [-1,1]){
   b.box(0,3.87,z+side*.48,5.83,.17,1.23,0x79563c,[side*.42,0,0])
   b.box(0,4.01,z+side*.48,5.88,.14,1.24,snow,[side*.42,0,0])
  }
  b.box(0,4.17,z,5.94,.17,.24,snow)
 }
 b.mesh(root);marker(root,name,0,3.2,0,3.4)
 }
 marker(scene,'哈登观景台',sites[3][0],32,sites[3][1],5)
 let deck=new Form;deck.box(-1460,29,-451,8,.18,7,0x8a5941)
 for(let s of [-1,1])deck.box(-1460,29.7,-451+s*3.45,8,.14,.13,0x5f3629)
 deck.mesh(scene)
 buildHouses();buildCourtyards()
 // Fit snowbanks to the real road network and leave junctions clear.
 for(let [x,z,side,a,length] of verges){
  let X=x+side*3.46*cos(a),Z=z-side*3.46*sin(a)
  if(!clearSite(X,Z,.2)||nearBridge(X,Z)||riverAt(X,Z)<9)continue
  if(stops.some(([u,v])=>hypot(X-u,Z-v)<5))continue
  let k=Math.floor(abs(x+z)*7)%3
  let crest=laneHeight(side*3.08,24*sin(z*.039+x*.022))
  scatterWinter('drift'+(k+1),X,height(X,Z)-.04,Z,a+PI/2,(length+.9)/[4,3.28,5.3][k],limit(crest*1.25,.32,.9),1.18)
 }
}

function buildCourtyards(){
 const barriers=[],random=rng(521)
 for(let [id,m] of buildings42.entries()){
  if(m.info||m.kind>=4||id%3!==0||m.w<2.7)continue
  let c=cos(m.angle),s=sin(m.angle),w=m.w+1.7,d=m.d+2.1
  let world=(u,v)=>[m.x+c*u+s*v,m.z-s*u+c*v]
  let sides=[[-w,-d,w,-d],[-w,-d,-w,d],[w,-d,w,d],[-w,d,-1.4,d],[1.4,d,w,d]]
  for(let [u,v,a,b] of sides){
   let n=Math.ceil(Math.hypot(a-u,b-v)/2.1)
   for(let j=0;j<n;j++){
    let [x,z]=world(u+(a-u)*j/n,v+(b-v)*j/n),[X,Z]=world(u+(a-u)*(j+1)/n,v+(b-v)*(j+1)/n)
    let mx=(x+X)/2,mz=(z+Z)/2,dx=X-x,dz=Z-z,L=Math.hypot(dx,dz),angle=atan2(dx,dz)
    // Leave roads, other houses and the bridge approaches clear.
    let clear=true
    for(let t of [0,.5,1]){
     let px=x+dx*t,pz=z+dz*t,roads=roadGrid.get(cell42(px,pz))||[]
     if(!inWorld(px,pz)||nearBridge(px,pz)||roads.some(([rx,rz,r])=>hypot(px-rx,pz-rz)<r+.35)){clear=false;break}
     for(let other of walls){
      if(other===m||abs(other.x-px)>18||abs(other.z-pz)>18)continue
      let ox=px-other.x,oz=pz-other.z,co=cos(other.angle),si=sin(other.angle)
      if(abs(co*ox-si*oz)<other.w+.25&&abs(si*ox+co*oz)<other.d+.25){clear=false;break}
     }
     if(!clear)break
    }
    if(!clear)continue
    let y=height(x,z),Y=height(X,Z)
    scatterWinter('fence'+(1+Math.floor(random()*3)),mx,(y+Y)/2,mz,angle+PI/2,L/3.12,1,1)
    barriers.push({x:mx,z:mz,w:.075,d:L/2+.04,angle,kind:'fence',top:(y+Y)/2+1.16})
   }
  }
 }
 walls.push(...barriers)
}
function buildHouses(){
 const bins=new Map
 for(let [index,path] of atlas42.homes.entries()){
 let info=atlas42.landmarks[index]
 let a=path.slice(0,-1);if(a.length<3)continue
 let side=0,angle=0
 for(let i=1;i<path.length;i++){
 let [x,z]=path[i-1],[u,v]=path[i],l=hypot(u-x,v-z)
 if(l>side){side=l;angle=atan2(u-x,v-z)}
 }
 let c=cos(angle),s=sin(angle),X=a.map(([x,z])=>x*c-z*s),Z=a.map(([x,z])=>x*s+z*c)
 let u=(min(...X)+max(...X))/2,v=(min(...Z)+max(...Z))/2,x=u*c+v*s,z=v*c-u*s
 let newTown=z< -469&&x< -620,w=limit((max(...X)-min(...X))*.88,2.85,13),d=limit((max(...Z)-min(...Z))*.88,3.36,15)
 if(info){w=max(...X)-min(...X);d=max(...Z)-min(...Z)}
 else if(hypot(x-OX,z-OZ)<23||abs(x-INX)<19&&abs(z-INZ)<16||riverAt(x,z)<8||!clearSite(x,z,min(w,d)*.31)||stops.some(([a,b])=>hypot(x-a,z-b)<7))continue
 let id=buildings42.length,kind=(id%2)+(x> -520&&x< -150&&z< -312&&w>4.7?4:newTown?2:0),key=Math.floor(x/115)+','+Math.floor(z/115)+','+kind
 let m={x,z,angle,w:w/2+.14,d:d/2+.14,h:(newTown?1.09:.83)*limit(w/5,.65,1.32),kind}
 if(info){
  key='way'+info.osmId
  m.info=info;m.outline=X.map((q,i)=>[q-u,Z[i]-v]);m.kind=0;m.h=info.type==='ger'?.33:.85
 }
 walls.push(m);buildings42.push(m)
 // Keep entrances free. Follow actual wall segments on irregular landmarks.
 if(info){
  for(let j=0;j<a.length;j++){
   let [px,pz]=a[j],[qx,qz]=a[(j+1)%a.length],L=hypot(qx-px,qz-pz)
   if(L<1.5)continue
   let X=.8*px+.2*qx,Z=.8*pz+.2*qz
   if(!clearSite(X,Z,.4))continue
   scatterWinter('drift'+(1+j%3),X,height(X,Z)-.06,Z,atan2(pz-qz,qx-px),min(.72,L*.16),.58,.95)
  }
 }
 if(!bins.has(key))bins.set(key,[])
 bins.get(key).push(m)
 if(!info)for(let j of [-1,1])snowEdges.push([x+j*(m.w+.12)*c,z-j*(m.w+.12)*s])
 }
 for(let items of bins.values()){
 let b0=items[0],name=b0.kind>=4?'inn':b0.kind>=2?(b0.kind===2?'inn':'shop'):'cabin'
 let sample=b0.info?landmarkModel(b0):null,o=sample?new T.InstancedMesh(sample.geometry,sample.material,items.length):winterMesh(name,1,items.length),dummy=new T.Object3D
 o.userData.winterName=sample?null:name
 for(let [i,b] of items.entries()){
 dummy.position.set(b.x,height(b.x,b.z),b.z)
 if(!b.info)dummy.scale.set((b.w-.14)/3,b.h*(name==='inn'?1.55:1),(b.d-.14)/3.5)
 dummy.rotation.y=b.angle;dummy.updateMatrix()
 o.setMatrixAt(i,dummy.matrix);b.mesh=o;b.index=i;b.matrix=dummy.matrix.clone()
 }
 o.castShadow=o.receiveShadow=true;scene.add(o);districtMeshes.push(o)
 }
}
let hidden42=new Set
function nearbyBuildings42(x,z,radius){
 let found=new Set
 for(let i=Math.floor((x-radius)/12);i<=Math.floor((x+radius)/12);i++)
 for(let j=Math.floor((z-radius)/12);j<=Math.floor((z+radius)/12);j++){
  for(let m of grid42.get(i+512*j)||[])if(m.mesh&&m.index!==undefined)found.add(m)
 }
 return found
}
function tickAtlas(dt){
 stepSurface(dt)
 tickWinter(p.x,p.z,isTouch&&quality39===1)
 let next=new Set
 for(let o of districtMeshes){if(!o.boundingSphere)o.computeBoundingSphere();let d=o.boundingSphere.center.distanceTo(focus);o.visible=d<o.boundingSphere.radius+185;o.castShadow=d<o.boundingSphere.radius+38
  if(o.userData.winterName)setWinterLevel(o,o.userData.winterName,d<36?0:d<90?1:2)
 }
 let a=sin(angle),b=cos(angle)
 // Occlusion can only affect nearby buildings. Reuse the collision grid.
 for(let m of nearbyBuildings42(p.x,p.z,zoom+20)){
 let x=m.x-p.x,z=m.z-p.z,d=x*a+z*b
 const onRoof=abs(m.c*x-m.s*z)<m.w+1.1&&abs(m.s*x+m.c*z)<m.d+1.1&&cat.root.position.y>m.matrix.elements[13]+1.85
 if(!onRoof&&d>0&&d<min(zoom,(m.kind>=4?12.6:6.9)*m.h/Math.tan(pitch)+m.d)&&abs(x*b-z*a)<(abs(cos(angle-m.angle))*m.w+abs(sin(angle-m.angle))*m.d+.67)){
 next.add(m)
 if(!hidden42.has(m)){m.mesh.setMatrixAt(m.index,new T.Matrix4().makeScale(0,0,0));m.mesh.instanceMatrix.needsUpdate=true}
 }}
 for(let m of hidden42)if(!next.has(m)){m.mesh.setMatrixAt(m.index,m.matrix);m.mesh.instanceMatrix.needsUpdate=true}
 hidden42=next
 for(let a of merchantSigns)a.sprite.visible=a.sprite.visible&&D(...a.at)<(a.at===nav?48:19)
 updateBus(dt)
}
const landmarkStops=[]
function finishTown(){
 for(let o of walls)indexWall(o)
 for(let m of buildings42)if(m.info?.name){
  let [u,v]=m.info.name==='禾木山庄餐厅'?m.outline[0]:[0,m.d+1.55]
  let at=[...nearestWalk(m.x+m.c*u+m.s*v,m.z-m.s*u+m.c*v),m.info.name]
  landmarkStops.push(at)
  marker(scene,m.info.name,m.x,height(m.x,m.z)+5.25,m.z,3.8,'#583e30')
 }
 for(let i=0;i<totems.length;i++){
 let a=nearestWalk(...totems[i]);totems[i]=a;points[i].position.set(a[0],height(...a)+1,a[1])
 }
 initShops()
}
function nearestWalk(x,z){
 for(let r=0;r<50;r+=.7)for(let i=0,n=1+Math.ceil(r*7);i<n;i++){
 let u=x+r*sin(i*2*PI/n),v=z+r*cos(i*2*PI/n)
 if(ok(u,v,.49)&&riverAt(u,v)>7.1)return [u,v]
 }
 throw Error('No entrance: '+x+','+z)
}
