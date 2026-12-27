// Snow is stored in metres of water equivalent. Ice is expressed the same way
// internally, so thawing, refreezing and settling cannot create extra water.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const key=(x,z)=>Math.floor(x)*65536+Math.floor(z)+32768
const point=k=>[Math.floor(k/65536)+.5,k-Math.floor(k/65536)*65536-32767.5]
const fresh=()=>({snow:.003,water:0,ice:0,density:120,heat:0})
function thaw(c,mass){
 const snow=Math.min(c.snow,mass),ice=Math.min(c.ice,mass-snow)
 c.snow-=snow;c.ice-=ice;c.water+=snow+ice
}
function freeze(c,mass){
 const amount=Math.min(c.water,mass)
 c.ice+=amount;c.water-=amount
}
function addSnow(c,mass){
 if(mass<=0)return
 c.density=(c.snow+mass)/(c.snow/c.density+mass/105)
 c.snow+=mass
}
export function exchange(c,temp,snow,hours){
 addSnow(c,snow)
 c.density=Math.min(420,c.density+(420-c.density)*(1-Math.exp(-hours*(temp>0?.08:.018))))
 if(temp>0)thaw(c,temp*.0011*hours)
 else freeze(c,-temp*.0016*hours)
 c.heat*=Math.exp(-hours*2)
}
export function createNature(elevation=()=>0){
 const air={temp:-6,snow:.25,windX:1,windZ:0,roof:.025,branches:.012}
 const zones=Array.from({length:8},fresh),patches=new Map(),tracks=new Map(),shade=new Map()
 let revision=0
 const heights=new Map()
 function bed(x,z){
  const k=key(x,z)
  if(!heights.has(k)){
   if(heights.size>=12000)heights.clear()
   heights.set(k,elevation(x,z))
  }
  return heights.get(k)
 }
 let elapsedHours=0,time=0,burial=0,runoff=0,solar=0,carry=0
 function zone(x,z){
  const shelter=shade.get(key(x/3,z/3))||0
  return shelter+(x>65?4:0)
 }
 function shelter(x,z,r){
  for(let i=-r;i<=r;i+=2)for(let j=-r;j<=r;j+=2){
   if(Math.hypot(i,j)>r)continue
   shade.set(key((x+i)/3,(z+j)/3),j<0?1:i>0?2:3)
  }
 }
 function temperature(i){
  return air.temp-(i>=4?3:0)+solar*(i%4===1?.6:4.5)
 }
 function patch(x,z){
  const k=key(x,z)
  if(!patches.has(k)){
   if(patches.size>=1500)patches.delete(patches.keys().next().value)
   patches.set(k,{...zones[zone(x,z)]})
  }
  return patches.get(k)
 }
 function sample(x,z){
  const i=zone(x,z),c=patches.get(key(x,z))||zones[i],track=trackAt(x,z)
  return {temp:temperature(i)+c.heat,depth:Math.min(.65,c.snow*1000/c.density)*(1-.53*track),water:c.water,ice:c.ice/.917,track,density:c.density}
 }
 // Bilinear reconstruction at patch boundaries for the rendered wet/snow field.
 function smoothSample(x,z){
  const u=Math.floor(x-.5)+.5,v=Math.floor(z-.5)+.5
  const a=sample(u,v),b=sample(u+1,v),c=sample(u,v+1),d=sample(u+1,v+1)
  const s=x-u,t=z-v
  const mix=(p,q,r,l)=>(p+(q-p)*s)*(1-t)+(r+(l-r)*s)*t
  const loose=o=>o.depth/(1-.53*o.track)
  const track=trackAt(x,z)
  return {depth:mix(loose(a),loose(b),loose(c),loose(d))*(1-.53*track),track,
   water:mix(a.water,b.water,c.water,d.water),ice:mix(a.ice,b.ice,c.ice,d.ice)}
 }
 function trackAt(x,z){
  const value=tracks.get(key(x*8,z*8))
  return value===undefined?0:Math.max(0,value-burial)
 }
 function track(x,z,radius=.16,amount=.9){
  const r=Math.ceil(radius*8)
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
   const d=Math.hypot(i,j)/8
   if(d>radius)continue
   const k=key(x*8+i,z*8+j),v=burial+clamp(amount*(1-.46*d/radius),0,1)
   if((tracks.get(k)??-1)>=v)continue
   tracks.delete(k);tracks.set(k,v)
   if(tracks.size>24000)tracks.delete(tracks.keys().next().value)
  }
 }
 function disk(x,z,r,fn){
  for(let i=Math.floor(x-r);i<=x+r;i++)for(let j=Math.floor(z-r);j<=z+r;j++){
   const f=1-Math.hypot(i+.5-x,j+.5-z)/(r+.5)
   if(f>0)fn(patch(i+.5,j+.5),f,i+.5,j+.5)
  }
 }
 function deposit(x,z,metres,r=1){disk(x,z,r,(c,f)=>addSnow(c,metres*.105*f))}
 function spell(k,x,z,r){
  revision++
  let moved=0
  disk(x,z,r,(c,f,u,v)=>{
   if(k==='f'||k==='t'||k==='i'){
    const h=k==='t'?2:k==='i'?16:23
    c.heat=clamp(c.heat+h*f,-30,40);thaw(c,h*.0015*f)
   }
   if(k==='r'){c.heat=-15*f;freeze(c,.04*f)}
   if(k==='o'||k==='i'){c.density=Math.min(480,c.density+270*f);track(u,v,.62,f)}
   if(k==='u'||k==='i'){const m=c.snow*.7*f;moved+=m;c.snow-=m}
  })
  if(moved){
   for(let j=0;j<12;j++){
    const a=j*Math.PI/6
    addSnow(patch(x+Math.cos(a)*r+(k==='u'?r:0),z+Math.sin(a)*r),moved/12)
   }
  }
 }
 function drain(h){
  // Two passes so outflow cannot travel across multiple cells in one tick.
  const flow=[]
  for(const [k,c] of patches){
   if(c.water<.0005)continue
   const [x,z]=point(k)
   let low=bed(x,z)+c.water,target
   for(const [u,v] of [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){
    const level=bed(u,v)+(patches.get(key(u,v))||zones[zone(u,v)]).water
    if(level<low-.0001){low=level;target=[u,v]}
   }
   if(target){
    const m=Math.min(c.water*.4,(bed(x,z)+c.water-low)*.25)*Math.min(1,h*12)
    c.water-=m;flow.push([...target,m])
   }
  }
  for(const [x,z,m] of flow)patch(x,z).water+=m
 }
 function integrate(h,hour,intensity){
  elapsedHours+=h
  const sun=Math.max(0,Math.sin((hour-7)*Math.PI/12))
  solar=sun*(1-intensity*.9)
  air.temp=-6+6.8*Math.cos((hour-14)*Math.PI/12)-intensity*3
  air.snow=intensity
  const speed=(1.2+intensity**2*8)*(.87+.2*Math.sin(elapsedHours*5))
  air.windX=speed*Math.cos(.56*Math.sin(elapsedHours*.7));air.windZ=speed*Math.sin(.56*Math.sin(elapsedHours*.7))
  const precipitation=.0048*intensity**1.5*h
  const snow=precipitation*clamp(1-air.temp/2,0,1)
  burial+=snow/.004+Math.max(0,temperature(0))*h*.026
  function evolve(c,i){
   const wind=i%4===2?1:i%4===3?-1:0
   c.water+=precipitation-snow
   exchange(c,temperature(i)+c.heat,snow*(1+wind*speed*.035),h)
   const loss=Math.max(0,c.water-.003)*(1-Math.exp(-h*.9))
   c.water-=loss
   return loss
  }
  runoff=runoff*Math.exp(-h*.6)+evolve(zones[0],0)
  for(let i=1;i<zones.length;i++)evolve(zones[i],i)
  for(const [k,c] of patches)evolve(c,zone(...point(k)))
  drain(h)
  air.roof=Math.max(0,air.roof+snow*8-Math.max(0,temperature(0)+1)*h*.012)
  if(air.roof>.25||air.roof>.09&&temperature(0)>2)air.roof*=.32
  air.branches=clamp(air.branches+snow*5-h*(Math.max(0,air.temp)*.01+Math.max(0,speed-6)*.002),0,.13)
 }
 function advance(hours,endHour,intensity){
  const n=Math.ceil(hours*(hours>=.2?8:24))
  for(let i=0;i<n;i++)integrate(hours/n,(endHour-hours*(n-1-i)/n+48)%24,intensity)
 }
 function tick(dt,climate){
  time+=dt;carry+=dt*climate.rate
  if(carry>=1/360){advance(carry,climate.hour,climate.snow);carry=0}
 }
 function save(){
  return {version:1,time,elapsedHours,burial,runoff,solar,air:{...air},zones:zones.map(c=>({...c})),patches:[...patches].map(([k,c])=>[k,{...c}]),tracks:[...tracks].filter(([,v])=>v>burial)}
 }
 function restore(data){
  const valid=(v,max=1e7,min=0)=>Number.isFinite(v)&&v>=min&&v<=max
  const cell=c=>c&&['snow','water','ice'].every(k=>valid(c[k],10))&&valid(c.heat,50,-50)&&valid(c.density,500,80)
  const pairs=(a,n,check)=>Array.isArray(a)&&a.length<=n&&a.every(e=>Array.isArray(e)&&Number.isSafeInteger(e[0])&&check(e[1]))
  if(data?.version!==1||![data.time,data.elapsedHours,data.burial,data.runoff,data.solar].every(v=>valid(v))||
    !Array.isArray(data.zones)||data.zones.length!==8||!data.zones.every(cell)||!pairs(data.patches,1500,cell)||
    !pairs(data.tracks,24000,v=>valid(v,data.burial+1))||!Object.keys(air).every(k=>valid(data.air?.[k],50,-50))||
    !valid(data.air.snow,1)||!valid(data.air.roof,.4)||!valid(data.air.branches,.14)||!valid(data.solar,1))return false
  ;({time,elapsedHours,burial,runoff,solar}=data)
  for(const k of Object.keys(air))air[k]=data.air[k]
  data.zones.forEach((c,i)=>zones[i]={...c})
  patches.clear();tracks.clear()
  for(const [k,c] of data.patches)patches.set(k,{...c})
  for(const [k,v] of data.tracks)tracks.set(k,v)
  return true
 }
 return {air,sample,smoothSample,trackAt,track,tick,advance,deposit,spell,shelter,save,restore,
  get baseDepth(){return Math.min(.65,zones[0].snow*1000/zones[0].density)},
  get revision(){return revision},
  get time(){return time},get elapsedHours(){return elapsedHours},get runoff(){return runoff},get rise(){return Math.min(.085,runoff*6)}}
}
