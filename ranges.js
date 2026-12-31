// Guide-based, compressed ski network. Stations share a lower run.
const districts=['净泉谷','双索山脊','林线'],branches=[['可可托海缓线','吉克普林道'],['喀纳斯道','禾木道'],['青格里谷','霜角隐谷']]
let upper=true
const sectors=[],lines=atlas42.lines
let lift=null,choice=2,service=2,leg=0,homeward=false,cabin,beastSeen=false
function sector(x){return limit(Math.floor((2750-x)/850),0,2)}
function phaseAt(x){return PI*(x-200)/850}
function turns(x){let a=phaseAt(x);return x>1900?sin(a)**2*16*sin(17*a):x>1050?sin(a)**2*11*sin(9*a):0}
function spine(x){let a=phaseAt(x);return 6+sin(a)**2*(x>1900?9:x>1050?18:30)*sin(3*a)+turns(x)}
function forkSize(x){return (x>1900?52:32)*min(1,sin(phaseAt(x))**2*4)-turns(x)}
function trench(x,z){return x>461&&x<468&&z>spine(x)+16&&z<spine(x)+40}
function relief(x,z){
 if(x<=200)return 0
 let d=abs(z-spine(x)),r=forkSize(x),edge=max(0,d-r-14)
 const ridge=x<910&&x>580?min(max(0,r-12-d),max(0,abs(z-caveLine60(x))-10)):max(0,r-12-d)
 return min(1,(x-200)/36)*(ridge*(.86+.14*cos(x*.12))+edge*(.59+.23*sin(.066*x)+.13*cos(z*.37))+.56*sin(.048*x+.11*z)+.37*sin(.095*x-.08*z)-(trench(x,z)?6:0))
}
function buildRange(){
 const src=new Form; spruce(src,8,2);src.stick([0,0,0],[0,5,0],.2,0x54312b,.5)
 const tree=src.mesh(null),random=rng(722),dummy=new T.Object3D(),ground=snowMat();ground.vertexColors=false
 snowRender.surface(ground,'ground')
 buildIceCave60()
 for(let i=0;i<27;i++){
 let start=200+i*100,root=group(scene),g=new T.PlaneGeometry(100,240,100,120).rotateX(-A),a=g.attributes.position
 for(let j=0;j<a.count;j++){
 let x=start+50+a.getX(j),z=a.getZ(j)
 a.setXYZ(j,x,height(x,z)-.066,z)}
 g.computeVertexNormals()
 let tile=new T.Mesh(g,ground);tile.receiveShadow=true;root.add(tile)
 let trees=new T.InstancedMesh(tree.geometry,tree.material,86)
 for(let j=0;j<(i>16?0:i>8?9:62);j++){
 let x=start+random()*100,w=forkSize(x),z=spine(x)+(j%2?-1:1)*(j%4<2&&w>20?random()*6:w+14+random()*33)
 if(x>580&&x<910&&abs(z-caveLine60(x))<12)z=spine(x)-14
 walls.push({x,z,w:.37,d:.37,angle:0,kind:'tree',top:height(x,z)+6})
 dummy.position.set(x,height(x,z)-.3,z);dummy.rotation.y=random()*6;dummy.scale.setScalar(.55+random()*1.15);dummy.updateMatrix();trees.setMatrixAt(j,dummy.matrix)}
 trees.count=i>16?0:i>8?9:62;trees.castShadow=true;root.add(trees)
 let rail=new Form
 for(let j=0;j<14;j++){
 let x=start+j*7,z=spine(x)+(j%2?1:-1)*(forkSize(x)+17+5*cos(j*17)),y=height(x,z)
 let h=i<6?4+j%5:i<12?2+j%3:1.5
 walls.push({x,z,w:1.52,d:1.52,angle:0,kind:'rock',top:y+h*.91})
 rail.rock(x,y+h*.29,z,3,h,3,i<6?0x478bb3:i<12?0x765759:0x384e61,j)
 rail.rock(x,y+h*.79,z,3,h*.35,2.8,snow,j)
 }
 for(let x=start;x<start+100;x+=10){
 let w=forkSize(x)
 for(let sign of [-1,1]){
 let z=spine(x)+sign*(w+11),y=height(x,z)
 rail.box(x,y+.86,z,.13,1.86,.13,0x425671).box(x,y+1.6,z,.16,.48,.18,sign>0?0x158692:0xda5730)
 }}
 rail.mesh(root);sectors.push({root,x:start+50});root.visible=false
 }
 for(let i=0;i<3;i++){
 let x=2710-i*850
 marker(scene,'A '+branches[i][1]+'   ◆   '+branches[i][0]+' D',x,height(x,6)+4,6,10).userData.course=true
 }
 marker(scene,'断崖  ·  R 架冰台',494,height(494,spine(494)+27)+4,spine(494)+27,7).userData.course=true
 marker(scene,'1 索 · 云霄峰　↓ 958 m',2743,height(2743,6)+4,6,9);marker(scene,'2 / 3 索 · 山脊上站',1893,height(1893,6)+4,6,8)
 marker(scene,'我的木屋',OX-7,5.1,OZ+8,3.1)
 marker(scene,'霜角领地',0,4,-58,4)
 buildInn()
 cabin=group(scene);let c=new Form
 c.box(0,1,0,3,2,2.4,0x157780).box(0,2.32,0,3.08,.73,2.42,0x244565).box(0,2.8,0,3.16,.2,2.56,snow)
 c.mesh(cabin);cabin.visible=false
}
function mountLift(){
 if(ride||contest||lift)return
 lift={end:upper?2750:1900,start:p.x,z:p.z,t:0};keys.clear();p.action=null;nav=null;look=false;zoom=26;pitch=.42;angle=-A
}
function mountainTick(dt){
 if(lift){
 let u=min(1,(lift.t+=dt)/25)
 p.x=lift.start+(lift.end-lift.start)*u;p.z=lift.z+(6-lift.z)*min(1,u*16);p.vx=p.vz=0
 cabin.visible=true;cabin.position.set(p.x,height(p.x,p.z)+sin(PI*u)*17,p.z)
 if(u>=1){lift=null;cabin.visible=false;wildStart()}
 }
 for(let a of sectors)a.root.visible=abs(a.x-p.x)<355
 if(!ride&&!contest&&!lift&&!battle&&D(0,-65)<20&&!beastSeen){
 beastSeen=true;toast('发现霜角领地 · 靠近雪兽按 E 挑战，沿西侧河岸绕行')
 }
 if(!battle&&guardian){
 guardian.root.visible=D(0,-65)<55
 if(guardian.root.visible)guardian.update({x:0,z:-67,hp:1080,stun:0,flash:0,air:0,vx:0,vz:0,leap:0,wind:0,face:0},{...state,rings:[]},now,dt)
 }
}
function descent(q,h){
 let x=p.x,i=sector(x),u=2750-x-i*850
 if(u>46&&q.path.length===i){
 let sign=keys.has('a')?1:-1
 q.path.push(sign)
 }
 let sign=q.path[i]||0,w=forkSize(x),center=spine(x)+sign*w
 if(q.cave&&x<910&&x>580)center=caveLine60(x)
 if(!q.bridge&&x<524&&x>468&&sign>0){q.surface='断崖临近 · R 架冰台'}
 if(!q.bridge&&x<=468&&x>461&&sign>0&&!q.air&&q.bonus<1){
 p.x=468.05;q.speed=0;q.surface='断崖边缘 · R 凝结冰桥'
 }
 let limitZ=w>12?10.6:12
 if(q.cave&&x<910&&x>580)limitZ=8
 if(x>468&&x<487&&sign>0)limitZ=8
 if(q.oldCenter!=null)p.z+=center-q.oldCenter;q.oldCenter=center;let offset=p.z-center
 // On a mid-slope remount, ease back onto the line from the current position.
 p.z=center+offset+limit(limit(offset,-limitZ,limitZ)-offset,-9*h,9*h)
 if(abs(offset)>limitZ)q.heading*=.94
 if(x<236)p.z+=(6-p.z)*h*.98
}
function linesAt(i){return lines.map((a,j)=>a.includes(i)?j:-1).filter(j=>j>=0)}
function selected(i){return lines[choice].includes(i)?choice:linesAt(i)[0]}
function nextStop(){return lines[service][(leg+1)%lines[service].length]}
function disembark(){
 ride=queued=false;boardChoice=-1;relocate(...platform(station));nav=tripGoal;routeCache=null
 if(station===15){nav=[65,6,'吉克普林'];toast('吉克普林接驳 · 向东走至缆车标志')}
 else toast('到站 · '+stops[station][2])
}
