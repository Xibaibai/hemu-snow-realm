// The same walkable entrances drive map navigation, screenspace signs and interactions.
let shopTarget=null,routeCache=null,tripGoal=null
const shops42=atlas42.shops,stages42=['全村','老村','新村','入口服务区','找我'],pins42=[]
const districts42=[[-910,-479,1790,1270],[-1190,-216,713,634],[-976,-729,550,630],[-367,-453,423,379]]
const esc42=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function initShops(){
 let use=new Set
 for(let s of shops42){
 if(!s.xy)continue
 let [x,z]=s.xy
 let best=Infinity,at=null
 for(let b of buildings42){
 if(b.info)continue
 if(hypot(x-b.x,z-b.z)>53)continue
 for(let dir of [-1,1]){
 let a=b.x+sin(b.angle)*dir*(b.d+1.65),v=b.z+cos(b.angle)*dir*(b.d+1.65)
 let r=hypot(a-x,v-z)
 if(r>=best||!ok(a,v,.51)||use.has(b)||stops.some(([u,w])=>hypot(a-u,v-w)<6)||hypot(a-OX,v-OZ)<18||hypot(a-INX,v-INZ)<15)continue
 best=r;at=[a,v,b,dir]
 }}
 if(!at||best>27)at=nearestWalk(x,z)
 else use.add(at[2])
 s.at=[at[0],at[1],s.name]
 let a=s.at[0],b=s.at[1],dy=height(a,b)
 let name=s.name.replace(/^布尔津县?|^禾木村?·?/,'').split(/[（(｜|]/)[0].slice(0,10)
 let board=marker(scene,name,a,dy+3.29,b,limit(2.3+name.length*.29,3,5.4),/民宿|客栈|住宿/.test(s.category)?'#335368':'#733f26')
 merchantSigns.push({sprite:board,at:s.at})
 let lamp=group(scene,a,dy,b),f=new Form;lamp.rotation.y=at[2]?at[2].angle+(at[3]<0?PI:0):0
 for(let sign of [-1,1]){
 f.box(sign*1.35,1.41,0,.115,2.8,.115,0x613223)
 f.box(sign*1.34,2.27,.08,.34,.57,.34,0xb93417).box(sign*1.34,2.27,.1,.36,.42,.35,0xffac46)
 }
 f.box(0,2.88,0,3.18,.2,.46,0x6e4430).box(0,3,0,3.22,.15,.47,snow)
 f.mesh(lamp)
 }
 progress.book??=[]
}
function shopClass(s){
 return /民宿|客栈|住宿/.test(s.category)?'住店':/餐厅|咖啡|酒吧/.test(s.category)?'餐饮':'服务'
}
function storeOffer(offer){
 let s=shops42.find(s=>s.at===shopTarget&&D(...s.at)<3.3)||shops42.filter(s=>s.at&&D(...s.at)<3.1).sort((a,b)=>D(...a.at)-D(...b.at))[0]
 if(!s)return
 let k=shopClass(s),desc=k==='餐饮'?progress.cup?'打卡 · 已带热饮':'热饮补给 · 2 雪币':k==='住店'?progress.warm>now?'打卡 · 暖身中':'歇脚取暖 · 1 雪币':'收集旅行印记'
 offer('E '+s.name.slice(0,19)+'　'+desc,()=>{
 if(!progress.book.includes(s.id)){progress.book.push(s.id);progress.money+=3}
 if(k==='餐饮'&&!progress.cup&&progress.money>=2){progress.money-=2;progress.cup=true}
 if(k==='住店'&&progress.money>0&&!(progress.warm>now)){progress.money--;progress.warm=now+95}
 if(nav===s.at)nav=null;save();shopTarget=null;toast(s.name.slice(0,15)+' · '+(k==='住店'&&progress.warm>now?'暖身中，深雪减速减轻':k==='餐饮'&&progress.cup?'已带热饮':'足迹 '+progress.book.length+' / '+merchantSigns.length))
 })
}
// Walking and navigation share the same river rules. Prefer dry paths and bridges
// while still allowing a shallow crossing when it makes the route shorter.
function routeTerrainCost(x,z,pad=.34){
 if(!inWorld(x,z)||blocked42(x,z,pad)||villagePhysics?.blocks(x,z,pad))return Infinity
 // A shortcut can clear the house footprint but meet a low eave at head height.
 // Only sample the floor near obstacles, as most search cells are open ground.
 if(world61?.obstacle(x,z,.32)&&!world61.canStand(x,z,floorAt(x,z),.32))return Infinity
 if(naturalIce?.solid(x,z)&&!magicIce(x,z)&&naturalIce.thickness(x,z)<.125)return 9
 if(canCross(x,z))return 1
 let depth=waterDepth(x,z)
 return depth>.035?2.2+depth*5:Infinity
}
// Ice grows and disappears over time. Quantize its edge to the search grid so
// a changing crossing invalidates cached paths without rebuilding every frame.
function routeIceKey(){
 return (villagePhysics?.revision||0)+'/' +flow42.floes.filter(f=>f.life>0).map(f=>[f.start,f.z,Math.floor(f.length*min(1,f.age*1.38))].join(',')).join(';')
}
// Lazy search across one-metre cells.
function route42(site,x=p.x,z=p.z){
 if(!site||x>184)return null
 let iceKey=routeIceKey(),c=routeCache
 if(c&&c.iceKey!==iceKey){routeCache=null;c=null}
 // Only crossings on this path can become unsafe when remote river cells freeze.
 if(c?.crossings?.length&&c.iceRevision!==naturalIce.revision){
  if(c.crossings.some(([u,v,w])=>routeTerrainCost(u,v)!==w)){routeCache=null;c=null}
  else c.iceRevision=naturalIce.revision
 }
 if(c&&c.site===site&&c.path.length){
 let i=c.i,best=Infinity
 for(let j=max(0,i-4);j<min(i+20,c.path.length);j++){
 let [u,v]=c.path[j],d=hypot(u-x,v-z)
 if(d<best){c.i=j;best=d}
 }
 if(best<4){
 let t=c.i
 for(let j=t+1;j<min(c.i+10,c.path.length);j++){
 let [u,v]=c.path[j],free=true
 // Do not smooth a dry route into a costly river shortcut.
 let direct=0,previous=0,px=x,pz=z
 for(let l=1;l<=14;l++){
  let sx=x+(u-x)*l/14,sz=z+(v-z)*l/14,weight=routeTerrainCost(sx,sz,.14)
  if(!Number.isFinite(weight)){free=false;break}
  direct+=hypot(sx-px,sz-pz)*weight;px=sx;pz=sz
 }
 for(let k=c.i;k<=j&&free;k++){
  let [sx,sz]=c.path[k],weight=routeTerrainCost(sx,sz,.14)
  if(!Number.isFinite(weight)){free=false;break}
  let [ax,az]=k===c.i?[x,z]:c.path[k-1]
  previous+=hypot(sx-ax,sz-az)*weight
 }
 if(direct>previous*1.08+.3)free=false
 if(!free)break;t=j
 }
 return c.path[t]
 }
 }
 if(c&&c.site===site&&c.failed&&now-c.time<3)return null
 let [u,v]=site
 let index=(x,z)=>Math.round(x)+2000+(Math.round(z)+1600)*2400,X=i=>i%2400-2000,Z=i=>Math.floor(i/2400)-1600
 let start=index(x,z),q=[],parents=new Map,cost=new Map([[start,0]])
 function push(i,f){
 let j=q.length;q.push([i,f])
 while(j){let k=(j-1)>>1;if(q[k][1]<=f)break;q[j]=q[k];j=k}
 q[j]=[i,f]
 }
 function pop(){
 let first=q[0],last=q.pop()
 if(q.length){let j=0;while(j*2+1<q.length){let k=j*2+1;if(k+1<q.length&&q[k+1][1]<q[k][1])k++
 if(q[k][1]>=last[1])break;q[j]=q[k];j=k}q[j]=last}
 return first[0]
 }
 let visited=new Set;push(start,0)
 while(q.length&&visited.size<85000){
 let i=pop();if(visited.has(i))continue;visited.add(i)
 let a=X(i),b=Z(i)
 if(hypot(u-a,v-b)<1.9){
 // Some landmarks have approximate coordinates beside a wall. Stop at the
 // closest reachable cell if the exact marker is not walkable.
 let exact=Number.isFinite(routeTerrainCost(u,v,.14))&&Number.isFinite(routeTerrainCost((a+u)/2,(b+v)/2,.14))
 let path=exact?[[u,v]]:[[a,b]]
 for(let j=i;j!==start;j=parents.get(j))path.push([X(j),Z(j)])
 path.reverse()
 const crossings=naturalIce?path.filter(([u,v])=>riverAt(u,v)<7.5&&!nearBridge(u,v)).map(([u,v])=>[u,v,routeTerrainCost(u,v)]):[]
 routeCache={site,path,i:0,iceKey,crossings,iceRevision:naturalIce?.revision}
 return path[0]
 }
 for(let j of [1,-1,2400,-2400,2399,2401,-2399,-2401]){
 let k=i+j;if(visited.has(k))continue
 let h=X(k),l=Z(k),diag=h!==a&&l!==b,weight=routeTerrainCost(h,l)
 if(!Number.isFinite(weight)||!Number.isFinite(routeTerrainCost((a+h)/2,(b+l)/2,.37)))continue
 let price=cost.get(i)+(diag?Math.SQRT2:1)*weight
 if(price>=(cost.get(k)??Infinity))continue
 parents.set(k,i);cost.set(k,price);push(k,price+1.42*hypot(h-u,l-v))
 }
 }
 routeCache={site,failed:true,path:[],time:now,iceKey};return null
}
function visit42(target,shop=null){
 if(!target)return
 let stationId=stops.indexOf(target)
 if(ride&&stationId>=0){
 if(!lines[service].includes(stationId)){ $('count42').textContent='当前线路不停靠 '+target[2]+'，请先换乘';return }
 boardChoice=stationId;queued=false;toggle();toast('已预约 '+target[2]+' 下车');return
 }
 nav=target;routeCache=null;shopTarget=shop?.at||null;tripGoal=nav;toggle()
 toast('前往 '+target[2].slice(0,19)+' · 跟随金色箭头')
}
function openAtlas(){
 let host=$('plan')
 host.innerHTML='<div id="mapLeft"><nav id="tabs42"></nav><div id="canvasWrap"><canvas id="map42"></canvas><div id="scale42"><button id="plus42">＋</button><button id="minus42">−</button></div></div><div id="mapLegend">● 本人　◆ 店铺　■ 站点　<span>© OpenStreetMap contributors · ODbL 1.0</span></div></div><div id="address"><input id="query42" placeholder="搜索店名、门牌、站点" autocomplete="off"><div id="types42"></div><div id="count42"></div><div id="rows42"></div></div>'
 $('help').innerHTML='<div id="buses42"></div><small>线路按公开站序改编，部分站位估算。雪场接驳为游戏延伸。店铺互动、价格、门面均为游戏设定。</small><div id="day42"></div>'
 $('day42').textContent='足迹 '+progress.book.length+' / '+merchantSigns.length+'　今日委托'+journal()+(progress.lastRun?'　上次滑降 '+Math.round(progress.lastRun.time)+' 秒':'')
 let canvas=$('map42'),ctx=canvas.getContext('2d'),view=0,kind='全部',cx,cz,unit,drag42=null,selectedShop=null
 let rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height
 canvas.width=w*2;canvas.height=h*2;ctx.scale(2,2)
 const px=x=>w/2+(x-cx)*unit,py=z=>h/2+(z-cz)*unit
 let pin=(q,c,r=4)=>{ctx.beginPath();ctx.arc(px(q[0]),py(q[1]),r,0,2*PI);ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='#fff8de';ctx.lineWidth=1.5;ctx.stroke()}
 function trace(a,c,thick,fill){
 ctx.beginPath();for(let [x,z]of a)ctx.lineTo(px(x),py(z))
 if(fill){ctx.fillStyle=c;ctx.fill()}else{ctx.lineWidth=thick;ctx.strokeStyle=c;ctx.stroke()}
 }
 function label(s,x,y,size=13,c='#254043'){
 ctx.font='bold '+size+'px Microsoft YaHei,sans-serif';ctx.textAlign='center';ctx.lineWidth=3.5;ctx.strokeStyle='#f6f1dc';ctx.strokeText(s,x,y);ctx.fillStyle=c;ctx.fillText(s,x,y)
 }
 function drawMap(){
 ctx.fillStyle='#e5eadb';ctx.fillRect(0,0,w,h);pins42.length=0;ctx.lineJoin=ctx.lineCap='round'
 trace([[-2300,-1800],...atlas42.water,[-1850,260]],'#c1d7c5',1,true)
 for(let i=0;i<14;i++)trace(atlas42.water.map(([x,z])=>[x-32-i*33+34*sin(z*.014+i*.25),z]),'#adc9b7',.85)
 trace(atlas42.water,'#5fabc1',max(4,unit*13))
 for(let a of atlas42.homes)trace(a,'#ad8971',1,true)
 for(let r of atlas42.roads)trace(r.path,r.major?'#fffdf3':'#c1b9a5',r.major?max(2.4,5*unit):max(.72,unit*1.35))
 let palette=['#43688a','#208875','#c07a3d']
 for(let [i,path]of atlas42.paths.entries())if(i===choice)for(let pts of path)trace(pts,palette[i],2.5)
 if(routeCache?.path?.length&&nav===routeCache.site)trace(routeCache.path.slice(routeCache.i),'#dc4c2c',2)
 if(unit<1.02)for(let [x,z,n]of [[-1160,-185,'老　村'],[-779,-809,'新　村'],[-326,-534,'入口服务区'],[-1480,-399,'哈登观景台'],[-28,-100,'吉克普林']])label(n,px(x),py(z),15)
 for(let s of shops42)if(s.at&&(kind==='全部'||kind===shopClass(s))&&unit>.63){
 let a=px(s.at[0]),b=py(s.at[1]);ctx.fillStyle='#a9522b';ctx.fillRect(a-2.9,b-2.9,5.8,5.8);pins42.push([a,b,s.at,s])
 if(unit>4.6&&!selectedShop)label(s.name.slice(0,9),a,b-9,11)
 }
 for(let a of stops){
 let x=px(a[0]),y=py(a[1]);ctx.fillStyle='#1d4e65';ctx.fillRect(x-3.7,y-3.7,7.4,7.4)
 if(unit>1||[0,2,6,14,11,7].includes(stops.indexOf(a))||view===2&&[3,4,5,8,9].includes(stops.indexOf(a)))label(a[2],x,y-10,11)
 pins42.push([x,y,a])
 }
 for(let a of [...sites,inn,dispatch,destinations[27],destinations[28],destinations[29],...landmarkStops]){
 if(unit<1&&!sites.slice(4,6).includes(a))continue
 pin(a,'#816038',3.6);pins42.push([px(a[0]),py(a[1]),a])
 if(unit>2.6||[sites[4],sites[5],inn].includes(a))label(a[2],px(a[0]),py(a[1])+15,11)
 }
 if(selectedShop){pin(selectedShop.at,'#ef6530',7);label(selectedShop.name.slice(0,18),w*.5,h*.5-19)}
 pin([p.x,p.z],'#d94836',6)
 if(nav){pin(nav,'#eca139',5)}
 label('北 ↑',25,27,12)
 ctx.fillStyle='#31514b';ctx.fillRect(16,h-15,80,2);label(Math.round(80/unit)+' m',56,h-21,11)
 }
 function switchView(i){
 view=i;selectedShop=null
 let [x,z,s,t]=districts42[i]||[p.x,p.z,205,180];cx=x;cz=z;unit=min(w/s,h/t)*.94
 for(let [j,o]of Array.from($('tabs42').children).entries())o.classList.toggle('sel',i===j)
 list();drawMap()
 }
 function button(el,name,fn){let b=document.createElement('button');b.textContent=name;b.onclick=fn;el.append(b);return b}
 function list(){
 let rows=$('rows42');rows.replaceChildren()
 let q=$('query42').value.trim().toLowerCase(),a=shops42.filter(s=>(kind==='全部'||kind===shopClass(s))&&(!view||view===4||q||s.area===stages42[view])&&(s.name+(s.alias||'')+s.address+s.area).toLowerCase().includes(q))
 $('count42').textContent=kind==='站点'?'点站名步行指路　·　乘车中点站预约':a.length+' 条商户及服务记录 · '+a.filter(s=>s.at).length+' 处可到访'
 if(['站点','全部'].includes(kind))for(let pt of [...(ride?stops:[]),...(!ride?[destinations[28],dispatch,sites[0],inn,sites[5],sites[4],sites[3],destinations[27],destinations[29],...stops]:[])]){
 let quick=[[inn,sites[5],stops[0],stops[2]],[sites[5],stops[2]],[stops[6],stops[7]],[stops[14]],[]]
 if(!pt[2].includes(q)||kind==='全部'&&!q&&!quick[view].includes(pt))continue
 let j=stops.indexOf(pt)
 button(rows,(j<0?'◇ ':linesAt(j).map(x=>x+1).join('/')+' 路　')+pt[2],()=>{
 visit42(pt)
 })
 }
 if(!ride&&kind==='全部'&&q)for(let pt of landmarkStops){
  if(pt[2].toLowerCase().includes(q))button(rows,'◇ '+pt[2]+' · 地标',()=>visit42(pt))
 }
 for(let s of a){
 let el=document.createElement('div');el.className='shop42'
 el.innerHTML='<b>'+esc42(s.name)+'</b><small>'+esc42(s.category)+' · '+esc42(s.area)+' · '+(s.at?(s.anchor||'坐标估算'):'位置待核实')+'</small><span>'+esc42(s.address)+'</span>'
 let u=document.createElement('div')
 if(s.at){
 let near=stops.reduce((a,b)=>hypot(b[0]-s.at[0],b[1]-s.at[1])<hypot(a[0]-s.at[0],a[1]-s.at[1])?b:a)
 let info=document.createElement('small');info.textContent='最近站　'+near[2]+' · '+linesAt(stops.indexOf(near)).map(k=>k+1).join('/')+' 路 · 直线 '+Math.round(hypot(near[0]-s.at[0],near[1]-s.at[1]))+' m'
 el.append(info)
 button(u,'地图定位',()=>{cx=s.at[0];cz=s.at[1];unit=3.4;selectedShop=s;drawMap()});button(u,'指路',()=>visit42(s.at,s))}
 if(/^https?:/.test(s.url)){let a=document.createElement('a');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='来源 ↗';u.append(a)}
 el.append(u);rows.append(el)
 }
 }
 stages42.forEach((name,i)=>button($('tabs42'),name,()=>switchView(i)))
 for(let k of ['全部','住店','餐饮','服务','站点'])button($('types42'),k,()=>{
 kind=k;for(let b of $('types42').children)b.classList.toggle('sel',b.textContent===k);list();drawMap()
 }).classList.toggle('sel',kind===k)
 $('query42').oninput=list
 let linesUI=()=>{$('buses42').replaceChildren();for(let k=0;k<3;k++)button($('buses42'),(k+1)+' 路',()=>{choice=k;linesUI();drawMap()}).classList.toggle('sel',k===choice)
 let span=document.createElement('span');span.textContent=lines[choice].map(i=>stops[i][2]).join(' → ');$('buses42').append(span)}
 linesUI();switchView(view)
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag42=[e.offsetX,e.offsetY,cx,cz]}
 canvas.onpointermove=e=>{if(!drag42)return;cx=drag42[2]-(e.offsetX-drag42[0])/unit;cz=drag42[3]-(e.offsetY-drag42[1])/unit;selectedShop=null;drawMap()}
 canvas.onpointerup=e=>{
 if(drag42&&hypot(drag42[0]-e.offsetX,drag42[1]-e.offsetY)<4){
 let nearby=pins42.map(([x,y,t,s])=>[hypot(x-e.offsetX,y-e.offsetY),t,s]).sort((a,b)=>a[0]-b[0])[0]
 if(nearby&&nearby[0]<11)visit42(nearby[1],nearby[2])
 }drag42=null}
 canvas.onwheel=e=>{e.preventDefault();e.stopPropagation();let z=limit(unit*(e.deltaY>0?.77:1.3),.17,9);cx+=(e.offsetX-w/2)*(1/unit-1/z);cz+=(e.offsetY-h/2)*(1/unit-1/z);unit=z;drawMap()}
 $('plus42').onclick=()=>{unit=min(9,unit*1.6);drawMap()};$('minus42').onclick=()=>{unit=max(.17,unit/1.6);drawMap()}
}
