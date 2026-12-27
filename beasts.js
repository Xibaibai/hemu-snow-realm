import {vec,group,Form,stain,glow,frost} from './art.js'
import {sin,cos,clamp,PI,hypot} from './world.js'
const gold=0xffbd60
export function wolf(parent,boss=false){
 const root=group(parent),body=group(root),head=group(body,0,.86,.57)
 const b=new Form(),h=new Form(),gl=new Form(),legs=[]
 const coat=boss?0xa2d2ea:0x344e80,pale=boss?0xfff7ef:0xd1edff,dark=boss?0x291431:0x20253e,crystal=boss?0x8cffff:0x56bdf8
 b.rock(0,.647,-.052,.396,.411,.835,coat,0,1)
 b.rock(0,.744,.346,.459,.508,.458,pale,0,1)
 b.rock(0,.782,.12,.465,.422,.508,coat,.15,1)
 for(let i=0;i<5;i++)b.cone(0,1.165-i*.058,.26-i*.159,.144,.605-i*.051,i%2?coat:crystal,5,.04,[-.82,0,0])
 for(const s of [-1,1]){
   for(let i=0;i<3;i++)b.cone(.355*s,.824-i*.133,.342,.156,.615-i*.064,i%2?coat:pale,5,.01,[-.92,0,-s*.65])
   h.cone(.243*s,.373,-.059,.185,.47,dark,5,.05,[-.32,0,-s*.34])
   h.cone(.241*s,.369,.008,.124,.421,crystal,5,.05,[-.29,0,-s*.35])
   h.rock(.179*s,.105,.267,.16,.085,.108,dark,[0,.24*s,s*.33])
   gl.oval(.173*s,.108,.354,.099,.042,.041,boss?0x00edff:0xff4621,[0,s*.34,s*.36],7)
   gl.oval(.175*s,.104,.382,.043,.023,.023,boss?0xffffff:0xffef83)
   h.cone(.127*s,-.169,.403,.01,.159,frost,5,4.8)
   
   for(const z of [-.5,.465]){
     const leg=group(body,s*.22,.539,z)
     new Form().rock(0,-.058,0,.169,.314,.174,coat,0,1).cone(0,-.301,.026,.089,.34,dark,6,1.5).rock(0,-.441,.105,.137,.115,.207,pale).mesh(leg)
     legs.push(leg)
   }
 }
 h.rock(0,.091,.018,.409,.32,.344,coat,0,1)
 h.rock(0,-.063,.291,.23,.169,.243,pale,0,1)
 h.rock(0,.006,.487,.126,.084,.096,dark)
 h.cone(0,.221,.256,.074,.29,crystal,4,.015,[-.43,0,PI])
 h.mesh(head);gl.mesh(head,'glow');b.mesh(body)
 const tail=group(body,0,.716,-.644)
 new Form().stick([0,0,0],[0,.15,-.501],.144,coat,1.41).stick([0,.15,-.494],[0,.439,-.872],.207,pale,.077).mesh(tail)
const jaw=group(head,0,-.136,.175)
 new Form().oval(0,-.019,.155,.167,.073,.207,dark).oval(0,-.069,.149,.165,.059,.196,pale).mesh(jaw)
 if(boss){
   const horns=new Form(),flame=new Form()
   for(const s of [-1,1]){
      const pts=[[.236,.252,-.06],[.583,.513,-.191],[.761,.823,-.345],[.741,1.091,-.38],[.565,1.249,-.427]]
      const line=(from,to,r,w,col)=>horns.stick([s*from[0],from[1],from[2]],[s*to[0],to[1],to[2]],r,col,w/r,7)
      for(let j=1;j<5;j++)line(pts[j-1],pts[j],.159-.028*j,.139-.033*j,[0,0x335282,0x3c97dc,0x72c9ff,0xc2fafa][j])
      line(pts[1],[.863,.659,-.146],.089,.052,0x43a7e7)
      line([.863,.659,-.146],[1.019,.909,-.149],.063,.004,0xaffdff)
      line(pts[2],[.509,.976,-.206],.064,.003,0x97faff)
      for(let i=0;i<6;i++){
         const y=.246-i*.111
         horns.stick([s*.264,y,.072],[s*(.621-.024*i),y-.281,.035],.135,i%2?0xfdfaff:0xbaddff,.01)
         horns.stick([s*.205,y-.012,.19],[s*(.498-.021*i),y-.312,.183],.124,0xfffcef,.021)
      }
      horns.oval(.193*s,.193,.298,.18,.062,.079,0xfaf6ff,[0,s*.32,s*.38])
      glow(head,s*.184,.113,.4,.34,0x2bcfff,.77)
      glow(head,s*.732,.941,-.399,.57,0x379eff,.63)
      for(let i=0;i<4;i++){
         const [x,y,z]=pts[i]
         flame.stick([s*x,y,z+.056],[s*pts[i+1][0],pts[i+1][1],pts[i+1][2]+.043],.022,0x91ffff,.47)
      }
   }
   for(let j=-2;j<=2;j++){
     const x=j*.085
     horns.stick([x,.293,.031],[x*.91,.606-.066*Math.abs(j),-.165],.119,0xe7f9ff,.026)
     horns.stick([x,-.18,.1],[x*1.2,-.571+.048*Math.abs(j),.12],.118,0xf1faff,.078)
   }
   horns.rock(0,.28,.328,.112,.148,.057,gold);flame.rock(0,.28,.393,.072,.118,.044,0x62ffff)
   horns.mesh(head);flame.mesh(head,'glow')
   const band=new Form()
   band.cone(0,.624,.371,.512,.135,0x414276,20,.979).cone(0,.687,.371,.529,.033,gold,20,.981)
   band.mesh(body)
   for(const leg of legs)new Form().cone(0,-.276,0,.132,.071,gold,9,1.09).mesh(leg)
 }
 const shade=stain(root,0x17244d,2.59,.77)
 shade.renderOrder=-14
 let yaw=0,run=0,last=null,phase=0,pitch=0
 return {root,update(a,g,t,dt){
   if(a!==last){last=a;yaw=a.face;phase=run=pitch=0}
   const size=boss?2.57:1.073
   const life=a.hp?1:clamp(a.dead/.43,0,1)
   const speed=hypot(a.vx,a.vz)
   const leap=a.leap/.26,stalk=a.wind?1-a.wind/(boss?.78:.63):0
   const hit=a.flash/.13,brace=a.wind?Math.min(1,stalk*5):0,fall=1-life
   const charge=boss?Math.max(0,...g.rings.map(q=>sin(PI*q.time/1.21))):0
   const hurt=a.ram?clamp(a.ram*3.8,0,1):0
   run+=((a.stun||a.wind||a.leap?0:clamp(speed/2.4,0,1))-run)*(1-Math.exp(-dt*19))
   pitch+=(leap-pitch)*(1-Math.exp(-dt*25))
   yaw+=Math.atan2(sin(a.face-yaw),cos(a.face-yaw))*(1-Math.exp(-dt*15))
   phase+=dt*Math.min(speed,4.9)*4.42/size
   root.position.set(a.x,g.height(a),a.z)
   root.rotation.y=yaw;root.scale.setScalar(size*Math.max(.001,life**.49))
   body.position.set(0,.027*sin(t*3+a.x)+run*.061*Math.abs(sin(phase*1.4))-.148*brace-.099*charge+.11*hit+a.air/size,-.194*brace+.154*pitch)
   body.rotation.set(.068*run*sin(phase*2)+.17*brace-.42*hit-.359*hurt-.189*charge+.194*pitch,0,-.269*hurt+fall*1.42)
   tail.rotation.y=.453*sin(t*4.27+a.z)+.146*run
   tail.rotation.x=.21*cos(t*3.6)+.47*brace-.503*pitch
   head.rotation.set(.09+.054*sin(t*3.19+a.z)+.207*brace-.24*pitch-.212*hit-.393*charge,.064*sin(t*2+a.z)+.086*run*sin(phase),.21*hit)
   jaw.rotation.x=.031+.153*run+.42*brace+.55*pitch+.34*charge
   legs.forEach((l,i)=>{
     const front=i%2===1
     const gait=sin(phase+(i===1||i===2?PI:0))
     l.rotation.x=run*.744*gait+(front?-1:1)*(.37*brace+1.069*pitch-.113*hurt)
     l.position.y=.539+run*.085*Math.max(0,cos(phase+(i===1||i===2?PI:0)))
   })
   shade.position.y=.033;shade.material.opacity=.67/(1+a.air*1.83)
 }}
}
