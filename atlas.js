import {limit,houses,sites,road,terrain,trees,bridges,river,crystals,distance} from './land.js'
const span=limit+10
const tau=Math.PI*2
function cartography(){
  const size=1024,r=size/(span*2)
  const paper=document.createElement('canvas')
  paper.width=paper.height=size
  const g=paper.getContext('2d')
  const raster=g.createImageData(512,512)
  for(let j=0;j<512;j++)for(let i=0;i<512;i++){
    const x=2*i/r-span,z=2*j/r-span,y=terrain(x,z)
    const slant=(terrain(x+1.5,z+1.5)-y)*14
    const contour=y%3<.2?11:0, n=Math.random()*9-contour+slant
    const k=4*(i+j*512)
    raster.data[k]=215-y*2+n;raster.data[k+1]=231-y*1.1+n;raster.data[k+2]=231-y*.53+n;raster.data[k+3]=255
  }
  g.putImageData(raster,0,0)
  g.drawImage(paper,0,0,512,512,0,0,size,size)
  g.translate(size/2,size/2);g.scale(r,r)
  function line(points,c,w){
    g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.beginPath()
    for(const [x,y] of points)g.lineTo(x,y)
    g.stroke()
  }
  const course=Array.from({length:370},(_,i)=>[i-185,river(i-185)])
  for(const [w,c] of [[16,'#eaffff'],[13.2,'#428faf'],[11.9,'#69c6dd'],[8,'#51afd1']])line(course,c,w)
  g.fillStyle='#77cde0'
  g.beginPath();g.ellipse(108,-86,20,17,0,0,tau);g.fill()
  const routes=[Array.from({length:248},(_,i)=>[road(i-119),i-119]),[[-104,61],[-57,43],[-34,36],[0,39],[20,34],[62,44],[96,58]],[[-90,-68],[-54,-50],[-32,-29],[0,-22],[32,-26],[65,-35],[110,-84]]]
  for(const pts of routes){line(pts,'#fff8e6',3.8);line(pts,'#cfb991',2.1)}
  for(const b of bridges){
    g.fillStyle='#856444';g.fillRect(b.x-b.width*.5,b.z-b.length*.5,b.width,b.length)
    g.fillStyle='#e8c498';g.fillRect(b.x-1.5,b.z-b.length*.5,3,b.length)
  }
  for(const t of trees){
    const radius=t.h*.22
    g.fillStyle=t.type?'#bd9a64':'#659497'
    g.beginPath();g.arc(t.x,t.z,radius,0,tau);g.fill()
    g.fillStyle=t.type?'#ecce93':'#a0c0b9'
    g.beginPath();g.arc(t.x-.43,t.z-.48,.75*radius,0,tau);g.fill()
  }
  for(const h of houses){
    g.save();g.translate(h.x,h.z);g.rotate(-h.yaw);g.scale(h.scale,h.scale)
    g.fillStyle='#5b4b46';g.fillRect(-4.65,-3.55,9.3,7.1)
    g.fillStyle='#c28249';g.fillRect(-4,-3,4.2,6)
    g.fillStyle='#88553b';g.fillRect(.2,-3,3.8,6)
    g.restore()
  }
  return paper
}
function shape(g,x,y,r,c,line='#fff7df',sides=0) {
  g.beginPath()
  if(!sides)g.arc(x,y,r,0,tau)
  else for(let j=0;j<=sides;j++) g.lineTo(x+Math.sin(j*tau/sides)*r,y-Math.cos(j*tau/sides)*r)
  g.fillStyle=c;g.fill()
  g.lineWidth=1.6;g.strokeStyle=line;g.stroke()
}
export function createAtlas() {
  const paper=cartography()
  return function draw(canvas,game,full=false){
    const g=canvas.getContext('2d'),{player:p,enemies,goal,taken,visited,yaw}=game
    const size=full?512:180,center=size/2
    const scale=full?center/span:1.72
    const x0=center-(full?0:p.x*scale),z0=center-(full?0:p.z*scale)
    const pos=({x,z})=>[x0+x*scale,z0+z*scale]
    g.setTransform(canvas.width/size,0,0,canvas.width/size,0,0)
    g.fillStyle='#92b8cc';g.fillRect(0,0,size,size)
    g.drawImage(paper,x0-span*scale,z0-span*scale,2*span*scale,2*span*scale)
    if(!full){
      const gradient=g.createRadialGradient(center,center,4,center,center,75)
      gradient.addColorStop(0,'#f6fcffce');gradient.addColorStop(1,'#ffffff00')
      g.fillStyle=gradient;g.beginPath();g.moveTo(center,center);g.arc(center,center,75,-Math.PI/2-yaw-.68,-Math.PI/2-yaw+.68);g.fill()
    }
    for(const e of enemies)if(e.hp)shape(g,...pos(e),e.kind==='dragon'?6.5:4.45,'#de383c','#fff5de')
    crystals.forEach((c,i)=>{if(!taken.has(i))shape(g,...pos(c),5,'#1ae8c5','#22586a',4)})
    if(full) {
      g.lineWidth=1;g.strokeStyle='#40618077'
      g.strokeRect(14,14,size-28,size-28)
      sites.forEach((s,i)=>{
        const [x,y]=pos(s)
        shape(g,x,y,7.6,visited.has(i)?'#1a7396':'#687b87','#fff8da',4)
        shape(g,x,y,2,'#fff')
        g.textAlign='center';g.font='600 15px Microsoft YaHei, sans-serif'
        g.lineWidth=3.5;g.strokeStyle='#f2f7f6';g.strokeText(s.name,x,y-13)
        g.fillStyle='#213651';g.fillText(s.name,x,y-13)
      })
    }
    if(goal) {
      let [x,y]=pos(goal)
      const d=Math.hypot(x-center,y-center)
      if(!full&&d>78){x=center+(x-center)*78/d;y=center+(y-center)*78/d}
      shape(g,x,y,9,'#ffc447','#805734',4);shape(g,x,y,4,'#fff4c0','#fff4c0',4)
    }
    g.save();g.translate(...pos(p));g.rotate(-yaw)
    g.beginPath();g.moveTo(0,-12);g.lineTo(8.4,8.2);g.lineTo(0,5.2);g.lineTo(-8.4,8.2);g.closePath()
    g.fillStyle='#1269da';g.lineWidth=2;g.strokeStyle='white';g.shadowColor='#00152e';g.shadowBlur=5;g.stroke();g.fill()
    g.restore()
  }
}
export function atlasPoint(ev){
  const rect=ev.currentTarget.getBoundingClientRect()
  const x=((ev.clientX-rect.left)/rect.width*2-1)*span,z=((ev.clientY-rect.top)/rect.height*2-1)*span
  const site=sites.findIndex(s=>distance(s,{x,z})<13)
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
