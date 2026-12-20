// All spatial data uses metres. North is -Z in both the world and the atlas.
export const limit=168
export const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
export const smooth=(a,b,x)=>{let v=clamp((x-a)/(b-a)); return v*v*(3-2*v)}
export const randomSeed=seed=>()=> (seed=seed*16807%2147483647)/2147483647
const {cos,sin,abs,hypot,PI}=Math
export const river=x=>5+sin(x*.047)*6+sin(x*.078)*2
export const shore=(x,z)=>abs(z-river(x))
export const road=z=>z>12 ? sin((z-12)*.153)*1.02 : z<-12 ? 7*sin((z+12)*.044) : 0
const rawHouses=[
 [-10,44,.69,1.06],[12,40,-.52,1.18],[-15,30,.35,.95],[13,22,-.68,.87],
 [-27,46,1.45,.94],[28,35,.28],[41,24,-.91,.9],[-37,17,1.1,1.21],[-26,21,-.28],
 [-15,-13,.38,1.2],[12,-11,-.51],[25,-5,-.28,.87],[-29,-14,.16,.96],
 [38,-12,-1.3],[22,-21,-.18,1.12],[-42,-22,.25],[8.6,-29,-.2,.94],
 [-51,30,.32,1.16],[52,43,-.8],[67,31,.39],[-63,-27,.58,1.34],
 [47,-33,-.32,1.02],[63,-21,.1,.84],[-25,-45,2.49],[26,-48,.73,.92],
 [-40,65,1.83],[23,69,-1.2,.83],[44,62,-.21],[-79,38,1.92],[88,-33,-.65],
 [-91,-77,.35],[101,75,1.17],[80,88,-.3,.91],[-79,96,-.7,.86]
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
export const lanterns=[[-4.55,48.6],[5.12,44.1],[-6.4,35],[8.1,28.7],[-3.3,16],[3.3,16],[-3.4,-5],[3.3,-5],[-10,-24],[5,-20],[19,33],[-26,33],[26,-13],[-24,-9],[61,16],[-53,14],[-53,-9],[61,-6]]
export const sites=[
 {x:0,z:54,name:'禾木村'}, {x:0,z:5,name:'禾木桥'}, {x:-56,z:-49,name:'白桦林'}, {x:10,z:-111,name:'霜龙谷'},
 {x:94,z:58,name:'牧冬营地'}, {x:-99,z:65,name:'落日坡'}, {x:108,z:-85,name:'寒星湖'}, {x:-1,z:128,name:'观景台'}
]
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
for(const h of houses) h.y=raw(h.x,h.z)
export function terrain(x,z){
  let y=raw(x,z)
  for(const h of houses) {
    const dx=x-h.x,dz=z-h.z
    if(abs(dx)>10 || abs(dz)>10) continue
    let edge=Math.max(abs(h.c*dx-h.s*dz)-4.6*h.scale,abs(h.s*dx+h.c*dz)-4*h.scale)
    y+=(h.y-y)*(1-smooth(-.35,2.55,edge))
  }
  return y
}
export function height(x,z) {
  for(const b of bridges) if(abs(x-b.x)<=b.width/2 && abs(z-b.z)<=b.length/2) return b.y+.022
  return Math.max(.07,terrain(x,z),lake(x,z)<17?8.05:-1)
}
export function distance(a,b){return hypot(a.x-b.x,a.z-b.z)}
export function area(p) {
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
 [7,-16,9.2,1],[-9,-8,11.7],[-5.8,-8,7.5],[16,-16,13],[-23,55,13]
])tree(...a)
for(let i=0;i<3100;i++) {
  const x=rng()*402-201,z=rng()*402-201
  if(abs(x-road(z))<5.5||shore(x,z)<9||lake(x,z)<18||sites.some(s=>hypot(x-s.x,z-s.z)<(s===sites[3]?19:7))) continue
  if(abs(x)<20&&z>13&&z<59) continue
  if(bridges.some(b=>abs(b.x-x)<3.7&&abs(b.z-z)<20) || houses.some(h=>hypot(h.x-x,h.z-z)<6.6*h.scale))continue
  if(trees.some(t=>abs(t.x-x)<2.5 && abs(t.z-z)<2.5))continue
  const thick=sin(.063*x+.034*z)+cos(z*.076-x*.025)
  if(thick<-.5&&rng()<.85 || abs(x)<58&&abs(z)<80&&rng()<.5) continue
  tree(x,z,(5+rng()*9)*(1+smooth(128,182,abs(x))*.36),rng()<(hypot(x+56,z+49)<35?.82:.115)?1:0)
}
// Resolve circles versus oriented cabins, trunks and low rails. Snow drifts are walkable.
const obstacles=[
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
    if(l<radius&&l>.0001){x+=x1*(radius/l-1);z+=z1*(radius/l-1)}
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
  p.x=x;p.z=z
}
export function wall(x,y,z){
  return houses.some(h=>{
    const a=x-h.x,b=z-h.z
    if(abs(a)>10||abs(b)>10||y>h.y+6.6*h.scale)return false
    return abs(h.c*a-h.s*b)<5.18*h.scale && abs(h.s*a+h.c*b)<4.22*h.scale
  })
}
