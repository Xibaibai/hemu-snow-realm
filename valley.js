const $=id=>document.getElementById(id),limit=(v,l,h)=>Math.min(h,Math.max(l,v)),D=(x,z)=>hypot(x-p.x,z-p.z)
const OX=-1320,OZ=-115,INX=-951,INZ=-759
const practiceStart61=[OX-10,OZ+18.94]
function startPracticeReset62(){
 leaveBoard60();cancelCharge();clearElements();clearWaves()
 keys.clear();nav=tripGoal=routeCache=shopTarget=null;homeward=look=false
 p.action=null;cool=0
}
function startPractice61(){
 if(ride||lift||contest||battle||practice)return
 startPracticeReset62()
 angle=0;pitch=.49;zoom=12;p.face=PI
 relocate(...practiceStart61)
 controller61.place()
 toast(isTouch?'翻过围栏，沿木箱爬上屋顶':'E 翻过围栏，沿木箱爬上屋顶')
}
const centerShop=(x,z,name)=>[OX+x,OZ+z,name]
const stops=atlas42.stops
const crossings=atlas42.roads.filter(a=>a.name?.endsWith('桥')).map(a=>{let [[x,z],[u,v]]=a.path;return [(x+u)*.5,(z+v)*.5,a.name,atan2(u-x,v-z),hypot(x-u,z-v)]})
const sites=[centerShop(0,-4.5,'奶茶铺'),centerShop(-4.6,-3.6,'雪具店'),centerShop(5.3,-3.4,'山货铺'),[-1460,-451,'哈登观景台'],crossings[1].slice(0,3),crossings[0].slice(0,3),[174,-40,'雪道起点'],[62,-40,'雪场缆站'],[-1470,-251,'河西桦林']]
const totems=[[-1469,-227],[-1470,-243],[-1470,-257],[-1459,-270],[-1476,-262],[-951,-745],[-950,-765],[-950,-751]]
function height(x,z){return hill(x)+drift(x,z)+relief(x,z)+terrace(x,z)}
function floorAt(x,z){
 if(nearBridge(x,z))return height(x,z)+.31
 if(magicIce(x,z))return .12
 if(naturalIce?.solid(x,z))return naturalIce.surfaceY(x,z)
 let d=waterDepth(x,z)
 return d>.035?max(WATER_Y+nature.rise-d+.04,WATER_Y+nature.rise-.56):height(x,z)+.12+limit(nature.sample(x,z).depth-.025,0,.13)
}
let bus,ride=false,queued=false,station=14,rest=4,travel=0,points=[],board,contest=null,aboardAt=-10,toastEnd=0,nav=null,action,look=false,streetButtonLook=false,worldSky,riverWater,spindrift
let progress={day:1,errand:null,delivered:0,money:8,tea:0,rent:false,fruit:[],best:0,visits:[],sale:0,hat:false,book:[],riverQuest:null}
const saveKey='hemu.between.2'
let saveWarning='',badSave=null
try{
 let raw=localStorage.getItem(saveKey),data=raw?JSON.parse(raw):{}
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('invalid save')
 // Keep optional fields from earlier versions while checking the fields used by the game.
 for(let [k,v] of Object.entries(data)){
  if(['__proto__','constructor','prototype'].includes(k))continue
  let valid=true
  if(['day','delivered','money','tea','best','sale','crystals','perfect'].includes(k))valid=Number.isFinite(v)&&v>=0
  if(k==='day')valid=valid&&v>=1&&Number.isInteger(v)
  if(k==='tea')valid=valid&&Number.isInteger(v)&&v<=2
  if(['rent','hat','cup','crown'].includes(k))valid=typeof v==='boolean'
  if(['fruit','visits','book'].includes(k))valid=Array.isArray(v)&&v.every(n=>Number.isInteger(n)&&n>=0)
  if(k==='errand')valid=v===null||typeof v==='object'&&Number.isInteger(v.id)&&v.id>=0&&v.id<4
  if(k==='lastRun')valid=v===null||typeof v==='object'&&Number.isFinite(v.time)&&v.time>=0
  if(k==='riverQuest')valid=v===null||Number.isInteger(v)&&v>=0&&v<=4
  if(valid)progress[k]=v;else saveWarning='部分存档数据无效，已使用默认值'
 }
}catch{saveWarning='存档读取失败，已使用默认进度';try{badSave=localStorage.getItem(saveKey)}catch{}}
progress.warm=0
function save(){if(practice)return;try{
 if(badSave!==null){localStorage.setItem(saveKey+'.recovery',badSave);badSave=null}
 localStorage.setItem(saveKey,JSON.stringify(progress))
 }catch{if(typeof toast==='function')toast('存档保存失败，请检查浏览器存储权限')}
}
function toast(s){$('notice').textContent=s;toastEnd=now+3.4;$('notice').hidden=false}
const signs=[]
function marker(parent,s,x,y,z,size=3,color='#154559'){
 const el=document.createElement('canvas');el.width=512;el.height=112;let ctx=el.getContext('2d')
 ctx.fillStyle=color;ctx.fillRect(0,0,512,112);ctx.lineWidth=5;ctx.strokeStyle='#ffd496';ctx.strokeRect(6,6,500,100)
 ctx.font='bold '+min(70,460/s.length)+'px Microsoft YaHei';ctx.fillStyle='#fff2c8';ctx.textAlign='center';ctx.fillText(s,256,80)
 let tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace
 let o=new T.Sprite(new T.SpriteMaterial({map:tex}));parent.add(o);o.position.set(x,y,z);o.scale.set(size,size*112/512,1);signs.push(o);return o
}
function terrain(){
 scene.fog.density=.0054;cam.far=530;cam.updateProjectionMatrix()
 let panorama=new T.TextureLoader().load(skyURL);panorama.colorSpace=T.SRGBColorSpace;panorama.wrapS=T.RepeatWrapping;panorama.repeat.x=2
 worldSky=new T.Mesh(new T.CylinderGeometry(258,258,209,96,1,true),new T.MeshBasicMaterial({map:panorama,side:T.BackSide,fog:false,depthWrite:false}));worldSky.renderOrder=-5;scene.add(worldSky)
 enhanceSky(worldSky)
 buildLand()
 let dust=new T.BufferGeometry;dust.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:15000},()=>rand()*56-28),3))
 spindrift=new T.Points(dust,new T.PointsMaterial({color:0xffffff,size:.057,transparent:true,opacity:.85}));scene.add(spindrift)
}
function forest(){
 let random=rng(842)
 for(let i=0;i<17;i++){
  let birch=i<12,count=birch?38:137
  for(let n=0;n<count;){
   let x,z
   if(birch&&n<26){
    let a=[[-1470,-252],[-1340,111],[-930,-784],[-1024,-591]][n%4]
    x=a[0]+(random()-.5)*100;z=a[1]+(random()-.5)*100
   }else if(birch){z=-740+random()*826;x=riverX(z)-11-random()*19}
   else{x=random()*1690-1680;z=random()*1210-1120}
   if(!inWorld(x,z)||!clearSite(x,z,1.4)||x>-110||riverAt(x,z)<10||hypot(x-OX,z-OZ)<25||hypot(x-INX,z-INZ)<24)continue
   let name=birch?'birch'+String(i+1).padStart(2,'0'):'pine'+String(i-11).padStart(2,'0')
   let scale=.73+random()*.46
   scatterWinter(name,x,height(x,z)-.09,z,random()*6,scale)
   walls.push({x,z,w:.31,d:.31,angle:0,kind:"tree"});n++
  }
 }
}

