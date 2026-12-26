// All spatial data uses metres. North is -Z in both the world and the atlas.
export const limit=168
export const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
export const smooth=(a,b,x)=>{let v=clamp((x-a)/(b-a)); return v*v*(3-2*v)}
export const randomSeed=seed=>()=> (seed=seed*16807%2147483647)/2147483647
const {cos,sin,abs,hypot,PI}=Math
export const river=x=>5+sin(x*.047)*6+sin(x*.078)*2
export const shore=(x,z)=>abs(z-river(x))
export const road=z=>z>12 ? sin((z-12)*.153)*1.02 : z<-12 ? 7*sin((z+12)*.044) : 0
// The atlas and the snow shader share the same paths. Leave the original
// story road and all existing landmark indices intact for old save games.
export const routes=[
 Array.from({length:125},(_,i)=>[road(2*i-120),2*i-120]),
 [[0,58],[-6,60],[-17,58],[-33,54],[-44,53],[-60,53],[-74,56],[-85,62],[-99,65]],
 [[0,58],[7,58],[19,56],[29,54],[40,53],[45,54],[48,59.7],[50,61.6],[53,62],[67,62],[79,59],[92,58]],
 [[-63,54],[-61,42],[-59,30],[-57,16],[-57,-7],[-62,-9],[-69,-6],[-73,-4]],
 [[-65,-8],[-72,-19],[-73,-34],[-62,-44],[-56,-49],[-63,-63],[-77,-71],[-82,-88],[-94,-96],[-103,-100],[-103,-111]],
 [[-56,-49],[-48,-45],[-40,-42],[-32,-41],[-27,-41],[-27,-29],[-18,-22],[-4,-22]],
 [[66,62],[63,55],[61,48],[61,39],[59,29],[65,17],[65,-8],[72,-18],[76,-33],[84,-49],[96,-60],[108,-69]],
 [[-3,-32],[16,-37],[33,-41],[49,-44],[66,-44],[79,-41]],
 [[-103,-111],[-91,-111],[-83,-119],[-63,-117],[-44,-106],[-23,-95],[-7,-90],[8,-97],[10,-111]],
 [[8,-97],[32,-91],[52,-89],[71,-84],[88,-84]]
]
const trails=routes.slice(1).flatMap(points=>points.slice(1).map(([x,z],i)=>{
  const [a,b]=points[i],dx=x-a,dz=z-b
  return {a,b,dx,dz,inv:1/(dx*dx+dz*dz),left:Math.min(a,x)-5,right:Math.max(a,x)+5,top:Math.min(b,z)-5,bottom:Math.max(b,z)+5}
}))
export function trailDistance(x,z){
  let best=25
  for(const t of trails){
    if(x<t.left||x>t.right||z<t.top||z>t.bottom)continue
    const u=clamp(((x-t.a)*t.dx+(z-t.b)*t.dz)*t.inv)
    const dx=x-t.a-u*t.dx,dz=z-t.b-u*t.dz
    best=Math.min(best,dx*dx+dz*dz)
  }
  return Math.sqrt(best)
}
const rawHouses=[
 [-10,44,.69,1.06],[12,40,-.52,1.18],[-15,30,.35,.95],[13,22,-.68,.87],
 [-27,46,1.45,.94],[28,35,.28],[41,24,-.91,.9],[-37,17,1.1,1.21],[-26,21,-.28],
 [-15,-13,.38,1.2],[12,-11,-.51],[25,-5,-.28,.87],[-29,-14,.16,.96],
 [38,-12,-1.3],[22,-21,-.18,1.12],[-42,-22,.25],[8.6,-29,-.2,.94],
 [-51,30,.32,1.16],[52,43,-.8],[67,31,.39],[-63,-27,.58,1.34],
 [47,-33,-.32,1.02],[63,-21,.1,.84],[-25,-45,2.49],[26,-48,.73,.92],
 [-40,65,1.83],[23,69,-1.2,.83],[41,63,-.21],[-79,38,1.92],[88,-33,-.65],
 [-91,-77,.35],[101,75,1.17],[80,88,-.3,.91],[-79,96,-.7,.86],
 [-68,44,.4,.86],[-70,65,2.86,1.04],[-55,69,3.03,1.13],[-42,36,-.13,.9],
 [68,50,-.5,.94],[75,69,-2.7,1.01],[59,77,3.13,1.09],[44,77,.62,.87]
]
export const houses=rawHouses.map(([x,z,yaw,scale=1])=>({x,z,yaw,scale,c:cos(yaw),s:sin(yaw)}))
export const bridges=[0,-57,65].map(x=>({x,z:river(x),y:1,length:21,width:x===0?5.4:4.6}))
export const fences=[
 [-4.25,57,-4.6,49],[-4.6,49,-9,50], [4.5,55,5.4,44],[5.4,44,12,48],
 [-5.2,41,-7.7,31],[-7.7,31,-12,35],[7,36,8.5,28],[8.5,28,15,29],
 [-4,17,-23,14],[3.5,16.5,15,20],[-5,-5,-17,-6],[5,-4,10,-5],
 [-25,-8,-38,-9],[7,-21,18,-14],[17,-15,25,-13],
 [31,49,47,45],[-47,33,-40,40],[-40,40,-38,52],[-70,17,-63,16],
 [33,-27,42,-25],[48,-27,55,-27],[-43,-37,-30,-39],[-70,-46,-81,-40]
]
export const lanterns=[[-4.55,48.6],[5.12,44.1],[-6.4,35],[8.1,28.7],[-3.3,16],[3.3,16],[-3.4,-5],[3.3,-5],[-10,-24],[5,-20],[19,33],[-26,33],[26,-13],[-24,-9],[61,16],[-53,14],[-53,-9],[61,-6],
 [-12,56],[-28,58],[-60,50],[-60,56],[-64,32],[-60,15],[-61,-12],[14,54],[27,58],[43,50],[64,59],[64,65],[75,56],[69,18],[68,-7]]
