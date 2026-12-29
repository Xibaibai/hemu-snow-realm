import {makeAnimal60} from './beasts.js'

// A single flock per region. The arena borrows its rigs only, never its HP or timers.
const wildFoes60=[],habitats60=[],bossRigs60=[],watchers60=[]
const faunaNames60=[['雪狐','雪狼'],['冰晶蟹','冰灵'],['雪怪','冰岩傀儡'],['风暴鹰','霜翼幼龙']]
function speciesName60(zone,i){return faunaNames60[zone][i%2]}
let originalPack60
function canRoam60(x,z){
 if(x>200)return x<2750&&abs(z-spine(x))<10
 return ok(x,z,.46)&&waterDepth(x,z)<.14
}
function initFauna(){
 if(originalPack60)return
 originalPack60=animals.map(a=>a.model)
 bossRigs60[2]=guardian
 for(let zone=0;zone<hunting60.length;zone++){
   const [x,z]=hunting60[zone],pack=habitats60[zone]=[]
   if(zone!==2){
    const [u,v]=nearestWalk(x,z-2)
    watchers60.push({zone,x:u,z:v,face:0,hp:1,wind:0,air:0,vx:0,vz:0,stun:0,leap:0,flash:0,dead:0})
   }
   for(let i=0;i<animals.length;i++){
     let homeX=x,homeZ=z
     for(let k=0;k<48;k++){
       const q=2*PI*i/3+.47+k*2.4,radius=4.2+k%7
       const u=x+radius*sin(q),v=z+radius*cos(q)
       if(canRoam60(u,v)&&pack.every(b=>hypot(b.x-u,b.z-v)>2.8)){homeX=u;homeZ=v;break}
     }
     const model=makeAnimal60(scene,zone,i)
     const maxHp=[55,77,108,115][zone]+(i%2)*15
     model.root.visible=false
     const name=speciesName60(zone,i)
     model.root.name=name
     const foe={name,model,zone,index:i,x:homeX,z:homeZ,homeX,homeZ,maxHp,hp:maxHp,face:i*2,
       vx:0,vz:0,air:0,flash:0,wind:0,leap:0,stun:0,stunnedUntil:0,dead:0,aggro:false}
     pack.push(foe);wildFoes60.push(foe)
   }
 }
}
function applySpecies(zone=-1){
 for(const rig of bossRigs60)if(rig)rig.root.visible=false
 for(const a of animals)a.model.root.visible=false
 for(const b of wildFoes60){
   b.model.root.visible=false
   b.pending=b.wind=0
   b.aggro=false
 }
 guardian=bossRigs60[zone<0?2:zone]??=makeAnimal60(scene,zone,-1)
 guardian.root.visible=false
 for(let i=0;i<animals.length;i++)animals[i].model=zone<0?originalPack60[i]:habitats60[zone][i].model
}

function faunaTick(dt){
 if(battle)return
 for(const a of watchers60){
  const visible=!practice&&D(a.x,a.z)<60
  if(!visible&&!bossRigs60[a.zone])continue
  const rig=bossRigs60[a.zone]??=makeAnimal60(scene,a.zone,-1)
  rig.root.visible=visible
  if(visible){
   a.face=atan2(p.x-a.x,p.z-a.z)
   rig.update(a,state,now,dt)
  }
 }
 for(const b of wildFoes60){
   const d=D(b.x,b.z),away=D(b.homeX,b.homeZ)
   if(b.hp<=0){
     b.aggro=false
     if(!b.respawnAt){b.respawnAt=now+30;b.dead=.43}
     b.dead=max(0,b.dead-dt)
     if(now>=b.respawnAt&&away>22){
       Object.assign(b,{x:b.homeX,z:b.homeZ,hp:b.maxHp,respawnAt:0,flash:0,dead:0,vx:0,vz:0,stunnedUntil:0})
     }
   }
   b.model.root.visible=!practice&&(b.hp>0||b.dead>0)&&d<74
   if(!b.model.root.visible){b.aggro=false;continue}
   b.flash=max(0,b.flash-dt)
   b.stun=max(0,b.stunnedUntil-now)
   b.aggro=!!(b.hp>0&&!ride&&!lift&&away<17&&d<(b.aggro?17:8))
   const phase=now*.47+b.index*2.1
   const dx=(b.aggro?p.x:b.homeX+2.3*sin(phase))-b.x
   const dz=(b.aggro?p.z:b.homeZ+1.72*cos(1.3*phase))-b.z
   const angle=atan2(dx,dz),dist=hypot(dx,dz)
   b.vx=b.vz=0
   if(b.hp>0&&!b.stun){
     b.face=angle
     if(dist>(b.aggro?1.32:.16)){
       const velocity=b.aggro?[2.6,1.94,1.8,3.25][b.zone]:min(1.38,dist)
       // Try both sides of a tree or shore before giving up this step.
       for(const offset of [0,.94,-.94,1.48,-1.48]){
         const vx=sin(angle+offset)*velocity,vz=cos(angle+offset)*velocity
         const x=b.x+vx*dt,z=b.z+vz*dt
         if(!canRoam60(x,z))continue
         b.face+=offset;b.vx=vx;b.vz=vz;b.x=x;b.z=z
         break
       }
     }
   }
   b.wind=b.pending&&!b.stun?max(.001,b.pending-now):0
   b.model.update(b,state,now,dt)
 }
}
