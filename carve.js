// Distance and speed in metres and m/s. Positive edge turns toward +Z.
function hill(x){if(x>200)return hill(200)+min(1700,x-200)*.19+max(0,x-1900)*.69+1.3*sin((x-200)*.027);const u=max(0,x-66);return .355*u+.9*sin(u*.105)+.42*sin(u*.19)}
function slope(x){return Math.atan((hill(x+.1)-hill(x-.1))*5)}
const gateX=i=>160-16*i,flags=[],flakes=[],grooves=[],skiRand=rng(331)
let snowIndex=0,sprayIndex=0
const footer=document.querySelector('footer'),normalHelp=footer.innerHTML
function buildSlope(){
 board=group(scene)
 for(let i=-7;i<=7;i++){
 let y=max(0,abs(i)-5)
 let plank=box(board,i===0?0xffd161:abs(i)>4?0xed4326:0x145884,0,.044*y*y,i*.16,.56-.043*y,.095,.19)
 plank.rotation.x=-Math.sign(i)*y*.265
 }
 for(let d of [-1,1]){
 box(board,0xffd173,d*.261,0,0,.036,.1,1.66)
 box(board,0x272236,0,.068,d*.36,.48,.105,.29)
 }
 board.visible=false
 let f=new Form
 for(let i=0;i<6;i++){
 let x=gateX(i),z=gates[i],pair=[]
 for(let d of [-1,1]){
 let o=group(scene,x,hill(x),z+d*2.35)
 cyl(o,metal,0,1.36,0,.055,2.78)
 let panel=box(o,new T.MeshStandardMaterial(),0,2.13,d*.49,.079,.78,1.03)
 box(o,snow,0,1.87,d*.49,.09,.08,1.03)
 pair.push(panel)
 }
 flags.push(pair)
 }
 resetFlags()
 for(let i=0;i<=28;i++)for(let d of [-1,1]){
 let x=66+i*4,z=-40+d*10.8,y=hill(x)
 f.box(x,y+.58,z,.11,1.21,.11,0x39455b).box(x,y+1.12,z,.16,.28,.16,0xff6133)
 if(i)beam(scene,metal,V(x-4,hill(x-4)+.85,z),V(x,y+.85,z),.046,.046)
 }
 f.mesh(scene)
 for(let d of [-1,1]){cyl(scene,oak,65,2,-40+d*6,.14,4)
 for(let i=0;i<6;i++)box(scene,(i+(d===1?1:0))%2?snow:metal,65,.046,-40+d*(i+.5),.47,.04,1)}
 box(scene,oak,65,4,-40,.25,.2,12.4)
 marker(scene,'终点',65,4.53,-40,3)
 marker(scene,'雪岭 · 109 m',174,hill(174)+2.8,-45,3.5)
 marker(scene,'缆站 · 上山',62,3.4,-40,4)
 for(let i=0;i<110;i++){
 let o=mesh(scene,ball,new T.MeshBasicMaterial({color:0xe8faff,transparent:true,depthWrite:false}),0,0,0)
 o.castShadow=false;o.visible=false;flakes.push(o)}
 for(let i=0;i<240;i++){
 let o=box(scene,new T.MeshBasicMaterial({color:0x6e91b5,transparent:true,depthWrite:false}),0,0,0,.17,.018,.95)
 o.visible=o.castShadow=false;grooves.push(o)}
}
function resetFlags(){flags.forEach((pair,i)=>pair.forEach(o=>o.material.color.set(i%2?0x066fe2:0xee3623)))}
function stopRun(){
 clearWild();hideSkiEffects60();contest=p.carve=null;board.visible=false;keys.clear();$('race').hidden=true;footer.innerHTML=normalHelp;document.body.classList.remove('ski')
}
function summit(){
 stopRun();resetFlags();for(let o of grooves)o.visible=false;p.action=null;nav=null;look=false
 relocate(174,-40);angle=A;pitch=.325;zoom=16;p.face=-A
 toast(progress.rent?'E 滑降 · S 控速 · 空格蓄力后松开起跳':'E 租板 5 雪币 · 再按 E 起滑')
}
function startRun(long=false){
 if(!long)summit();$('notice').hidden=true;board.visible=true;keys.clear()
 contest=p.carve={mount:board,speed:3,edge:0,heading:0,air:0,up:0,t:0,score:0,land:0,charge:0,brake:0,tuck:0,passed:[],lastX:p.x,lastZ:p.z,stats:gearStats(),style:0,grab:0,slope:slope(p.x)}
 $('race').hidden=false;document.body.classList.add('ski')
 footer.textContent='A / D 换刃　W 收身　S 横板制动　空格蓄力跳跃　K 翻转抓板　B 下板'
}
function skiHUD(){
 let q=contest
 $('race').innerHTML='<strong>'+Math.round(q.speed*3.6)+'</strong> km/h　'+q.t.toFixed(2)+' s　'+Math.ceil(max(0,p.x-65))+' m<br>'+gates.map((_,i)=>'<em style="color:'+(q.passed[i]?'#71ffc7':q.passed[i]===false?'#ff825f':'#819ba8')+'">'+(i<q.passed.length?q.passed[i]?'◆':'×':'◇')+'</em>').join('')
 return q.surface+'　'+(q.air>0?'腾空 '+q.air.toFixed(1)+' m':q.charge>.02?'蓄力 '+Math.round(q.charge*100)+'%':q.brake>.35?'横板制动':abs(q.edge)>.18?(q.edge>0?'左转':'右转')+' '+Math.round(abs(q.edge)*27.5)+'°':p.x<=65+q.speed*1.2?'终点缓冲区':'顺坡')+'　旗门 '+q.score+'/6 · 特技 '+q.style
}
function ski(dt){
 if(!contest)return
 let q=contest
 if(q.wild){rideWild(q,dt);return}
 for(let left=dt;left>1e-7;left-=1/120){
 let h=min(left,1/120),oldX=p.x,oldZ=p.z,theta=slope(p.x),input=+keys.has('a')-keys.has('d')
 q.t+=h;q.land*=Math.exp(-h*9)
 let powder=limit(max(0,abs(p.z+40)-5)/3+.46*climate.cover+.16*climate.snow,0,1)
 q.surface=powder>.56?'深粉雪':powder>.22?'新雪':'压雪'
 if(p.x<=65+q.speed*1.2)q.charge=0
 if(!q.air){
 q.brake+=(+keys.has('s')-q.brake)*(1-Math.exp(-h*9))
 q.tuck+=(+keys.has('w')-q.tuck)*(1-Math.exp(-h*7))
 q.edge+=(input-q.edge)*(1-Math.exp(-h*8*q.stats.grip))
 let bend=q.edge*(.8-.2*powder)*(1-.6*q.brake)
 q.heading+=(bend-q.heading)*(1-Math.exp(-h*6.2))
 let drag=(.013-.006*q.tuck)*(q.speed/q.stats.speed)**2,mu=.039+.112*powder+.046*abs(q.edge)+.74*q.brake*q.stats.grip
 q.speed=max(0,q.speed+h*(9.81*(sin(theta)*cos(q.heading)-mu*cos(theta))-drag))
 if(keys.has(' ')&&p.x>65+q.speed*1.2)q.charge=min(1,q.charge+1.9*h)
 else if(q.charge>0&&p.x>65+q.speed*1.2){q.up=(2.3+q.charge*3.4)*q.stats.jump;q.air=.001;q.charge=0}
 }
 p.x-=q.speed*cos(theta)*cos(q.heading)*h;p.z+=q.speed*sin(q.heading)*h
 if(abs(p.z+40)>10){let side=Math.sign(p.z+40);p.z=-40+10*side;if(q.heading*side>0){q.heading=-side*.22;q.speed*=.72;q.edge=0}}
 if(q.air){q.up-=9.81*h;q.air+=q.up*h
 if(q.air<=0){q.air=0;q.land=1;q.speed*=.975;landTrick60(q)}}
 let i=q.passed.length
 if(i<6&&p.x<=gateX(i)){
 let z=oldZ+(p.z-oldZ)*(oldX-gateX(i))/(oldX-p.x||1),ok=abs(z-gates[i])<2.35
 q.passed.push(ok);if(ok)q.score++
 for(let flag of flags[i])flag.material.color.set(ok?0x20ff9e:0x746879)
 }
 }
 q.slope=slope(p.x);p.face=-A+q.heading;p.vx=p.vz=0
 board.position.set(p.x,hill(p.x)+.049+abs(q.edge)*.121+q.air,p.z)
 board.rotation.set(0,-A+q.heading+.98*q.brake,q.slope,'ZXY');board.rotateZ(-q.edge*.48)
 poseTrick60(q)
 angle=A-q.heading*.12;pitch=.168+q.slope*.64;zoom=15.4+q.speed*.23
 if(p.x<=65){
 p.z=limit(p.z,-49,-31);let reward=q.score*2+Math.floor(q.style/150)
 progress.money+=reward;progress.best=max(progress.best,q.score)
 if(q.score===6)progress.perfect=min(progress.perfect||999,q.t)
 awardXP(q.score*2+Math.min(8,Math.floor(q.style/50)))
 save();stopRun();pitch=.57;angle=A;zoom=17
 toast('滑降 '+q.t.toFixed(2)+' 秒 · '+q.score+'/6 · 特技 '+q.style+' · +'+reward+' 雪币')
 }}
