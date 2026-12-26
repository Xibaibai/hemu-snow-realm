import {limit,shore,bridges,move,distance,road,trailDistance,height} from './land.js'

// The grid is populated lazily and only when the player requests navigation.
// Prefer packed snow and the three bridges to running straight down a bank.
const step=1.5, width=2*limit/step+1, size=width*width
const cost=new Float32Array(size), altitude=new Float32Array(size)
const cell=p=>Math.round((p.z+limit)/step)*width+Math.round((p.x+limit)/step)
const point=id=>({x:(id%width)*step-limit,z:Math.floor(id/width)*step-limit})
const directions=[-1,1,-width,width,-width-1,-width+1,width-1,width+1]

function open(p,r=.64){
  const q={...p}
  move(q,0,0,r)
  return distance(p,q)<.005
}
function weight(id){
  if(cost[id])return cost[id]
  const p=point(id)
  if(shore(p.x,p.z)<9&&!bridges.some(b=>Math.abs(p.x-b.x)<b.width/2-.37&&Math.abs(p.z-b.z)<=b.length/2+.2))return cost[id]=Infinity
  if(!open(p,.81))return cost[id]=Infinity
  altitude[id]=height(p.x,p.z)
  const d=Math.min(trailDistance(p.x,p.z),Math.abs(p.x-road(p.z)))
  return cost[id]=d<1.2?1:d<2.25?1.13:1.62
}
// An endpoint can be on a narrow lane, or in the shallows. Verify its short
// link to the main grid with the actual player radius, including low rails.
function clearLink(a,b){
  const steps=Math.ceil(distance(a,b)/.31)
  for(let i=1;i<=steps;i++){
    const k=i/steps
    if(!open({x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k},.4))return false
  }
  return true
}
function connected(id){
  const seen=new Set([id])
  for(const cur of seen){
    for(let i=0;i<4;i++){
      const next=cur+directions[i]
      if(next<0||next>=size||Math.abs(next%width-cur%width)>1||seen.has(next))continue
      if(!Number.isFinite(weight(next))||Math.abs(altitude[next]-altitude[cur])>1.93)continue
      seen.add(next)
      if(seen.size>=16)return true
    }
  }
  return false
}
function closest(p){
  const base=cell(p)
  let best=-1,d=Infinity,fallback=-1,nearest=Infinity
  for(let r=0;r<=8;r++){
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      if(Math.max(Math.abs(i),Math.abs(j))!==r)continue
      const id=base+j*width+i
      if(id<0||id>=size||Math.abs(id%width-base%width)>r||!Number.isFinite(weight(id)))continue
      const m=distance(p,point(id))
      if(m>=d||!connected(id))continue
      if(m<nearest){nearest=m;fallback=id}
      if(clearLink(p,point(id))){best=id;d=m}
    }
    if(d<step*(r+.5))break
  }
  return best<0?fallback:best
}

export function planTrail(from,goal){
  const start=closest(from),end=closest(goal)
  if(start<0||end<0)return []
  const best=new Float32Array(size).fill(Infinity)
  const prev=new Int32Array(size).fill(-1),heap=[]
  const xEnd=end%width,zEnd=Math.floor(end/width)
  function offer(id,cost,parent){
    best[id]=cost
    prev[id]=parent
    const h=Math.hypot(id%width-xEnd,Math.floor(id/width)-zEnd)
    const entry={id,cost:best[id],rank:cost+h}
    let i=heap.length
    while(i>0){
      const up=(i-1)>>1
      if(heap[up].rank<=entry.rank)break
      heap[i]=heap[up];i=up
    }
    heap[i]=entry
  }
  function poll(){
    const root=heap[0],tail=heap.pop()
    if(heap.length){
      let i=0
      while(i*2+1<heap.length){
        let child=i*2+1
        if(child+1<heap.length&&heap[child+1].rank<heap[child].rank)child++
        if(heap[child].rank>=tail.rank)break
        heap[i]=heap[child];i=child
      }
      heap[i]=tail
    }
    return root
  }
  offer(start,0,-1)
  while(heap.length){
    const {id,cost}=poll()
    if(cost!==best[id])continue
    if(id===end){
      const path=[]
      for(let i=id;i>=0;i=prev[i])path.push(point(i))
      path.reverse()
      if(distance(path.at(-1),goal)>.01&&clearLink(path.at(-1),goal))path.push({x:goal.x,z:goal.z})
      return path
    }
    for(let i=0;i<directions.length;i++){
      const next=id+directions[i]
      if(next<0||next>=size||Math.abs(next%width-id%width)>1||best[next]<=cost+1)continue
      const w=weight(next)
      if(!Number.isFinite(w))continue
      const slope=Math.abs(altitude[next]-altitude[id])
      const n=cost+w*(i<4?1:Math.SQRT2)+slope*.41
      if(n>=best[next]||slope>1.93)continue
      if(i>=4){
        const side=id+(next%width-id%width)
        if(!Number.isFinite(weight(side))||!Number.isFinite(weight(next-side+id)))continue
      }
      offer(next,n,id)
    }
  }
  return []
}

// Follow a selected point or the tea delivery. Recompute only after a real
// detour, never as the result of camera motion.
export function createRouteTracker(){
  let last=null,trail=[],lastAttempt=null
  const empty=[]
  return (p,goal)=>{
    if(!goal){last=null;return empty}
    let min=Infinity,nearest=0
    for(let i=0;i<trail.length;i++){
      const d=distance(p,trail[i])
      if(d<min){nearest=i;min=d}
    }
    if(last!==goal||(min>4.5&&(!lastAttempt||distance(p,lastAttempt)>4))){
      last=goal
      lastAttempt={x:p.x,z:p.z}
      trail=planTrail(p,goal)
    }else if(nearest>0)trail=trail.slice(nearest)
    return trail
  }
}
