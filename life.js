// Heights of the two benches under the guesthouses
function terrace(x,z){
 let hill42=limit(1-hypot(x+1460,z+451)/113,0,1)
 return hill42*hill42*(3-2*hill42)*29
}
const hamlet=[],banks=[],caps=[],people=[]
let snowPiles,lastDepth=-1,lastHour=8,bankClock=0
function roofCap(root,g,s,e,rise,top,d){
 mesh(root,g,snow,0,0,0)
 // A closed snow mantle with a rolled edge, animated after the static house is batched.
 let geo=new T.BoxGeometry(1,1,1,20,3,24),a=geo.attributes.position
 for(let i=0;i<a.count;i++){
 let u=a.getX(i)+.5,v=a.getZ(i),t=a.getY(i)+.5
 let r=(1-Math.pow(abs(2*v),10)*.34)*(1-.28*u**7)
 let x=(e+.1)*u
 a.setXYZ(i,s*x,top-rise*x-.5+t*(1.22+.075*sin(v*17+e)+.044*cos(u*15+v*7))*r,v*(d+1.51))
 }
 if(s<0){let ix=geo.index.array;for(let i=0;i<ix.length;i+=3){let v=ix[i];ix[i]=ix[i+1];ix[i+1]=v}}
 geo.computeVertexNormals()
 let cap=mesh(root,geo,new T.MeshStandardMaterial({color:0xeef6ff,transparent:true}),0,0,0)
 caps.push(cap)
}
function buildInn(){
 for(let s of [-1,1])for(let j of [-1,0,1]){
 let x=INX+j*10,z=INZ+s*8
 house(x,z,s>0?PI:0,j===0?8:6.5,j===0?5.7:4.6,6,72+3*j)
 }
 for(let x of [-13,-5,5,13])lantern(INX+x,INZ-3.1)
 marker(scene,'松烟客栈 · 新村',INX,3.8,INZ-4,5)
 marker(scene,'今日委托',OX+1,2.7,OZ+8,2.7)
}
function villageLife(){
 let rand=rng(412),add=(x,z,r,d,h)=>banks.push({x,z,y:height(x,z)-.12,r,d,h,melt:0})
 for(let {x,z,w,d,angle} of models){
 for(let j of [-1,1])for(let i=-5;i<=5;i++){
 let a=j*(w*.5+.45),b=i*d*.105
 add(x+a*cos(angle)+b*sin(angle),z+b*cos(angle)-a*sin(angle),1.07+rand()*.55,1.2,1.05+rand()*.88)
 if(abs(i)>1){
 a=i*w*.108;b=j*(d*.5+.45)
 add(x+a*cos(angle)+b*sin(angle),z+b*cos(angle)-a*sin(angle),1.18,.93,.83+rand()*.57)
 }
 }}
 for(let [x,z] of snowEdges) add(x,z,1.8,1.4,1.05+rand()*.76)
 for(let x=-15;x<=15;x+=.92)if(abs(x%10)>1.7)for(let s of [-1,1])add(INX+x,INZ+s*3.6,1.55,1.1,1.4+rand()*.43)
 let driftGeo=new T.SphereGeometry(1,12,8),v=driftGeo.attributes.position
 for(let i=0;i<v.count;i++){
 let x=v.getX(i),z=v.getZ(i),y=v.getY(i)
 v.setXYZ(i,x+.095*y,y*(1+.059*sin(x*7+z*3))*(1+.34*(1-y*y)),z-.085*y)
 }
 driftGeo.computeVertexNormals()
 snowPiles=new T.InstancedMesh(driftGeo,new T.MeshStandardMaterial({color:0xe2efff}),banks.length)
 snowPiles.receiveShadow=true;snowPiles.castShadow=true;snowPiles.frustumCulled=false;scene.add(snowPiles)
 updateBanks(0)
 // Each loop follows an open pedestrian lane. Villagers shelter under the eaves.
 for(let [id,name,points] of [
 ['bunny','阿棉',[[2.45,8],[1,1],[1,-3],[2.45,8]]],
 ['fox','小栗',[[5,-3],[5,2],[5,7],[5,-3]]],
 ['puppy','阿松',[[30,-35],[39,-32],[52,-32],[30,-35]]]
 ]){
 points=points.map(([x,z])=>id==='puppy'?[INX+(x-30)*.51,INZ+(z+35)*.72]:[OX+x,OZ+z]);let n={id,name,x:points[0][0],z:points[0][1],phase:people.length*2,h:1.66,speed:0,stride:0,points,last:0,walk(t,n){
 let h=climate.hour,goal=climate.snow>.62||h<7||h>=20?0:h<11?0:h<16?1:h<18?2:3
 let [u,v]=points[goal],dx=u-n.x,dz=v-n.z,d=hypot(dx,dz),dt=min(.1,t-n.last);n.last=t
 n.dir=atan2(dx,dz);n.speed=d>.05?1.56:0
 let step=min(d,dt*n.speed);n.stride+=step*4;n.x+=sin(n.dir)*step;n.z+=cos(n.dir)*step;n.y=height(n.x,n.z)+.06
 }}
 people.push(n);locals.push(villager(scene,n))
 }
}
const bankDummy=new T.Object3D()
function updateBanks(dt){
 let depth=climate.cover,dirty=abs(lastDepth-depth)>.012
 for(let e of elements)if(e.k==='f'&&e.t<2)for(let b of banks)if(hypot(e.x-b.x,e.z-b.z)<max(3,e.r)){b.melt=1;dirty=true}
 if(!dirty&&!banks.some(b=>b.melt>0))return
 lastDepth=depth
 for(let [i,b] of banks.entries()){
 b.melt=max(0,b.melt-dt*(.012+climate.snow*.04))
 let f=(.26+.74*depth)*(1-.91*b.melt)
 bankDummy.position.set(b.x,b.y,b.z);bankDummy.scale.set(b.r*(.7+.3*f),b.h*f,b.d*(.7+.3*f));bankDummy.updateMatrix();snowPiles.setMatrixAt(i,bankDummy.matrix)
 }
 snowPiles.instanceMatrix.needsUpdate=true
 for(let cap of caps)cap.position.y=-.37+.79*depth
}
function powderSpeed(){
 if(climate.cover<.23||p.x>64)return 1
 for(let b of banks)if(abs(b.x-p.x)<2.2&&abs(b.z-p.z)<1.6&&((p.x-b.x)/b.r)**2+((p.z-b.z)/b.d)**2<.87)return 1-.41*climate.cover*(1-b.melt)
 return 1
}
function openShop(){return climate.hour>=7&&climate.hour<21}
function nextMorning(){
 progress.day++;progress.errand=null;lastHour=climate.hour;nav=dispatch;save();toast('第 '+progress.day+' 天 · 阿棉在家门口留了新委托')
}
function lifeTick(dt){
 if(climate.hour<lastHour-1)nextMorning()
 lastHour=climate.hour
 if((bankClock+=dt)>.17){updateBanks(bankClock);bankClock=0}
 snowPiles.visible=p.x<125
}
const errands=[
 ['给新村送奶茶',sites[0],'领取保温壶',inn,12],
 ['客栈寄来的包裹',inn,'取山货包裹',sites[2],15],
 ['雪场的失物',stops[15],'取回雪镜',inn,18],
 ['风雪备炭',sites[2],'装一袋木炭',inn,22]
]
function order(){return errands[progress.errand?.id??(climate.snow>.58?3:(progress.day-1)%3)]}
function journal(){
 let [name,src,verb,dest,fee]=order(),q=progress.errand
 return '　·　'+(q?.done?'已交付 '+name+' · 累计 '+progress.delivered+' 单':!q?'家门口接单 · '+name:name+' · '+(q.loaded?'送至'+dest[2]:src[2]+verb)+' · '+fee+' 雪币')
}
function dailyOffer(offer){
 let q=progress.errand,[name,src,verb,dest,fee]=order()
 if(D(...dispatch)<2.35)offer('E 今日委托'+journal(),()=>{
 if(q?.done){nav=destinations[28];return toast('今天辛苦了，回家睡一觉吧')}
 if(!q)progress.errand={id:errands.indexOf(order()),loaded:false}
 nav=q?.loaded?dest:src;save();toast(journal())
 })
 if(q&&!q.done){
 let spot=q.loaded?dest:src
 if(D(...spot)<3.3){
 if(!openShop()&&spot!==stops[15])offer('07–21 时接待 · N 切换时段',()=>toast('天亮再来，过夜委托会更新'))
 else offer('E '+(q.loaded?'交付 · '+fee+' 雪币':verb),()=>{
 if(q.loaded){progress.money+=fee;progress.delivered++;q.done=true;nav=destinations[28];toast('收到 '+fee+' 雪币 · 明天见')}
 else{q.loaded=true;nav=dest;toast(verb+' · 送往'+dest[2])}save()
 })
 }}
 if(D(...inn)<3.1)offer('E 松烟客栈 · 打听消息',()=>toast(climate.snow>.58?'阿松：雪堵了巷子，用 F 融开雪墙。':'阿松：山脊上站选左边，沿禾木道滑回林线。'))
 for(let n of people)if(D(n.x,n.z)<1.9&&D(...sites[0])>4&&D(...sites[2])>3.2)offer('E 和'+n.name+'说话',()=>toast(n.name+' · '+(climate.snow>.58?'下大雪了，去屋檐下避一避。':climate.hour>=20?'明天早上七点开店。':journal())))
}