function snowFX(dt){
 let q=contest
 if(q&&!q.air&&q.speed>.5){
 let dist=hypot(p.x-q.lastX,p.z-q.lastZ)
 if(dist>.32){
 let o=grooves[snowIndex++%grooves.length],x=(q.lastX+p.x)/2
 o.position.set(x,height(x,(p.z+q.lastZ)/2)-.028,(p.z+q.lastZ)/2)
 o.rotation.set(0,-A+q.heading,slope(x),'ZXY');o.scale.set(.15+q.brake*.36,.025,dist/Math.cos(slope(x))+.02)
 o.material.opacity=.52;o.visible=true;q.lastX=p.x;q.lastZ=p.z}
 let force=abs(q.edge)+q.brake+q.land
 for(let i=0;i<dt*q.speed*(1+force*12);i++){
 let o=flakes[sprayIndex++%flakes.length];o.visible=true;o.position.copy(board.position)
 o.userData={life:.48,vy:1+skiRand()*(1+force*2),vz:(skiRand()-.5)*2-q.edge*3}
 o.scale.setScalar(.022+.062*skiRand())
 }}
 else if(q){q.lastX=p.x;q.lastZ=p.z}
 for(let o of flakes)if(o.visible){
 let v=o.userData;v.life-=dt;v.vy-=dt*10;o.position.y+=dt*v.vy;o.position.z+=dt*v.vz
 o.material.opacity=max(0,v.life*2);if(v.life<0)o.visible=false}
 for(let o of grooves)if(o.visible){o.material.opacity-=dt*(.008+.032*climate.snow);if(o.material.opacity<0)o.visible=false}
}