export const sites=[
 {x:0,z:54,name:'禾木村',type:'village',description:'沿灯笼长街向北过桥。村口的雪道向西通往冬市，向东通往新村。'},
 {x:0,z:5,name:'禾木桥',type:'bridge',description:'横跨禾木河的原木桥。北边的村落外有冰岩魔像巡守。'},
 {x:-56,z:-49,name:'白桦林',type:'birch',description:'桦林里常有霜狼出没。穿过林地向西北走，能找到古老的星盘。'},
 {x:10,z:-111,name:'霜龙谷',type:'dragon',description:'高耸冰棱环绕的龙巢。清除北岸的魔像后，霜魇会在此苏醒。'},
 {x:94,z:58,name:'牧冬营地',type:'camp',description:'雪原上的毡房与篝火。向西沿雪道返回驿站。'},
 {x:-99,z:65,name:'落日坡',type:'sunset',description:'冬市以西的林间缓坡，守着一枚绿晶的魔像就在附近。'},
 {x:108,z:-85,name:'寒星湖',type:'lake',description:'沿东桥北上，循冰面裂纹寻找湖心的绿晶。'},
 {x:-1,z:128,name:'观景台',type:'lookout',description:'循村口雪道向南登高。彩旗之间可以俯瞰整个村庄。'},
 {x:-50,z:53,name:'老村冬市',type:'market',description:'西边牌楼下的冬季集市。穿过布篷之间的街道，沿西桥去看水磨。',yaw:Math.PI/2},
 {x:56,z:62,name:'新村驿站',type:'inn',description:'往返牧冬营地的商旅在此补给。北行过东桥可抵达寒星湖。',yaw:-Math.PI/2},
 {x:-69,z:-6,name:'河湾水磨',type:'mill',description:'西桥上游的水磨坊。走上木码头，看轮叶带起的水花。',yaw:1.88},
 {x:-103,z:-111,name:'星辉石阵',type:'shrine',description:'击败守阵魔像，在星盘旁依次施放冰、火、雷，永久提升 60 点魔力上限。'}
]
export const shrine=sites.find(s=>s.type==='shrine')
export const monoliths=Array.from({length:8},(_,i)=>{
  const a=(i+.5)*PI/4
  return {x:shrine.x+sin(a)*8,z:shrine.z+cos(a)*8,yaw:a,scale:i%2?.89:1.14}
})
// Non-cabin scenery uses the same footprints for movement, sight and snow.
// Each entry is [centre X, centre Z, half-width, half-depth, top above terrain].
export const fixtures=[
  ...[-56,-51.5,-47].flatMap(x=>[48,58].map(z=>[x,z,1.85,1.3,3.1])),
  ...[[51,57],[56,57],[61,67]].map(([x,z])=>[x,z,1.85,1.3,3.1]),
  [-44.2,50.3,.28,.28,4.5],[-44.2,55.7,.28,.28,4.5],
  [-78,-3.59,4.1,3.06,6.65],[-79.4,4.05,3,1.4,5.65],
  ...monoliths.map(o=>[o.x,o.z,.82*o.scale,.82*o.scale,5.3*o.scale])
]
export function inPlaza(x,z){
  return (abs(x+51)<10&&abs(z-53)<8)||(abs(x-56)<9&&abs(z-62)<8)
    ||(x>-85&&x< -68&&z>-10&&z<6)||hypot(x-shrine.x,z-shrine.z)<13
}
export const onPier=(x,z)=>x>=-75.55&&x<=-73.1&&z>=-.55&&z<=3.85
export const crystals=[[-4.4,39],[5,19],[-24,30],[32,15],[0,-15],[24,-35],[-51,-34],[-71,18],[93,55],[-97,61],[109,-86],[6,124]].map(([x,z])=>({x,z}))
export const lake=(x,z)=>hypot((x-108)*.84,z+86)
function raw(x,z) {
  const d=shore(x,z)
  const h=1+smooth(10,74,d)*6.5+smooth(80,164,d)*7
    +(sin(x*.078+z*.03)*1.45+cos(.109*z+x*.043)*1.08+sin(z*.24)*sin(x*.19)*.54)*smooth(11,48,d)*(.37+.63*smooth(4,40,abs(x)))
    +smooth(31,148,abs(x))*(7+5*sin(.066*x+.056*z)+3*cos(z*.12))
    +smooth(87,167,z)*10+smooth(148,194,Math.max(abs(z),abs(x)))*(8+2*sin(.113*x+.063*z)+2*cos(.199*x-.06*z))
    +(.09*sin(x*1.15+z*.21)+.08*cos(z*.81+x*.33))*(.14+.86*smooth(1.85,4.5,abs(x-road(z))))
  const bank=smooth(5.9+sin(x*.42)*.42,9.1+cos(x*.31)*.45,d)
  const land=-.55+bank*(h+.55)
  return land+(8-land)*(1-smooth(17,32,lake(x,z)))
}
const clearings=[[-50,53,9,7,raw(-50,53)], [56,62,7.5,7,raw(56,62)],[-78,-4.2,6,3.8,1.65]]
const altarY=raw(shrine.x,shrine.z)
for(const h of houses) h.y=raw(h.x,h.z)
export function terrain(x,z){
  let y=raw(x,z)
  for(const [cx,cz,w,d,level] of clearings){
    const gap=Math.max(abs(x-cx)-w,abs(z-cz)-d)
    if(gap<10)y+=(level-y)*(1-smooth(0,cx===-78&&z>-.4?3.2:cx===56?10:5,gap))
  }
  if(abs(x-shrine.x)<19&&abs(z-shrine.z)<19)y+=(altarY-y)*(1-smooth(10,18,hypot(x-shrine.x,z-shrine.z)))
  for(const h of houses) {
    const dx=x-h.x,dz=z-h.z
    if(abs(dx)>10 || abs(dz)>10) continue
    let edge=Math.max(abs(h.c*dx-h.s*dz)-4.6*h.scale,abs(h.s*dx+h.c*dz)-4*h.scale)
    y+=(h.y-y)*(1-smooth(-.35,2.55,edge))
  }
  // Meet each raised deck at its exact ends. Blend towards both banks without
  // filling the channel underneath the bridge.
  for(const b of bridges){
    const dx=abs(x-b.x),edge=abs(z-b.z)-b.length/2
    if(dx>b.width/2+2||edge< -2||edge>7)continue
    const ramp=(1-smooth(b.width/2-.4,b.width/2+2,dx))*smooth(-2,-.4,edge)*(1-smooth(.2,7,edge))
    y+=(b.y-y)*ramp
  }
  return y
}
export function height(x,z) {
  if(onPier(x,z))return 1.7
  for(const b of bridges) if(abs(x-b.x)<=b.width/2 && abs(z-b.z)<=b.length/2) return b.y+.022
  return Math.max(.07,terrain(x,z),lake(x,z)<17?8.05:-1)
}
export function distance(a,b){return hypot(a.x-b.x,a.z-b.z)}
export function area(p) {
  for(let i=8;i<sites.length;i++)if(distance(p,sites[i])<15)return sites[i].name
  if(shore(p.x,p.z)<10) return Math.abs(p.x)<4?'禾木桥':'禾木河'
  if(abs(p.x)<48&&p.z>-36&&p.z<67) return '禾木村'
  return sites.reduce((a,b)=>distance(a,p)<distance(b,p)?a:b).name
}
export const trees=[]
const rng=randomSeed(19484)
function tree(x,z,h,type=0){trees.push({x,z,h,type,y:terrain(x,z)})}
for(const a of [
 [-7,52,11],[7.6,49,10.8],[9.2,52,9],[5.95,48.2,7.4,1],[-5.3,46.4,9.6,1],[-14,51,13],
 [-16.7,41,12],[-9,37,8],[-8,35,9.7,1],[6.5,36.1,8],[9,35,10.9],[8,31,7,1],
 [-11.7,21,11],[19,21,9.2,1],[-24,12,8],[-19,17,10.2],[25,22,10.4],[-5,-14,9],
 [7,-16,9.2,1],[-9,-8,11.7],[-5.8,-8,7.5],[16,-16,13],[-23,52,11]
])tree(...a)
for(let i=0;i<3100;i++) {
  const x=rng()*402-201,z=rng()*402-201
  if(abs(x-road(z))<5.5||shore(x,z)<9||lake(x,z)<18||inPlaza(x,z)||trailDistance(x,z)<3.4||sites.some(s=>hypot(x-s.x,z-s.z)<(s===sites[3]?19:7))) continue
  if(abs(x)<20&&z>13&&z<59) continue
  if(bridges.some(b=>abs(b.x-x)<3.7&&abs(b.z-z)<20) || houses.some(h=>hypot(h.x-x,h.z-z)<6.6*h.scale))continue
  if(trees.some(t=>abs(t.x-x)<2.5 && abs(t.z-z)<2.5))continue
  const thick=sin(.063*x+.034*z)+cos(z*.076-x*.025)
  if(thick<-.5&&rng()<.85 || abs(x)<58&&abs(z)<80&&rng()<.5) continue
  tree(x,z,(5+rng()*9)*(1+smooth(128,182,abs(x))*.36),rng()<(hypot(x+56,z+49)<35?.82:.115)?1:0)
}
// Resolve circles versus oriented cabins, trunks and low rails. Snow drifts are walkable.
const obstacles=[
 [-74.8,.63,.4],[-74.68,1.49,.32],
 [-3.67,50.48,.28],[-3.67,49.38,.56],[-6.28,32.97,.59],[-3.68,51.2,.46],[-3.57,52,.37],[4.15,49.9,.5],[4.02,50.65,.5],[4.2,49.1,.5],[4.35,46.6,.52],[4.38,47.35,.52],
 [98,55,1.65],[98.5,61,1.65],[91,62,1.65],[95.8,58.5,.65],
 [-7,-108,1.65],[-4,-122,1.65],[3,-128,1.65],[17,-128,1.65],[24,-122,1.65],[27,-108,1.65],
 [-7,-116,.98],[0,-125,.98],[20,-125,.98],[27,-116,.98]
]
const rails=[...fences,[-4,125,-8,128],[-8,128,-8,132],[2,125,6,128],[6,128,6,132]]
const trunks=new Map()
const key=(x,z)=>Math.floor(x/8)*1024+Math.floor(z/8)
for(const t of trees) {
  let id=key(t.x,t.z)
  if(!trunks.has(id))trunks.set(id,[])
  trunks.get(id).push(t)
}
export function move(p,dx,dz,r=.4,buildings=null) {
  let x=clamp(p.x+dx,-limit,limit),z=clamp(p.z+dz,-limit,limit)
  if(buildings){
    const resolved=buildings.resolve(x,z,r)
    x=resolved.x;z=resolved.z
  }
  if(!buildings)for(const h of houses) {
    const a=x-h.x,b=z-h.z
    if(abs(a)>10||abs(b)>10)continue
    const u=h.c*a-h.s*b,v=h.s*a+h.c*b
    const w=4.33*h.scale+r-abs(u),d=3.53*h.scale+r-abs(v)
    if(w>0&&d>0){
      if(w<d){x+=h.c*w*Math.sign(u||1); z-=h.s*w*Math.sign(u||1)}
      else {x+=h.s*d*Math.sign(v||1);z+=h.c*d*Math.sign(v||1)}
    }
  }
  const push=(a,b,radius)=>{
    let x1=x-a,z1=z-b,l=hypot(x1,z1)
    if(l<.0001)x=a+radius
    else if(l<radius){x+=x1*(radius/l-1);z+=z1*(radius/l-1)}
  }
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const local=trunks.get(key(x+i*8,z+j*8))
    if(local)for(const t of local)push(t.x,t.z,r+t.h*.022)
  }
  for(const [a,b] of lanterns)push(a,b,r+.12)
  for(const [a,b,radius] of obstacles)push(a,b,r+radius)
  if(!p.airborne && p.kind!=='dragon'){
    for(const [a,b,c,d] of rails){
      if(abs(x-a)>21||abs(z-b)>21)continue
      const u=c-a,v=d-b,f=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v))
      push(a+u*f,b+v*f,r+.07)
    }
  }
  for(const [cx,cz,w,d] of fixtures){
    const ax=x-cx,az=z-cz,dx=w+r-abs(ax),dz=d+r-abs(az)
    if(dx<=0||dz<=0)continue
    if(dx<dz)x+=Math.sign(ax||1)*dx
    else z+=Math.sign(az||1)*dz
  }
  p.x=x;p.z=z
}
export function fixtureWall(x,y,z){
  return fixtures.some(([cx,cz,w,d,h])=>abs(x-cx)<w&&abs(z-cz)<d&&y<height(cx,cz)+h)
}
export function wall(x,y,z){
  return fixtureWall(x,y,z)||houses.some(h=>{
    const a=x-h.x,b=z-h.z
    if(abs(a)>10||abs(b)>10||y>h.y+6.6*h.scale)return false
    return abs(h.c*a-h.s*b)<5.18*h.scale && abs(h.s*a+h.c*b)<4.22*h.scale
  })
}