function woodlandDebris(){
 const random=rng(353)
 for(let [cx,cz] of [[-1470,-252],[-1340,111],[-930,-784],[-1024,-591]]){
  for(let j=0;j<50;j++){
   let x=cx+(random()-.5)*92,z=cz+(random()-.5)*92,a=random()*PI*2
   let fallen=j%3===0,scale=.65+.3*random(),r=fallen?2.73*scale:.24
   let dx=fallen?r*cos(a):0,dz=fallen?-r*sin(a):0
   if(!inWorld(x,z)||!clearSite(x,z,r+.6)||riverAt(x,z)<13||nearBridge(x,z))continue
   if(walls.some(o=>hypot(o.x-x,o.z-z)<hypot(o.w,o.d)+r+.6))continue
   if([...stops,...totems,...sites].some(([u,v])=>hypot(x-u,z-v)<r+4))continue
   if(abs(height(x+dx,z+dz)-height(x-dx,z-dz))>.18)continue
   scatterWinter(fallen?'fallen':'snag',x-dx,height(x,z)-.04,z-dz,a,scale)
   walls.push({x,z,w:r,d:fallen?.32:.24,angle:a,kind:fallen?"crate":"tree",top:height(x,z)+(fallen?.57:6)})
  }
 }
}
function setupTown(){
 terrain();forest();woodlandDebris();alpine()
 for(let [i,[x,z,n]] of sites.entries()){
 if(i>2)break
 let o=group(scene,x,0,z);marker(o,n,0,3.34,.98,2.45,['#8b3721','#145277','#486034'][i])
 for(let side of [-1,1]){
  box(o,oak,side*1.39,1.32,.22,.14,2.64,.14)
  beam(o,wood,V(side*1.39,2.05,.22),V(side*.9,2.6,.22),.1,.1)
 }
 box(o,wood,0,.53,0,2.88,.97,.64)
 for(let j=-2;j<=2;j++){if(i===1)box(o,j%2?0xbfe7fe:0xe04822,j*.48,1.21,.47,.23,2.19,.09).rotation.z=.12
 else cyl(o,i?0xe79b2c:0xf6cc9b,j*.49,1.2,.05,.17,.37)}
 bake(o);o.add(marketRoof());walls.push({x,z,w:1.62,d:.55,angle:0,kind:"crate",top:2.6})
 }
 buildTransit()
 buildSlope();buildWild()
 for(let [i,[x,z]] of totems.entries()){
 let o=group(scene,x,height(x,z),z);mesh(o,new T.OctahedronGeometry(.48),new T.MeshBasicMaterial({color:0xff893d}),0,0,0);glow(o,0,0,0,2.1,0xffc33b,.91);points.push(o)
 }
 for(let i=0;i<6;i++)lantern(-34+i*6,0+(i%2?3.4:-3.4))
 sun.shadow.camera.far=94;scene.add(sun.target)
}
function platform(i){return platforms[i]}
const gates=[-40,-44,-39,-35.8,-41.7,-38]
function relocate(x,z){leaveBoard60();controller61?.reset();p.footing=null;p.fallen=false;flow42.gust=0;flow42.bank=null;flow42.wasFrozen=false;p.x=x;p.z=z;p.vx=p.vz=0;focus.set(x,height(x,z)+2.8,z)}
function go(i){
 if(ride){queued=true;return}
 if(i<0)return
 boardChoice=-1;queued=false;tripGoal=nav&&!stops.includes(nav)?nav:null;service=selected(i);leg=lines[service].indexOf(i);nav=null;aboardAt=now;station=i;rest=1.45;travel=0;ride=true;keys.clear();look=false;pitch=.56;zoom=26
 toast('已上车 · E 预约下一站下车')
}
function interact(){
 let text='',fn=null
 function offer(str,run){if(!fn){text=str;fn=run}}
 if(ride)offer((queued?'下一站下车':boardChoice>=0?'已预约 '+stops[boardChoice][2]+' · E 改下一站':rest>0&&now-aboardAt>1.55?'E 下车':'E 预约下车')+' · '+stops[station][2]+' → '+stops[nextStop()][2],()=>{if((rest>0||travel===0)&&now-aboardAt>1.55){disembark()}else {queued=!queued;boardChoice=-1}})
 if(lift)offer('吉克普林 · '+Math.ceil(25-lift.t)+' 秒抵达山顶',()=>{})
 if(!ride&&!lift&&!contest&&!battle){riverQuestOffer(offer);dailyOffer(offer);if(shopTarget&&D(...shopTarget)<3.3)storeOffer(offer)}if(!contest&&!ride&&!lift&&D(65,6)<5.6)offer((upper?'1 索 · 山顶 约 2.9 km':'2 / 3 索 · 山脊 约 1.9 km')+'　Q 换线 · E 乘坐',mountLift)
 huntOffer60(offer)
 if(!battle&&!contest&&!lift&&!ride&&D(0,-65)<16&&D(0,-65)>=10)offer('E 林缘练习 · 深入北侧可挑战雪兽',()=>{for(let [i,b]of animals.entries())Object.assign(b,{x:i*3-3,z:-55,hp:6,dead:0,stun:0})})
 if(contest)offer(contest.wild?wildHUD():skiHUD(),()=>{})
 for(let [i,[x,z]] of stops.entries())if(D(...platform(i))<5.2||D(x,z)<4.8)offer('E 乘 '+(selected(i)+1)+' 路 · '+stops[i][2]+' · 可选 '+linesAt(i).map(j=>j+1).join('/'),()=>go(i))
 if(D(...sites[3])<6)offer(progress.tea===1?'E 交付热奶茶 · 奖励 16 雪币':'E 远眺禾木村',()=>{
 if(progress.tea===1){progress.money+=16;progress.tea=2;save();toast('奶茶还是热的！收到 16 雪币')}
 angle=-A;pitch=.11;zoom=16;look=true})
 if(D(62,-40)<6)offer('E 乘缆车直达起滑点',summit)
 if(D(174,-40)<5)offer(progress.rent?'E 开始滑降　·　A / D 换刃':'E 现场租板 · 5 雪币',()=>{if(!progress.rent)rent();else startRun()})
 if(D(OX-4.5,OZ+8)<2.5&&!ride&&!contest)offer('E 回家休息至次日清晨',()=>{skipWeather(8,true);nextMorning()})
 if(D(...sites[0])<4&&!openShop())offer('奶茶铺 · 07–21 时营业',()=>toast('明早七点开门'));if(D(...sites[0])<4)offer('E 热奶茶 · 2 雪币 · 去美食街乘车',()=>{if(progress.cup){nav=stops[0];return toast('奶茶还热着 · 3 路前往雪场')}if(progress.money<2)return toast('雪币不足 · 山货铺可卖松果');progress.money-=2;progress.cup=true;save();nav=stops[0];toast('热奶茶到手 · 美食街乘 3 路到雪场接驳')})
 if(D(...sites[1])<3.2)offer(progress.rent?'E 雪道指路':'E 租单板 · 5 雪币',rent)
 if(D(...sites[2])<3.2&&!openShop())offer('山货铺 · 07–21 时营业',()=>toast('早上七点再来吧'));if(D(...sites[2])<3.2)offer('E 售出松果 · 每颗 3 雪币',()=>{
 let q=progress.fruit.length-progress.sale;if(!q){nav=sites[8];toast('到两片白桦林寻找金色松果');return}
 progress.sale+=q;progress.money+=3*q;save();toast('山货铺收下 '+q+' 颗松果，获得 '+3*q+' 雪币')})
 if(!ride&&!lift&&!contest&&!battle){
 storeOffer(offer)
 if(!fn&&riverAt(p.x,p.z)<13.6&&!nearBridge(p.x,p.z))text=frozen42(p.x,p.z)?'桥面湿滑 · T 导电 · F 融冰':'禾木河　R 凝结冰桥'
 if(!fn){let label=villagePhysics?.prompt(p);if(label)offer(label,()=>villagePhysics.interact(p))}
 }
 ledgeHint61=false
 if(p.motion&&!villageRide60&&!contest&&!lift&&!ride&&!battle){
  const m=p.motion
  const edge=controller61.edge(),high=m.y>floorAt(p.x,p.z)+.45
  const drill=hypot(p.x-practiceStart61[0],p.z-practiceStart61[1])<9
  if(!m.grounded||high||controller61.busy()){text='';fn=null}
  if(controller61.hanging()){
   text=isTouch?'左右横移 · 攀上 / 松手 / 蹬离':'A / D 横移　E 爬上　X 松手　空格 蹬离'
   fn=()=>controller61.interact()
  }else if(edge&&(!fn||drill||!m.grounded)){
   ledgeHint61=true
   text='E '+(edge.kind==='fence'?'翻越栅栏':!m.grounded||edge.y-m.y>1.3?'抓住边缘':'攀上平台')
   fn=()=>{if(!controller61.interact())toast('上方空间不足 · 换个位置试试')}
  }else if(!fn&&drill&&m.grounded&&!controller61.busy()){
   text=isTouch?'朝木箱和屋檐跳起 · 点抓取':'冲刺翻栏 · 长按空格跳向屋檐 · E 抓取'
  }
 }
 action=fn
 if(villageRide60){
  if(villageRide60.air||villageRide60.roof)action=fn=null
  text=boardHint60()+(fn?' · '+text:'')
 }
 $('hint').hidden=!text;$('hint').textContent=isTouch?text.replace(/^E /,'').replace(/ · E /g,' · ').replace('R 凝结冰桥','冰技能凝结冰桥').replace('T 导电 · F 融冰','雷导电 · 火融冰'):text
}
function rent(){if(!progress.rent){if(progress.money<5)return toast('雪币不足 · 到访新店可获得雪币');progress.money-=5;progress.rent=true;save();toast('单板已租好，去滑雪场站旁的缆站')};nav=sites[7]}
const inn=[INX,INZ,'松烟客栈'],dispatch=centerShop(1,8,'委托板');const destinations=[...sites,...stops,[0,-59,'霜角领地'],centerShop(-4.5,8,'家'),[65,6,'吉克普林'],inn,dispatch]
function toggle(){
 cancelCharge()
 let el=$('chart');el.hidden=!el.hidden;keys.clear();drag=null
 if(el.hidden)return
 $('hunts60')?.remove()
 openAtlas()
 huntsUI60()
 stampsUI()
}
$('mapbtn').onclick=()=>{if(!battle)trailKeys('m')}
$('close').onclick=toggle
function trailKeys(k){
 if(k==='m'&&(contest||lift)){toast('抵达后可打开地图');return true}if(k==='m'||k==='escape'&&!$('chart').hidden){toggle();return true}
 if(!$('chart').hidden)return true
 if(!ride&&!lift&&!contest&&!villageRide60&&!practice&&[' ','control','x'].includes(k)){
  if(k===' ')keys.add(k)
  controller61.press(k)
  return true
 }
 if(k==='b'){toggleBoard60();return true}
 if(k==='z'){enterCourse62();return true}
 if(k==='g'){openGear60();return true}
 if(contest&&skiKey60(k))return true
 if(villageRide60){
  if(tricks62[k]){
   if(!villageRide60.air)toast('起跳后再做特技')
   else if(startTrick(villageRide60,tricks62[k]))chime('u')
   return true
  }
  if(k==='h'){guideHome62();return true}
  if(k==='e'){
   const high=villageRide60.roof
   if(!dismount62()||high)return true
  }
  else if(['r','u','f'].includes(k)){boardSkill60(k);return true}
  else if(!['w','a','s','d',' ','c','n'].includes(k))return true
 }
 if(k==='p'&&!ride&&!contest){stamp();return true}if(k==='n'){advance();return true}if(k==='c'){weatherChange();return true}if(k==='e'){interact();action?.();return true}
 if(k==='v'){if(battle||contest||lift)return true;look=!look;pitch=look?.125:.82;zoom=look?18:29;syncStreetButton();return true}
 if(lift)return true;if(k==='q'&&!contest&&!ride&&D(65,6)<5.6){upper=!upper;interact();return true}if('123'.includes(k)&&!ride){choice=Number(k)-1;toast(k+' 路 · '+lines[choice].map(i=>stops[i][2]).join(' → '));return true}
 if(contest?.wild&&'ruf'.includes(k)){wildCast(k);return true}
 if(contest)return !['a','d','w','s',' '].includes(k)
 if(ride)return true
 return false
}
const route=route42
function syncStreetButton(){
 if(streetButtonLook!==look){streetButtonLook=look;$('streetBtn').setAttribute('aria-pressed',String(look))}
}
function track(dt){
 rideLine(dt);mountainTick(dt);ski(dt);snowFX(dt);if(villageRide60)villageGlide60(dt)
 syncStreetButton()
 cat.root.visible=!ride&&!lift;
 for(let [i,o] of points.entries()){
 o.visible=!progress.fruit.includes(i);if(!o.visible)continue
 o.position.y=height(o.position.x,o.position.z)+1.1+.19*sin(now*3+i);o.rotation.y=now*2
 if(!ride&&D(o.position.x,o.position.z)<1.91){progress.fruit.push(i);save();toast('拾到金松果 · 可带去山货铺出售')}
 }
 interact()
 if(now>toastEnd)$('notice').hidden=true
 if(nav&&!ride&&D(nav[0],nav[1])<3){if(tripGoal===nav)tripGoal=null;if(homeward&&nav===stops[11])nav=stops[10];else if(homeward&&nav===stops[10])nav=stops[2];else if(homeward&&nav===stops[2]){nav=destinations[28];homeward=false}else nav=null}
 let task=nav||riverQuestTarget()||(progress.tea===1?sites[3]:null)
 let name=destinations.filter(([x,z])=>D(x,z)<10).sort(([x,z],[a,b])=>D(x,z)-D(a,b))[0]?.[2]|| (district42(p.x,p.z))
 $('status').textContent=lift?'吉克普林 · 缆车':ride?(service+1)+' 路 · '+stops[station][2]:'禾木 · '+name
 $('task').textContent='Lv.'+level60()+'　第 '+progress.day+' 天　'+progress.money+' 雪币　松果 '+(progress.fruit.length-progress.sale)+'/8　'+(progress.cup?'热奶茶':progress.rent?'已租单板':'自由探索')
 if(task&&!ride&&!contest&&!lift&&!battle){
 let [x,z,n]=task,[a,b]=D(x,z)<4?task:route(task)||task,q=atan2(a-p.x,b-p.z)-angle
 $('guide').innerHTML='<span style="transform:rotate('+(PI-q)+'rad)">▲</span>'+n+' '+Math.round(D(x,z))+' m'
 $('guide').style.cssText='left:'+(50+sin(q)*32)+'%;top:'+(48+cos(q)*29)+'%'
 }else $('guide').textContent=''
 sun.position.set(p.x-17,height(p.x,p.z)+24,p.z+12);sun.target.position.set(p.x,height(p.x,p.z),p.z)

}

