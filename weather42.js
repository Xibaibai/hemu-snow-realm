// River spells alter both the visible surface and walkability. Expired ice yields a safe bank return.
const flow42={floes:[],charge:0,boost:0,bank:null,steam:[],gust:0}
function frozen42(x,z){return magicIce(x,z)||!!naturalIce?.solid(x,z)}
function magicIce(x,z){
 return flow42.floes.some(o=>o.life>0&&abs(o.z-z)<2.2&&abs(x-o.start)<o.length*min(1,o.age*1.38)+.45&&abs(x-o.end)<o.length+.45)
}
function riverSpell(){
 let z=p.z,c=riverX(z),d=p.x-c
 if(abs(d)>13.6||nearBridge(p.x,p.z)||battle&&!battle.open)return false
 let s=d>=0?1:-1,start=c+9.8*s,end=c-9.8*s,root=group(scene),random=rng(442)
 let parts=[]
 for(let i=0;i<20;i++){
 let f=new Form,slab=group(root,start-s*(i+.5)*.98,0,z)
 f.box(0,-.066,0,1.01,.27,4.56,0x70cfe9).box(0,.074,0,1,.023,4.5,0xb4edff)
 for(let j of [-1,1]){
 f.rock(0,0,j*2.26,.74,.24+random()*.49,.32,0x78c4e7,random())
 f.stick([-.46,.1,j*(.36+random())],[.4,.1,j*2.14],.026,0xf6ffff)
 }
 f.mesh(slab);slab.visible=false;parts.push(slab)
 }
 flow42.floes.push({start,end,length:19.6,age:0,z,life:18,parts,root})
 toast('河面凝冰 · 18 秒内过河 · F 可融冰')
 return true
}
function cloud42(x,z){
 for(let i=0;i<13;i++){
 let o=glow(scene,x+sin(i*2.4)*2,.46,z+cos(i*2.4)*1.77,2+i%4,0xe9fbff,.72)
 o.material.map=vapor37??=coldMist();flow42.steam.push({o,life:1.5+i%5*.14})
 }}
function weatherSpell(e){
 if(simReady){
  nature.spell(e.k,e.x,e.z,e.r)
  if(e.k==='f'||e.k==='i')naturalIce.heat(e.x,e.z,e.r,.15)
 }
 if(simReady&&e.k==='u'&&!battle){flow42.gust=.54;flow42.dx=sin(p.face);flow42.dz=cos(p.face)}
 if(e.k==='f'){
 let melted=false
 for(let o of flow42.floes)if(abs(o.z-e.z)<6&&abs(e.x-riverX(o.z))<15){o.life=min(o.life,.68);melted=true}
 if(melted||nature.sample(e.x,e.z).water>.001||banks.some(b=>hypot(e.x-b.x,e.z-b.z)<e.r))cloud42(e.x,e.z)
 }
 if(e.k==='t'&&(onSheet(p)||frozen42(p.x,p.z)||nature.sample(p.x,p.z).water>.001)){
 flow42.charge=1.4
 let f=new Form
 for(let o of flow42.floes)if(abs(o.z-p.z)<5){
 for(let i=0;i<38;i++){
 let x=o.start+(o.end-o.start)*i/38
 f.stick([x,.19,o.z+sin(i*43)*.69],[x+(o.end-o.start)/38,.19,o.z+sin((i+1)*43)*.69],.066,0xd4feff)
 }}
 // Follow conductive ground in short connected branches.
 for(let i=0;i<6;i++){
  let x=p.x,z=p.z
  for(let j=0;j<9;j++){
   let angle=i*PI/3+.35*sin(i*17+j*3),u=x+.5*cos(angle),v=z+.5*sin(angle)
   if(!frozen42(u,v)&&nature.sample(u,v).water<.001)break
   f.stick([x,floorAt(x,z)+.08,z],[u,floorAt(u,v)+.08,v],.036,0xc4faff)
   x=u;z=v
  }
 }
 if(f.pos.length){let m=f.mesh(scene,'glow');flow42.steam.push({o:m,life:.53,arc:true})}
 for(let a of foes38())if(onSheet(a)&&D(a.x,a.z)<13)a.stun=max(.86,a.stun||0)
 }
}
function surfaceMotion(dt){
 if(flow42.gust>0&&!battle){
 p.vx+=flow42.dx*min(.08,dt)*62;p.vz+=flow42.dz*min(.08,dt)*62
 }
}
function stepSurface(dt){
 flow42.gust=max(0,flow42.gust-dt);flow42.charge=max(0,flow42.charge-dt)
 for(let i=flow42.steam.length-1;i>=0;i--){
 let s=flow42.steam[i];s.life-=dt
 if(!s.arc){s.o.position.y+=dt*1.45;s.o.material.opacity=s.life*.29;s.o.scale.multiplyScalar(1+.48*dt)}
 if(s.life<0){scene.remove(s.o);if(s.arc)s.o.geometry.dispose();else s.o.material.dispose();flow42.steam.splice(i,1)}
 }
 for(let i=flow42.floes.length-1;i>=0;i--){
 let o=flow42.floes[i];o.life-=dt;o.age+=dt
 for(let [j,m] of o.parts.entries()){
 m.visible=j<o.age*27
 m.position.y=-.38*(1-limit((o.age-j/27)*7,0,1))+(o.life<3?.027*sin(now*24+j):0)
 m.scale.y=limit(o.life*1.5,.01,1)
 }
 if(o.life<=0){
 o.root.traverse(a=>{if(a.isMesh)a.geometry.dispose()});scene.remove(o.root);flow42.floes.splice(i,1)
 }
 }
 if(!ride&&!lift&&!contest&&!battle){
 let d=riverAt(p.x,p.z)
 if(d>7&&d<13&&ok(p.x,p.z,.16))flow42.bank=[p.x,p.z]
 let onFloe=frozen42(p.x,p.z)
 if(flow42.wasFrozen&&!onFloe&&d<=6.4&&!nearBridge(p.x,p.z)){
 let [x,z]=flow42.bank||nearestWalk(riverX(p.z)+(p.x<riverX(p.z)?-10:10),p.z)
 relocate(x,z);toast('冰层消融 · 已回到岸边')
 }
 flow42.wasFrozen=onFloe
 }
}
