import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=f=>JSON.parse(fs.readFileSync(f+'.json','utf8'))
const geo=read('game-reference'),features=geo.features
const round=v=>Math.round(v*100)/100,project=([x,z])=>[round(x*.42-1320),round(z*.42-115)],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
let roads=features.filter(f=>f.kind==='road').map(f=>({id:f.osmId,name:f.name,major:/^(secondary|residential|tertiary|unclassified)$/.test(f.attributes.highway),path:f.xz.map(project)}))
let water=features.filter(f=>f.kind==='water'&&f.name==='禾木河')[0].xz.map(project)
const buildings=features.filter(f=>f.kind==='building')
const homes=buildings.map(f=>f.xz.map(project))
const landmarks={}
for(const [index,f] of buildings.entries()){
 if(f.name||f.attributes.building==='ger')landmarks[index]={osmId:f.osmId,name:f.name||'',type:f.attributes.building}
}
const graph=[],ids=new Map()
function node(p){
 let key=p.join(',')
 if(!ids.has(key)){ids.set(key,graph.length);graph.push({p,edges:[]})}
 return ids.get(key)
}
function connect(i,j){
 let d=dist(graph[i].p,graph[j].p)
 graph[i].edges.push([j,d]);graph[j].edges.push([i,d])
}
for(let {major,path} of roads)if(major){
 let i=node(path[0])
 for(let k=1;k<path.length;k++){
 let a=path[k-1],b=path[k],n=Math.ceil(dist(a,b)/4)
 for(let t=1;t<=n;t++){
 let j=node(t===n?b:a.map((x,m)=>round(x+(b[m]-x)*t/n)))
 connect(i,j);i=j
 }
 }}
const names=['美食街','围哈拉','桥头','围哈拉北','友谊峰','新村一号','新村二号','新村三号','北哈拉','村委会','美丽峰','白桦林','哈熊沟','卫生院','禾木山庄','雪场接驳','东哈拉','百年老屋']
const raw=[[779,-686],[483,-627],[-110,-103],[533,-772],[709,-1120],[770,-1330],[924,-1530],[1139,-1840],[711,-1122],[606,-905],[-150,342],[-121,624],[300,317],[596,-36],[2131,-667],[3253,289],[735,-222],[953,-445]]
raw[4]=[657,-986]
const nearest=p=>graph.reduce((a,b,i)=>dist(p,graph[a].p)<dist(p,b.p)?a:i,0)
let nodes=raw.map(pos=>nearest(project(pos)))
const stops=nodes.map((j,i)=>[...graph[j].p,names[i]])
// Keep the return platform separate from the lift, on the real road.
const lines=[[15,14,2,14],[14,0,1,3,4,5,6,7,6,8,9,0],[14,0,1,2,10,11,12,13,16,17,14,15]]
function path(i,j){
 let a=nodes[i],b=nodes[j],best=new Map([[a,0]]),prev=new Map,q=[a]
 while(q.length){
 q.sort((x,y)=>best.get(y)-best.get(x))
 let u=q.pop()
 if(u===b)break
 for(let [v,w] of graph[u].edges){
 let d=best.get(u)+w
 if(d<(best.get(v)??Infinity)){best.set(v,d);prev.set(v,u);q.push(v)}
 }}
 if(!best.has(b))throw Error(names[i]+' → '+names[j]+' disconnected')
 let pts=[graph[b].p]
 while(b!==a){b=prev.get(b);pts.unshift(graph[b].p)}

 return pts
}
let paths=lines.map(line=>line.map((k,j)=>path(k,line[(j+1)%line.length])))
console.log(stops,paths.map(l=>l.map(p=>p.length)))
const shops=read('business-map-points').records.filter(a=>a.id!==28&&a.id!==105)
shops.find(s=>s.id===51).alias='乌托邦食喻餐吧'
for(let [id,name,zone,category,address,url] of [
 [125,'禾木酷友驿站','村区未确认','客栈','禾木乡禾木村，具体门牌待核实','https://hotels.ctrip.com/hotels/8954459.html'],
 [126,'禾木山庄超市','入口服务区','超市','禾木服务区入口，历史报道','https://www.sohu.com/a/524392745_121117466'],
 [127,'鹏游山居·山野秘境·民宿（禾木店）','新村','民宿','阿西麦里路64号，新村二号站附近','https://hotels.ctrip.com/hotels/131569612.html'],
 [116,'库迪咖啡（禾木老村风景区店）','老村','咖啡','禾木村331号','154417061'],
 [117,'禾木老村摩打食堂','老村','餐厅','禾木河畔客栈东北38米','153764317'],
 [118,'西融精舍','新村','餐厅','禾木新村160号','139034419'],
 [119,'禾木一号站山庄·一号站餐厅','村区未确认','餐厅','禾木村169-1号','152781220'],
 [120,'河畔·山与叁餐 Trio 庭院花园餐厅','老村','餐厅','围哈拉329号','154959472'],
 [121,'一个吃冷水鱼的地方（禾木星空店）','入口服务区','餐厅','入口服务区兴居酒店餐厅','151568802'],
 [122,'布尔津县楚缘山庄','新村','民宿','禾木新村166号、170号','https://hotels.ctrip.com/hotels/43540660.html'],
 [123,'禾木小斌之家客栈','新村','客栈','新村2号站往回约100米','https://hotels.ctrip.com/hotels/5016740.html'],
 [124,'三等分奶茶','老村','咖啡','围哈拉36、38号','https://gs.ctrip.com/html5/you/foods/fooddetail/1010/130695518.html']
])shops.push({id,name,zone,category,address,url:url.startsWith('http')?url:'https://www.wingontravel.com/discovery/restaurant-'+url})
for(let s of shops){
 let pos=s.estimatedWgs84
 if(pos)s.xy=project([(pos[0]-geo.originWgs84[0])*111320*Math.cos(geo.originWgs84[1]*Math.PI/180),(geo.originWgs84[1]-pos[1])*111320])
 s.area=s.zone==='村区未确认'&&s.xy?(s.xy[0]>-550?'入口服务区':s.xy[1]<-486?'新村':'老村'):s.zone
 if(!s.xy&&s.area==='村区未确认'&&/围哈拉|东哈拉|吉克普林路|卫生院|百年老屋/.test(s.address))s.area='老村'
}
// Anchors are not coordinates of individual businesses. Label them as such.
for(const [id,pt,reason] of [
 [122,[stops[6][0]+10,stops[6][1]-1],'二号站对面估算'],
 [126,[stops[14][0]+11,stops[14][1]+8],'入口附近估算'],
 [127,[stops[6][0]-13,stops[6][1]-12],'二号站附近估算'],
 [118,shops.find(s=>s.id===4).xy,'同门牌估算'],
 [33,[stops[17][0]+10.4,stops[17][1]-10.4],'百年老屋站附近估算'],
 [40,shops.find(s=>s.id===87).xy,'山庄院内估算'],
 [123,path(6,5)[11],'二号站附近估算']
]){
 const s=shops.find(s=>s.id===id);s.xy=pt;s.anchor=reason
}
const map={attribution:geo.attribution,license:geo.license,roads,water,homes,landmarks,stops,paths,lines,shops}
fs.writeFileSync('hemumap.json',JSON.stringify(map))
console.log('services',shops.length,'locations',shops.filter(x=>x.xy).length)
