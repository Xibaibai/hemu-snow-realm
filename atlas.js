import {limit,houses,sites,routes,terrain,trees,bridges,river,crystals,distance,randomSeed} from './land.js'
const span=limit+10, tau=Math.PI*2
const labelHits=new WeakMap()
const siteArt={
  village:'M-7 0L0-6 7 0M-5-1V5H5V-1M-1 5V1H1V5M3-4V-6',
  bridge:'M-7 3Q0-6 7 3M-7 0Q0-9 7 0M-6-3V5M6-3V5M-3 5H3',
  birch:'M0-7L-5 0H-3L-6 4H6L3 0H5ZM0 4V7',
  dragon:'M0 6L-4 1 -6-6 -2-3 0-6 2-3 6-6 4 1ZM-2 0L0 2 2 0',
  camp:'M-7 5L2-6M7 5L-2-6M-7 5H7M-2 5L0 1 2 5',
  sunset:'M-7 2H7M-4 2A4 4 0 0 1 4 2M0-6V-4M-6-4L-5-3M6-4L5-3M-4 5H4',
  lake:'M-7 0Q-5-2-3 0T1 0T5 0L7-1M-7 4Q-5 2-3 4T1 4T5 4L7 3M-4-4H3',
  lookout:'M-5 6V-6M-4-5L6-3 -4 0M-7 6H-2',
  market:'M-7-1L-5-5H5L7-1Q5 2 2-1Q0 2-2-1Q-5 2-7-1M-5 0V5H5V0M-2 5V2H1V5',
  inn:'M-6-5V6M-6 0H5V6M-6 3H5M-3-3H-1M2-2H5V0',
  mill:'M-6 0A6 6 0 1 1 6 0A6 6 0 1 1-6 0M0-6V6M-6 0H6M-4-4L4 4M-4 4L4-4',
  shrine:'M-6 6L-5-2 -3-3 -2 6M2 6L3-3 5-2 6 6M0-7L2-4 0-1 -2-4Z'
}
// Expose the same symbol shapes in the location directory and on the map.
export const siteIcon=type=>siteArt[type]||siteArt.lookout
const paths=new Map()
function cartography(){
  const size=1024,r=size/(span*2),rand=randomSeed(89512)
  const paper=document.createElement('canvas')
  paper.width=paper.height=size
  const g=paper.getContext('2d')
  // Sample each height once and use the same neighbours for the relief and isolines.
  const n=size/2, step=2*span/n, grid=new Float32Array((n+1)*(n+1))
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)
    grid[j*(n+1)+i]=terrain(i*step-span,j*step-span)
  const raster=g.createImageData(n,n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*(n+1)+i, y=grid[k],dx=grid[k+1]-y,dz=grid[k+n+1]-y
    const shadow=Math.max(-46,Math.min(34,(dx+dz)*57))
    const slope=Math.abs(dx)+Math.abs(dz)
    const ink=Math.min(1,Math.max(0,(slope*.64-Math.abs(y-Math.round(y/3)*3))*5))
    const grain=rand()*10-5+shadow-ink*23,shade=Math.min(33,y)*.97
    const a=4*(i+j*n)
    raster.data[a]=235-shade*2.15+grain
    raster.data[a+1]=242-shade*1.28+grain
    raster.data[a+2]=234-shade*.53+grain
    raster.data[a+3]=255
  }
  g.putImageData(raster,0,0)
  g.drawImage(paper,0,0,n,n,0,0,size,size)
  g.translate(size/2,size/2);g.scale(r,r)
  g.lineCap=g.lineJoin='round'
  function line(points,c,w){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath()
    for(const [x,y] of points)g.lineTo(x,y)
    g.stroke()
  }
  function poly(points,c){
    g.fillStyle=c;g.beginPath()
    for(const [x,y] of points)g.lineTo(x,y)
    g.closePath();g.fill()
  }
  const course=Array.from({length:370},(_,i)=>[i-185,river(i-185)])
  for(const [w,c] of [[17,'#f9ffff'],[14.1,'#759ca5'],[12.8,'#bce2e1'],[10.5,'#83c4d0'],[7.1,'#64aec2']])line(course,c,w)
  for(let i=0;i<104;i++){
    const start=rand()*356-178,d=rand()*10-5
    line(Array.from({length:4},(_,j)=>[start+j,river(start+j)+d]),'#e7ffffa1',.4)
  }
  for(const [radius,color] of [[18.1,'#fff'],[17.35,'#719eb2'],[16.8,'#a9dadd'],[15.55,'#72bbc9']]){
    g.fillStyle=color;g.beginPath()
    g.ellipse(108,-86,radius/.84,radius,0,0,tau);g.fill()
  }
  for(let i=0;i<26;i++){
    const x=rand()*25+92,y=rand()*18-95
    line([[x,y],[x+rand()*3+2,y]],'#defaff99',.62)
  }
  // Render in north-to-south order, like small ink stamps on the paper.
  for(const t of [...trees].sort((a,b)=>a.z-b.z)){
    const s=t.h*.21, x=t.x,z=t.z
    if(Math.abs(x)>span||Math.abs(z)>span)continue
    g.save();g.translate(x,z);g.scale(s,s)
    g.fillStyle='#3e667428';g.beginPath();g.ellipse(.46,.7,1.17,.57,.25,0,tau);g.fill()
    if(t.type){
      g.fillStyle='#af8953';g.beginPath();g.ellipse(0,-.25,.94,1.14,0,0,tau);g.fill()
      g.fillStyle='#e9c985';g.beginPath();g.ellipse(-.14,-.45,.74,.91,0,0,tau);g.fill()
      line([[0,1.13],[0,-.55]],'#99744f',.2)
    }else{
      poly([[0,-1.6],[-.78,-.04],[-.51,-.04],[-1.04,.85],[.95,.85],[.51,-.04],[.75,-.04]],'#426e77')
      poly([[0,-1.6],[-.78,-.04],[-.51,-.04],[-1.04,.85],[0,.61]],'#81aca5')
      poly([[0,-1.6],[-.59,-.45],[0,-.69],[.54,-.45]],'#e5f1ec')
    }
    g.restore()
  }
  for(const [color,width] of [['#92673999',4.2],['#fff8e2',3.5],['#dcb97e',1.83]])
    for(const path of routes)line(path,color,width)
  for(const b of bridges){
    g.fillStyle='#634534';g.fillRect(b.x-b.width*.5,b.z-b.length*.5,b.width,b.length)
    g.fillStyle='#e7bb7a';g.fillRect(b.x-1.55,b.z-b.length*.5,3.1,b.length)
    for(let z=b.z-b.length*.5;z<b.z+b.length*.5;z+=1.64)
      line([[b.x-1.5,z],[b.x+1.5,z]],'#996441',.38)
  }
  for(const h of houses){
    g.save();g.translate(h.x,h.z);g.rotate(-h.yaw);g.scale(h.scale,h.scale)
    g.fillStyle='#38576151';g.fillRect(-4,-2.5,10.6,7.8)
    g.fillStyle='#5a453d';g.fillRect(-4.65,-3.55,9.3,7.1)
    g.fillStyle='#d28d4f';g.fillRect(-4,-3,4.2,6)
    g.fillStyle='#97593a';g.fillRect(.2,-3,3.8,6)
    line([[.1,-3],[.1,3]],'#f6dbac',.67)
    line([[-3.8,-2.8],[3.8,-2.8]],'#fffbeb',.55)
    g.restore()
  }
  const edge=g.createRadialGradient(0,0,115,0,0,240)
  edge.addColorStop(0,'#22486600');edge.addColorStop(1,'#31506c70')
  g.fillStyle=edge;g.fillRect(-span,-span,2*span,2*span)
  return paper
}
function shape(g,x,y,r,c,line='#fff7df',sides=0) {
  g.beginPath()
  if(!sides)g.arc(x,y,r,0,tau)
  else for(let j=0;j<=sides;j++) g.lineTo(x+Math.sin(j*tau/sides)*r,y-Math.cos(j*tau/sides)*r)
  g.closePath();g.fillStyle=c;g.fill()
  g.lineWidth=1.6;g.strokeStyle=line;g.stroke()
}
function compass(g,scale){
  g.save();g.translate(457,55)
  shape(g,0,0,19,'#e2eeedbb','#355c71')
  for(let i=0;i<8;i++){
    const r=i%2?13:24
    g.beginPath();g.moveTo(-3,0);g.lineTo(0,-r);g.lineTo(3,0)
    g.fillStyle=i===0?'#a35632':'#345a71';g.fill()
    g.rotate(tau/8)
  }
  shape(g,0,0,3,'#f3ca83','#fff4d1')
  g.textAlign='center';g.fillStyle='#193d53';g.font='bold 13px Georgia'
  g.fillText('N',0,-27)
  g.translate(-431,430)
  const step=25*scale
  g.lineWidth=1;g.strokeStyle='#1d4053'
  for(let i=0;i<2;i++){
    g.fillStyle=i?'#fff9e4':'#244555'
    g.fillRect(step*i,0,step,4);g.strokeRect(step*i,0,step,4)
  }
  g.font='bold 11px Georgia';g.fillStyle='#153949'
  g.fillText('0',0,-3);g.fillText('50 m',step*2,-3)
  g.restore()
}
function drawSite(g,x,y,s,visited,selected){
  g.save();g.translate(x,y)
  if(selected)shape(g,0,0,17,'#ffedacaa','#b37925')
  shape(g,0,0,11.2,visited?'#144e6a':'#62747b',visited?'#fff0b8':'#f6f9f7')
  if(!paths.has(s.type))paths.set(s.type,new Path2D(siteIcon(s.type)))
  g.lineWidth=1.42;g.strokeStyle=visited?'#ffe399':'#fff'
  g.stroke(paths.get(s.type));g.restore()
}
function drawNames(g,canvas,points,blocked,selected){
  const hits=[]
  g.font='bold 13.5px "Microsoft YaHei", sans-serif'
  g.textAlign='center';g.textBaseline='middle'
  for(let i=0;i<sites.length;i++){
    const {name}=sites[i], [x,y]=points[i]
    const w=g.measureText(name).width/2+4
    // Try the empty side before allowing a name to cover a pickup or a monster.
    const offsets=[[0,-23],[0,23],[w+14,0],[-w-14,0],[w+8,-15],[-w-8,-15],[w+8,15],[-w-8,15]]
    let best=null
    for(const [dx,dy] of offsets){
      const cx=x+dx,cy=y+dy
      if(cx-w<14||cx+w>498||cy<22||cy>490)continue
      let cost=0
      for(const [a,b,r] of blocked){
        if(Math.abs(cx-a)<w+r&&Math.abs(cy-b)<9+r)cost+=r
      }
      for(const hit of hits)if(Math.abs(cx-hit.x)<w+hit.w&&Math.abs(cy-hit.y)<19)cost+=100
      if(!best||best.cost>cost)best={x:cx,y:cy,cost,w,site:i}
      if(!cost)break
    }
    if(!best)continue
    hits.push(best)
    g.strokeStyle=i===selected?'#fff0ac':'#f1f9f6';g.lineWidth=3.8
    g.strokeText(name,best.x,best.y)
    g.fillStyle=i===selected?'#84442b':'#1a3448'
    g.fillText(name,best.x,best.y)
  }
  labelHits.set(canvas,hits)
}
export function createAtlas() {
  const paper=cartography()
  return function draw(canvas,game,full=false,selected=-1){
    const g=canvas.getContext('2d'),{player:p,enemies,goal,taken,visited,yaw}=game
    const size=full?512:180,center=size/2
    const scale=full?center/span:1.72
    const x0=center-(full?0:p.x*scale),z0=center-(full?0:p.z*scale)
    const pos=({x,z})=>[x0+x*scale,z0+z*scale]
    g.setTransform(canvas.width/size,0,0,canvas.width/size,0,0)
    g.lineCap=g.lineJoin='round';g.textBaseline='alphabetic'
    g.fillStyle='#92b8cc';g.fillRect(0,0,size,size)
    g.drawImage(paper,x0-span*scale,z0-span*scale,2*span*scale,2*span*scale)
    const points=sites.map(pos)
    if(!full){
      const gradient=g.createRadialGradient(center,center,4,center,center,75)
      gradient.addColorStop(0,'#f6fcffce');gradient.addColorStop(1,'#ffffff00')
      g.fillStyle=gradient;g.beginPath();g.moveTo(center,center);g.arc(center,center,75,-Math.PI/2-yaw-.68,-Math.PI/2-yaw+.68);g.fill()
      points.forEach(([x,y],i)=>{
        if(Math.hypot(x-center,y-center)>14&&Math.hypot(x-center,y-center)<83)
          shape(g,x,y,5.7,visited.has(i)?'#144e6a':'#65767c','#fff7df',4)
      })
    }else{
      g.lineWidth=1;g.strokeStyle='#274f6688'
      g.strokeRect(14,14,size-28,size-28)
      compass(g,scale)
    }
    if(game.trail?.length){
      g.save();g.beginPath();g.moveTo(...pos(p))
      for(const point of game.trail)g.lineTo(...pos(point))
      g.lineWidth=full?4.5:3.5;g.strokeStyle='#804724';g.stroke()
      g.lineWidth=full?2.4:1.8;g.strokeStyle='#ffe98f';g.setLineDash([4,3]);g.stroke();g.restore()
    }
    const blocked=full?points.map(([x,y])=>[x,y,12]):null
    if(full)points.forEach(([x,y],i)=>drawSite(g,x,y,sites[i],visited.has(i),selected===i))
    // An uncollected crystal and a guardian often share the exact landmark point.
    // Keep their symbols visible at opposite edges of its medallion.
    const occupied=new Map()
    function marker(obj,r,c,line,n){
      let [x,y]=pos(obj)
      if(x<-r||x>size+r||y<-r||y>size+r)return
      if(full){
        const index=points.findIndex(([a,b])=>Math.hypot(a-x,b-y)<11+r)
        if(index>=0){
          const [a,b]=points[index],count=occupied.get(index)||0
          const angle=n?2.38:-.74+count*.7
          if(!n)occupied.set(index,count+1)
          x=a+Math.cos(angle)*15;y=b+Math.sin(angle)*15
        }
      }
      shape(g,x,y,r,c,line,n)
      if(full)blocked.push([x,y,r])
    }
    for(const e of enemies)if(e.hp)marker(e,e.kind==='dragon'?6.5:4.45,'#c23939','#fff5de')
    crystals.forEach((c,i)=>{if(!taken.has(i))marker(c,5,'#26efc8','#17495c',4)})
    if(full){
      blocked.push([...pos(p),12])
      if(goal)blocked.push([...pos(goal),10])
      drawNames(g,canvas,points,blocked,selected)
    }
    if(goal){
      let [x,y]=pos(goal)
      const d=Math.hypot(x-center,y-center)
      if(!full&&d>78){x=center+(x-center)*78/d;y=center+(y-center)*78/d}
      if(full&&points.some(([a,b])=>Math.hypot(a-x,b-y)<9)){
        g.beginPath();g.arc(x,y,14,0,tau)
        g.strokeStyle='#8b5220';g.lineWidth=4;g.stroke()
        g.strokeStyle='#ffd862';g.lineWidth=2;g.stroke()
      }else{
        shape(g,x,y,9,'#ffc447','#805734',4);shape(g,x,y,4,'#fff4c0','#fff4c0',4)
      }
    }
    g.save();g.translate(...pos(p));g.rotate(-yaw)
    g.beginPath();g.moveTo(0,-12);g.lineTo(8.4,8.2);g.lineTo(0,5.2);g.lineTo(-8.4,8.2);g.closePath()
    g.fillStyle='#1269da';g.lineWidth=2;g.strokeStyle='white';g.shadowColor='#00152e';g.shadowBlur=5;g.stroke();g.fill()
    g.restore()
  }
}
export function atlasPoint(ev){
  const rect=ev.currentTarget.getBoundingClientRect()
  const u=(ev.clientX-rect.left)/rect.width,v=(ev.clientY-rect.top)/rect.height
  const x=(u*2-1)*span,z=(v*2-1)*span
  const label=labelHits.get(ev.currentTarget)?.find(h=>Math.abs(h.x-u*512)<h.w&&Math.abs(h.y-v*512)<10)
  let site=-1,nearest=11
  for(const [i,s] of sites.entries()){
    const d=distance(s,{x,z})
    if(d<nearest){nearest=d;site=i}
  }
  if(label&&nearest>8.4)site=label.site
  return {x,z,site}
}
export function bearing(canvas,yaw,player,goal) {
  const g=canvas.getContext('2d'),w=400
  g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,w,56)
  g.save()
  const fade=g.createLinearGradient(0,0,w,0)
  for(const [x,c] of [[0,'#fff0'],[.24,'#fffede'],[.76,'#fffede'],[1,'#fff0']])fade.addColorStop(x,c)
  g.fillStyle=fade;g.textAlign='center'
  g.fillRect(0,29,400,1.2)
  const dirs=['N','NE','E','SE','S','SW','W','NW']
  const x=Math.round(-yaw*36/Math.PI)
  for(let i=x-21;i<=x+21;i++){
    const f=200+(i+yaw*36/Math.PI)*10
    if(i%9===0) {g.font=i%18===0?'bold 18px Georgia':'bold 13px Georgia';g.fillText(dirs[(i/9%8+8)%8],f,19)}
    g.fillRect(f-.65,i%3===0?22:26,1.3,i%3===0?7:3)
  }
  g.restore()
  g.fillStyle='#ffe9ae';g.beginPath();g.moveTo(200,31);g.lineTo(194,39);g.lineTo(206,39);g.fill()
  if(goal){
    const a=Math.atan2(goal.x-player.x,player.z-goal.z)+yaw
    const offset=360/Math.PI*Math.atan2(Math.sin(a),Math.cos(a))
    shape(g,200+Math.max(-184,Math.min(184,offset)),29,5,'#ffd45b','#fff1bd',4)
  }
}
