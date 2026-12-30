// Non-racing hillside. Terrain rendering and contact queries share drift().
const wildObjects=[],wildEffects=[]
function drift(x,z){
 if(x>=200||x<=66||abs(z-6)>=20)return 0
 return min(1,(200-x)/15,(x-66)/12,(20-abs(z-6))/5)*(.88*sin(.16*x+.23*z)+.58*cos(.13*x-.3*z))
}
function buildWild(){
 const f=new Form,random=rng(648)
 let src=new Form;src.stick([0,-.2,0],[0,5,0],.17,0x572912,.21);spruce(src,6.7,1)
 let tree=src.mesh(null),pts=[]
 for(let j=0;j<58;j++){
 let x=72+random()*106,z=6+(j%2?1:-1)*(16.8+random()*2.6)
 walls.push({x,z,w:.38,d:.38,angle:0,kind:'tree',top:height(x,z)+6})
 pts.push([x,z,.64+random()*.97])
 }
 for(let [x,z,r] of [[151,6,1.5],[144,-5,.65],[135,13,1.3],[126,1,.79],[119,18,.6],[111,7,1.56],[103,-4,.8],[94,13,.68],[85,3,1.05],[80,18,1.2]]){
 let y=height(x,z),tree=r<1
 if(tree)pts.push([x,z,1.06])
 else{f.rock(x,y+.38,z,r,1.2,r,0x364966,.4);f.rock(x,y+1.05,z,r,.59,r,snow,.25)}
 wildObjects.push({x,z,r,high:tree?6:1.74})
 walls.push({x,z,w:r,d:r,angle:0,kind:tree?"tree":"rock",top:y+(tree?6:1.54)})
 }
 let inst=new T.InstancedMesh(tree.geometry,tree.material,pts.length)
 pts.forEach(([x,z,k],i)=>{let m=new T.Object3D;m.position.set(x,height(x,z),z);m.scale.setScalar(k);m.rotation.y=random()*6;m.updateMatrix();inst.setMatrixAt(i,m.matrix)})
 inst.castShadow=inst.receiveShadow=true;scene.add(inst);f.mesh(scene)
 marker(scene,'风隙谷 · 野雪',174,height(174,6)+2,1,3)
 marker(scene,'林线驿站',65,3,6,3)
}
function clearWild(){for(let fx of wildEffects)discard(fx.root);wildEffects.length=0}
function wildStart(){
 startRun(true);let q=contest;q.path=upper?[]:[0];q.speed=6
 Object.assign(q,{wild:true,cd:{},lastX:p.x,lastZ:p.z,collisions:0,flights:0,wind:0,peak:0,bonus:0,kills:0,startX:p.x})
 footer.textContent='A / D 换刃　W 收身　S 制动　空格 跳　K 翻转抓板　J 挥刃　B 下板'
}
function wildCast(k){
 let q=contest;if(q.cd[k]>now)return
 if(k==='f'&&caveGate60(q)){
  q.cave=true;q.cd.f=now+2.6;chime('f');toast('雪门已融 · 驶入蓝冰暗道')
 }else if(k==='u'){q.wind=1.55;if(!q.air&&!q.bonus){q.air=.01;q.up=3.7*q.stats.jump}else if(q.air)q.up=max(0,q.up)+2.3;q.cd.u=now+3.3;chime('u');return}
 let distance=limit(q.speed*.74+5,7,14),x=p.x-distance*cos(q.heading),z=p.z+distance*sin(q.heading)
 if(p.x>468&&p.x<525&&q.path[2]===1&&k==='r'){
 q.bridge=true;q.speed=max(7,q.speed);q.cd.r=now+3
 let root=group(scene),f=new Form
 for(let i=0;i<10;i++){let X=460+i;f.box(X,hill(X)+.06,spine(X)+27,1.1,.27,22,0x69e6ff)}
 f.mesh(root).userData.dispose=true;wildEffects.push({root,k:'bridge',life:24,x:465,z:6,yaw:0});chime('r');return}
 if(x<69||q.air>.2)return
 q.cd[k]=now+(k==='r'?3:2.6);chime(k)
 let root=group(scene),fx={x,z,k,root,life:7,yaw:q.heading};wildEffects.push(fx)
 let f=new Form
 for(let i=0;i<18;i++){
 let t=i/17,l=(t-.5)*(k==='r'?5:11),cx=x-l*cos(q.heading),cz=z+l*sin(q.heading)
 for(let j=-4;j<=4;j++){
 let a=cx+j*.56*sin(q.heading),b=cz+j*.56*cos(q.heading)
 if(k==='r'){
 let h=.15+2.15*t*t;f.box(a,height(a,b)+h/2-.08,b,.62,h,.6,abs(j)===4?0xcfffff:0x47b6eb,q.heading)
 }else{
 f.box(a,height(a,b)-.103,b,.7,.29,.64,abs(j)===4?0xff9e35:0x405b6d,q.heading)
 }}
 }
 let mat=new T.MeshStandardMaterial({vertexColors:true,emissive:k==='r'?0x144668:0x351600})
 f.mesh(root,mat).userData.dispose=true
 for(let j=-1;j<=1;j+=2)glow(root,x,height(x,z)+1,z+j*2,3,k==='r'?0x4cffff:0xff630e,.89)
}
function wildHUD(){
 let q=contest
 let segment=sector(p.x)
 let prompt=q.path.length<=segment?'A 左 · '+branches[segment][1]+'　D 右 · '+branches[segment][0]:''
 let trail=q.cave&&p.x<910&&p.x>580?'蓝冰暗道':q.path[segment]?branches[segment][+(q.path[segment]>0)]:districts[segment]
 $('race').innerHTML='<strong>'+Math.round(q.speed*3.6)+'</strong> km/h　'+trail+' · '+Math.ceil(p.x-65)+' m　特技 '+q.style+' · 击退 '+q.kills+'<br>'+[['r','冰台'],['u','风翼'],['f','融雪']].map(([k,n])=>(isTouch?'':k.toUpperCase()+' ')+(q.cd[k]>now?(q.cd[k]-now).toFixed(1):n)).join('　')+(q.chase?'　<b>雪崩 '+Math.ceil(q.chase)+' m</b>':'')
 return prompt||dangerHint60(q)||(q.bump>now?'撞击减速 · 换刃绕行':q.air>.1?'腾空 '+q.air.toFixed(1)+' 米'+(q.wind?' · 风翼':''):q.surface||'绕开岩石 · 自由选线')
}
function rideWild(q,dt){
 for(let i=wildEffects.length-1;i>=0;i--){
 let a=wildEffects[i];a.life-=dt
 if(a.life<=0){discard(a.root);wildEffects.splice(i,1)}}
 for(let left=dt;left>1e-6;left-=1/120){
 let h=min(left,1/120),x=p.x,z=p.z,s=height(x,z),theta=x>200?Math.atan((x>1900?.69:.19)+.0351*cos((x-200)*.027)):Math.atan((height(x+.1,z)-height(x-.1,z))*5)
 q.t+=h;q.land*=Math.exp(-9*h);q.wind=max(0,q.wind-h)
 let ramp=0,wet=false
 for(let a of wildEffects){
 let l=(a.x-x)*cos(a.yaw)+(z-a.z)*sin(a.yaw),side=(x-a.x)*sin(a.yaw)+(z-a.z)*cos(a.yaw)
 if(abs(side)>2.54)continue
 if(a.k==='f'&&abs(l)<5.6)wet=true
 if(a.k==='r'&&abs(l)<2.55)ramp=max(ramp,2.15*((l+2.55)/5.1)**2)
 }
 if(q.bonus>1.4&&!ramp&&!q.air){q.air=.01;q.up=(3.1+q.speed*.23)*q.stats.jump;q.flights++;q.air+=q.bonus}
 q.bonus=q.air?0:ramp
 let turn=+keys.has('a')-keys.has('d')
 q.edge+=(turn-q.edge)*h*7*q.stats.grip
 q.heading+=(q.edge*1.02-q.heading)*h*(q.air?1.7:5)
 q.brake+=(+keys.has('s')-q.brake)*h*8;q.tuck+=(+keys.has('w')-q.tuck)*h*6
 if(x<200&&!keys.has('s')&&!q.air)q.speed=max(4,q.speed);let deep=x>200?q.path.at(-1)>0:abs(z-6)>8||climate.cover>.63
 q.surface=wet?'融雪 · 湿岩减速':ramp?'冰台':q.wind?'风翼推进':deep?'深粉雪':'松雪'
 if(!q.air){
 let friction=x<200&&q.path?.length?.018:wet?.32:ramp?.015:deep?.073+.014*climate.cover:.04
 q.speed=limit(q.speed+h*(9.81*(sin(theta)*cos(q.heading)-friction-.79*q.brake*q.stats.grip)-(.009-.003*q.tuck)*(q.speed/q.stats.speed)**2+(q.wind?6:0)),0,23*q.stats.speed)
 if(keys.has(' '))q.charge=min(1,q.charge+2*h)
 else if(q.charge){q.air=.01;q.up=(2.8+q.charge*3.7)*q.stats.jump;q.charge=0}
 }else if(q.wind)q.speed=min(23*q.stats.speed,q.speed+4*h)
 let grade=1
 if(x>200&&q.path[sector(x)]<0){
 let dz=(spine(x+.5)-forkSize(x+.5))-(spine(x-.5)-forkSize(x-.5))
 grade=1/hypot(1,dz*cos(theta))
 }
 p.x-=q.speed*cos(theta)*cos(q.heading)*grade*h;p.z+=q.speed*sin(q.heading)*h
 if(q.air){
 q.up-=h*(q.wind?4.2:9.81);q.air+=h*q.up
 if(q.air<=0){q.land=1;q.air=0;q.speed*=.97;landTrick60(q);chime('land')}
 q.peak=max(q.peak,q.air)}
 if(p.x>200)descent(q,h);else if(abs(p.z-6)>15.6){let side=Math.sign(p.z-6);p.z=6+side*15.6;q.heading=-side*.4;q.speed*=.86}
 for(let a of wildObjects)if(D(a.x,a.z)<a.r+.32&&q.air+q.bonus<a.high){
 let dir=Math.sign(p.z-a.z)||1
 p.z=a.z+dir*(a.r+.38);q.heading=dir*.59;q.speed*=.34;q.collisions++;q.bump=now+.7;chime('land')
 }
 q.slope=theta-.52*q.bonus
 }
 board.position.set(p.x,(q.bridge&&trench(p.x,p.z)?hill(p.x)+.25:height(p.x,p.z))+.12+abs(q.edge)*.12+q.air+q.bonus,p.z)
 board.rotation.set(0,-A+q.heading+.92*q.brake,q.slope,'ZXY');board.rotateZ(-q.edge*.49)
 angle=A-q.heading*.18;pitch=.62+.32*limit((p.x-1900)/70,0,1);zoom=16+q.speed*.24;p.face=-A+q.heading;p.vx=p.vz=0
 poseTrick60(q);skiDanger60(q,dt)
 if(q.wind){
 if(!q.wings){
 q.wings=group(scene);wildEffects.push({k:'w',x:999,z:0,yaw:0,root:q.wings,life:9999})
 let f=new Form
 for(let d of [-1,1])for(let j=0;j<6;j++)f.stick([0,1,0],[1.3+j*.16,1.42-.09*j,d*(2.4-j*.22)],.105,0x7ffaff,.04,5)
 f.mesh(q.wings,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.74})).userData.dispose=true}
 q.wings.position.copy(board.position);q.wings.rotation.y=q.heading;q.wings.visible=true
 }else if(q.wings)q.wings.visible=false
 if(p.x<=65){
 let hidden=q.path[2]>0;homeward=false
 let xp=Math.floor((q.startX-65)/100)+q.kills*5+min(20,Math.floor(q.style/50))+(q.escaped?15:0)
 let crystals=q.kills+(q.escaped?1:0)
 progress.lastRun={lift:upper?1:2,time:q.t,path:q.path,style:q.style,kills:q.kills,cave:!!q.cave,escaped:!!q.escaped}
 progress.crystals=(progress.crystals||0)+crystals
 awardXP(xp);save();stopRun()
 toast((hidden?'霜角谷 · 北行遇雪兽':'林线驿站')+' · 特技 '+q.style+' · 雪晶 +'+crystals+' · 经验 +'+xp)
 pitch=.69;zoom=24;angle=0;nav=hidden?[0,-59,'霜角领地']:stops[2];p.vx=p.vz=0}
}
