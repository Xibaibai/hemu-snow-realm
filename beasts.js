import {vec,group,Form,stain,glow,frost} from './art.js'
import {sin,cos,clamp,PI,hypot} from './world.js'
import {bossRig64} from './beast-poses64.js'
const gold=0xffbd60
function contactShade64(shade,a,g,y,opacity){
 const ice=g.surface?.(a)==='ice'
 const steep=!ice&&(Math.abs(g.height({x:a.x+.55,z:a.z})-y)>.11||
   Math.abs(g.height({x:a.x,z:a.z+.55})-y)>.11)
 shade.visible=!steep
 shade.material.opacity=opacity*(ice?1:.25)
}
export function wolf(parent,boss=false,kind='wolf'){
 const root=group(parent),body=group(root),head=group(body,0,.86,.57)
 const b=new Form(),h=new Form(),gl=new Form(),legs=[],paws=[]
 const moon=kind==='moon',fox=kind==='fox'
 const coat=moon?0x2b214e:fox?0xe4ecff:boss?0xa2d2ea:0x344e80,pale=moon?0xbda2e5:boss?0xfff7ef:0xd1edff,dark=boss?0x291431:0x20253e,crystal=moon?0xffdb8c:fox?0xe07746:boss?0x8cffff:0x56bdf8
 b.rock(0,.647,-.052,.396,.411,.835,coat,0,1)
 b.rock(0,.744,.346,.459,.508,.458,pale,0,1)
 b.rock(0,.782,.12,.465,.422,.508,coat,.15,1)
 if(!fox)for(let i=0;i<5;i++)b.cone(0,1.165-i*.058,.26-i*.159,.144,.605-i*.051,i%2?coat:crystal,5,.04,[-.82,0,0])
 for(const s of [-1,1]){
   for(let i=0;i<3;i++)b.cone(.355*s,.824-i*.133,.342,.156,.615-i*.064,i%2?coat:pale,5,.01,[-.92,0,-s*.65])
   h.cone(.243*s,.373,-.059,.185,.47,dark,5,.05,[-.32,0,-s*.34])
   h.cone(.241*s,.369,.008,.124,.421,crystal,5,.05,[-.29,0,-s*.35])
   h.rock(.179*s,.105,.267,.16,.085,.108,dark,[0,.24*s,s*.33])
   gl.oval(.173*s,.108,.354,.099,.042,.041,moon?gold:boss?0x00edff:0xff4621,[0,s*.34,s*.36],7)
   gl.oval(.175*s,.104,.382,.043,.023,.023,boss?0xffffff:0xffef83)
   h.cone(.127*s,-.169,.403,.01,.159,frost,5,4.8)
   
   for(const z of [-.5,.465]){
     const leg=group(body,s*.22,.539,z)
     const thigh=new Form().rock(0,-.058,0,.169,.314,.174,coat,0,1)
     if(boss){
       thigh.mesh(leg)
       const paw=group(leg,0,-.24,0)
       const foot=new Form().cone(0,-.061,.026,.089,.34,dark,6,1.5).rock(0,-.201,.105,.137,.115,.207,pale)
       for(let i=-1;i<=1;i++)foot.stick([i*.069,-.19,.21],[i*.084,-.274,.419-.04*Math.abs(i)],.046,crystal,.05)
       foot.mesh(paw)
       paws.push(paw)
     }else thigh.cone(0,-.301,.026,.089,.34,dark,6,1.5).rock(0,-.441,.105,.137,.115,.207,pale).mesh(leg)
     legs.push(leg)
   }
 }
 h.rock(0,.091,.018,.409,.32,.344,coat,0,1)
 h.rock(0,-.063,.291,.23,.169,.243,pale,0,1)
 h.rock(0,.006,.487,.126,.084,.096,dark)
 h.cone(0,.221,.256,.074,.29,crystal,4,.015,[-.43,0,PI])
 h.mesh(head);gl.mesh(head,'glow');b.mesh(body)
 const tail=group(body,0,.716,-.644)
 const fur=new Form().stick([0,0,0],[0,.15,-.501],.144,coat,1.41)
 const tip=boss?group(tail,0,.15,-.494):null
 if(boss){
   fur.mesh(tail)
   new Form().stick([0,0,0],[0,.289,-.378],.207,pale,.077)
    .stick([0,.13,-.19],[0,.33,-.61],.131,crystal,.02).mesh(tip)
 }else fur.stick([0,.15,-.494],[0,.439,-.872],.207,pale,.077).mesh(tail)
 const jaw=group(head,0,-.136,.175)
 new Form().oval(0,-.019,.155,.167,.073,.207,dark).oval(0,-.069,.149,.165,.059,.196,pale).mesh(jaw)
 if(fox){
   head.scale.set(1.04,1.15,1.28)
   tail.scale.set(1.65,1.4,1.37)
   new Form().stick([0,.29,-.67],[0,.57,-1.02],.152,0xc56643,.04).mesh(tail)
 }else if(moon){
   const mane=new Form(),crescent=new Form()
   for(const s of [-1,1]){
     for(let j=0;j<6;j++){
       const y=1.26-j*.17
       mane.stick([s*.27,y,.42],[s*(.76-.012*j*j),y-.12,.05],.17,j%2?0x958fd7:0xf3eeff,.02)
     }
     for(let j=0;j<8;j++){
       const point=i=>[s*.345*sin(i*.27),.55-.27*cos(i*.27),.21]
       crescent.stick(point(j),point(j+1),.071-j*.008,0xffdf78,.84)
     }
     glow(head,s*.184,.113,.4,.37,0xffad43,.8)
   }
   mane.mesh(body)
   crescent.rock(0,.25,.372,.07,.12,.052,0xffefaf).mesh(head,'glow')
   for(const leg of legs)new Form().cone(0,-.285,0,.124,.103,gold,8,1).mesh(leg)
 }else if(boss){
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
 const rig=boss?bossRig64(moon?0:2,{body,head,jaw,legs,paws,tail,tip}):null
 const shade=stain(root,0x17244d,2.59,.77)
 shade.renderOrder=-14
 let yaw=0,run=0,last=null,phase=0,pitch=0
 return {root,update(a,g,t,dt){
   if(a!==last){last=a;yaw=a.face;phase=run=pitch=0}
   rig?.reset()
   const size=fox?.91:boss?2.57:1.073
   const life=a.hp?1:clamp(a.dead/.43,0,1)
   const speed=hypot(a.vx,a.vz)
   const leap=a.leap/.26,stalk=a.wind&&!a.move64?1-a.wind/(boss?.78:.63):0
   const hit=a.flash/.13,brace=a.wind&&!a.move64?Math.min(1,stalk*5):0,fall=1-life
   const charge=boss&&g.rings?Math.max(0,...g.rings.map(q=>sin(PI*q.time/1.21))):0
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
   rig?.apply(a)
   shade.position.y=.033
   contactShade64(shade,a,g,root.position.y,.67/(1+a.air*1.83))
 }}
}

// All creatures use the same facing, impact and death conventions as the snow wolf.
// Each independently moving joint is a single batched mesh.
const ink=0x192840,glacier=0x43bfcb,azure=0x306f94,iceLight=0x83ffff
function crystalCrab(body){
 const shell=new Form(),eyes=new Form(),claws=[],legs=[]
 shell.rock(0,.49,0,.64,.31,.42,azure,0,1)
 for(let k=-2;k<=2;k++)shell.stick([k*.18,.56,0],[k*.26,1.21-Math.abs(k)*.18,-.12],.185,k%2?glacier:0xa6faff,.02,5)
 for(const s of [-1,1]){
   const claw=group(body,s*.48,.47,.13),feet=group(body,s*.4,.45,0)
   const arm=new Form(),foot=new Form()
   arm.stick([0,0,0],[s*.31,.02,.26],.095,ink)
   arm.rock(s*.36,.04,.34,.235,.2,.24,glacier)
   for(let i of [-1,1])arm.stick([s*.36,.055+.11*i,.44],[s*.23,.06+.11*i,.8],.127,0xb2e7fb,.08)
   for(let k=-1;k<=1;k++){
     const knee=[s*(.55-.07*Math.abs(k)),.06,k*.37-.07]
     foot.stick([0,0,0],knee,.084,glacier).stick(knee,[s*.67,-.48,k*.44-.11],.083,ink,.04)
   }
   arm.mesh(claw);foot.mesh(feet)
   claws.push(claw);legs.push(feet)
   shell.rock(s*.2,.612,.346,.145,.147,.13,ink)
   eyes.rock(s*.2,.63,.45,.082,.062,.045,gold)
 }
 shell.mesh(body);eyes.mesh(body,'glow')
 return (t,run,phase,brace)=>{
   claws.forEach((o,i)=>o.rotation.x=-.34-.24*sin(4*t+i*PI)-.62*brace)
   legs.forEach((o,i)=>o.rotation.z=.16*run*sin(phase*1.4+i*PI))
 }
}

function iceSpirit(body){
 const orb=new Form(),ring=group(body),chips=new Form()
 orb.rock(0,.87,0,.34,.36,.31,ink,0,1)
 for(let k=0;k<6;k++){
   const x=sin(k*PI/3),z=cos(k*PI/3)
   orb.stick([x*.23,1.04,z*.21],[x*.41,1.37+(k%2)*.16,z*.39],.158,glacier,.01,5)
   chips.rock(x*.54,.76+sin(k*2)*.18,z*.54,.088,.18,.088,iceLight)
 }
 for(const s of [-1,1])orb.oval(s*.107,.9,.286,.048,.096,.045,0xffdb91)
 orb.cone(0,.43,0,.007,.54,azure,6,40).mesh(body)
 chips.mesh(ring,'glow')
 glow(body,0,1,0,1.68,glacier,.37)
 return t=>{ring.rotation.y=t*1.73;body.position.y+=.13*sin(t*4)}
}

function stoneWalker(body,yeti){
 const torso=new Form(),arms=[],legs=[]
 const coat=yeti?0xc3d3ea:0x31587b,dark=yeti?0x645064:ink,accent=yeti?0xf59653:glacier
 torso.rock(0,.98,0,.52,.6,.41,coat,0,1)
 torso.rock(0,1.42,.077,.385,.36,.352,coat,0,1)
 torso.rock(0,1.43,.327,.312,.209,.123,dark)
 for(const s of [-1,1]){
   torso.rock(s*.101,1.46,.433,.068,.036,.029,yeti?gold:iceLight)
   torso.stick([s*.225,1.58,.06],[s*.428,1.91,.017],.097,accent,.01)
   const arm=group(body,s*.46,1.223,0),leg=group(body,s*.223,.613,0)
   const top=new Form()
   top.rock(s*.066,-.08,0,.273,.29,.287,coat)
   top.stick([s*.065,-.123,0],[s*.222,-.52,.053],.136,dark,1.3)
   top.rock(s*.212,-.607,.117,.241,.26,.256,dark)
   for(let i=0;i<3;i++){
     if(yeti)top.stick([s*.16,-.11,i*.12-.123],[s*.3,-.39,i*.12-.13],.105,frost,.03)
     else top.stick([s*.11,0,i*.13-.151],[s*.36,.42-i*.09,i*.21-.18],.118,glacier,.03,5)
   }
   top.mesh(arm)
   new Form().rock(0,-.18,0,.21,.28,.21,coat).rock(0,-.446,.06,.216,.184,.286,dark).mesh(leg)
   arms.push(arm);legs.push(leg)
 }
 torso.rock(0,1.015,.394,.146,.17,.091,accent).mesh(body)
 return (t,run,phase,brace)=>{
   const sway=sin(phase)*.53*run
   arms.forEach((o,i)=>o.rotation.x=-.16-.08*sin(t*4)+(i?1:-1)*sway-brace*1.36)
   legs.forEach((o,i)=>o.rotation.x=(i?-1:1)*sway)
 }
}

// Paired sweeping tusks, a hinged trunk and a glacier rising from its back.
function glacialMammoth(body){
 const b=new Form(),ears=group(body,0,.95,.59),h=new Form(),legs=[]
 b.rock(0,.86,-.13,.636,.585,.891,0x25516b,0,1)
 h.rock(0,.075,.02,.511,.505,.421,azure,0,1)
 for(let k=-2;k<=2;k++){
   const x=k*.179
   b.stick([x,1.21,-.36],[x*1.53,2.05-.214*Math.abs(k),-.69],.181,k%2?glacier:0xc7feff,.01,5)
 }
 for(const s of [-1,1]){
   h.rock(s*.5,.02,-.131,.28,.478,.152,glacier,[.02,-s*.24,s*.27])
   h.rock(s*.238,.099,.35,.115,.077,.064,ink)
   h.rock(s*.236,.095,.402,.053,.042,.029,gold)
   const tusk=[[.242,-.113,.177],[.368,-.373,.556],[.523,-.295,.866],[.525,-.065,1.04],[.454,.185,1.05]]
   for(let j=0;j<4;j++){
     const point=([x,y,z])=>[s*x,y,z]
     h.stick(point(tusk[j]),point(tusk[j+1]),.116-.022*j,frost,j===3?.068:.85)
   }
   for(const z of [-.59,.4]){
     const leg=group(body,s*.346,.71,z)
     new Form().cone(0,-.299,0,.186,.705,azure,8,1.21).cone(0,-.604,.012,.217,.189,0x95e4ed,8,.95).mesh(leg)
     legs.push(leg)
   }
 }
 b.mesh(body);h.mesh(ears)
 const trunk=group(ears,0,.03,.371)
 const tip=group(trunk,0,-.563,.153)
 new Form().stick([0,0,0],[0,-.573,.153],.136,azure,.69)
   .cone(0,-.47,.125,.114,.058,gold,10,1).mesh(trunk)
 new Form().stick([0,0,0],[0,-.073,.232],.101,glacier,.78)
   .stick([0,-.073,.232],[0,.03,.337],.083,glacier,1)
   .rock(0,.03,.337,.083,.05,.08,iceLight).mesh(tip)
 const rig=bossRig64(1,{body,head:ears,legs,trunk,tip})
 return (t,run,phase,brace,a)=>{
   rig.reset()
   ears.rotation.x=.083*sin(2*t)-.38*brace
   trunk.rotation.x=.16*sin(t*2.8)-brace*.88
   trunk.rotation.z=.14*cos(t*3)
   legs.forEach((o,i)=>o.rotation.x=run*.39*sin(phase+(i===1||i===2?PI:0)))
   rig.apply(a)
 }
}

function flyingBeast(body,eagle,boss){
 let jaw,throat,tip
 const legs=[],paws=[]
 const skin=eagle?0x36446f:boss?0x303366:0x107081,accent=eagle?gold:boss?0x85fff0:0x78cfff
 const chest=new Form(),wings=[],tail=group(body,0,.73,-.384),head=group(body,0,1,.388)
 const h=new Form(),fan=new Form()
 chest.rock(0,.8,0,.342,.362,.606,skin,0,1)
 chest.rock(0,.733,.223,.249,.276,.39,eagle?0xe9be7c:0x7de5da)
 h.rock(0,.047,.064,.31,.277,.321,eagle?frost:skin,0,1)
 if(eagle){
   h.stick([0,.017,.285],[0,-.095,.54],.123,gold,.11)
   for(let j=-2;j<=2;j++)fan.stick([0,0,0],[j*.144,-.134,-.84+j*j*.054],.089,skin,1.36,4)
 }else{
   h.rock(0,-.012,.355,.195,.139,.224,skin)
   if(boss){
     head.position.set(0,1.4,.7)
     head.scale.setScalar(1.32)
     jaw=group(head,0,-.124,.17)
     new Form().rock(0,-.025,.254,.16,.073,.275,skin).rock(0,.025,.265,.125,.034,.236,accent).mesh(jaw)
     const mouth=group(head,0,-.204,.609)
     mouth.name='frostMouth63'
     throat=glow(mouth,0,0,0,1.45,iceLight,0)
     chest.stick([0,.86,.218],[0,1.405,.685],.29,skin,.81)
     chest.stick([0,.703,.364],[0,1.35,.896],.186,accent,.72)
     h.rock(0,-.036,.565,.17,.124,.16,skin)
     for(const s of [-1,1]){
       h.stick([s*.128,.172,.027],[s*.42,.569,-.145],.084,0xd9fffc,.013)
       h.stick([s*.134,.17,.297],[s*.384,.284,.083],.064,0x70aeff,.25)
       h.stick([s*.118,-.077,.627],[s*.116,-.245,.614],.04,frost,.01)
       h.rock(s*.121,.024,.649,.038,.03,.046,ink)
     }
   }
   fan.stick([0,0,0],[0,-.168,-.72],.177,skin,.61)
   if(boss){
     tip=group(tail,0,-.168,-.72)
     const blade=new Form().stick([0,0,0],[0,.202,-.6],.122,skin,.11)
     blade.rock(0,.144,-.52,.089,.21,.24,accent)
     for(const s of [-1,1])blade.stick([0,.142,-.51],[s*.22,.19,-.92],.091,frost,.02)
     blade.mesh(tip)
   }else{
     fan.stick([0,-.168,-.72],[0,.034,-1.32],.122,skin,.11)
     fan.rock(0,-.024,-1.24,.089,.21,.24,accent)
   }
   for(let k=0;k<5;k++)chest.stick([0,1.087,.221-k*.159],[0,1.455-k*.065,-k*.19],.14,accent,.013,5)
 }
 for(const s of [-1,1]){
   if(!eagle){
     h.stick([s*.152,.172,.028],[s*.311,.411,-.368],.09,accent,.49)
     h.stick([s*.311,.411,-.368],[s*.33,.525,-.608],.048,frost,.01)
     h.stick([s*.099,-.054,.493],[s*.098,-.178,.496],.034,frost,.06)
   }
   h.rock(s*.163,.102,.292,.094,.058,.051,ink)
   h.rock(s*.16,.1,.328,.067,.033,.034,accent)
   if(boss){
     for(const z of [-.276,.296]){
       const leg=group(body,s*.18,.758,z),paw=group(leg,s*.114,-.34,.024)
       new Form().rock(s*.049,-.099,0,.148,.18,.145,skin)
         .stick([0,0,0],[s*.114,-.34,.024],.129,skin,.65).mesh(leg)
       const talons=new Form().rock(0,-.045,.061,.122,.092,.133,accent)
       for(let k=-1;k<=1;k++)talons.stick([.074*k,-.044,.094],[.12*k,-.176,.31],.049,frost,.024)
       talons.mesh(paw)
       legs.push(leg);paws.push(paw)
     }
   }else{
     chest.stick([s*.128,.7,.056],[s*.203,.343,.031],.105,skin,.56)
     for(let k=-1;k<=1;k++)chest.stick([s*.204,.361,.031],[s*.213+.054*k,.277,.216],.037,gold,.031)
   }
   const wing=group(body,s*.216,.915,.063),w=new Form()
   w.stick([0,0,0],[s*.705,.27,.21],.105,skin,.74)
   w.stick([s*.705,.27,.21],[s*1.5,.36,-.133],.077,skin,.155)
   for(let k=0;k<8;k++){
     const x=.14+k*.173,y=.045+Math.min(x,.72)*.32,z=x>.72?.21-(x-.72)*.4:x*.31
     const tip=[s*(x+.18+k*.034),y-.066,z-.94+.013*k*k]
     w.stick([s*x,y,z],tip,.164,eagle?(k%2?0xb3ceea:0x697abc):(k%2?0x697cd4:0x5fb7d6),eagle?.41:.14,4)
     if(!eagle&&k%2)w.stick([s*x,y+.061,z],[tip[0],tip[1],tip[2]-.094],.054,accent,.068)
   }
   if(boss)wing.scale.set(1.27,1.1,1.43)
   w.mesh(wing);wings.push(wing)
 }
 chest.mesh(body);fan.mesh(tail);h.mesh(head)
 glow(head,0,.114,.35,.64,accent,.64)
 const rig=boss?bossRig64(3,{body,head,jaw,throat,tail,tip,wings,legs,paws}):null
 return (t,run,phase,brace,a)=>{
   if(boss){
     rig.reset()
     const pose=a.flight,ground=pose==='dazed',dive=pose==='dive',breath=pose==='breath'
     jaw.rotation.x=breath?.62:pose==='frostAim'?.17+.3*brace:.035
     throat.material.opacity=breath?.94:pose==='frostAim'?.25+.68*brace:0
     if(pose){
       const flap=sin(t*6.1),orbit=pose==='orbit'
       const spread=ground?.78:dive?.11:orbit?.16+.14*flap:.28+.55*flap
       wings.forEach((wing,i)=>{
         const side=i?1:-1
         wing.rotation.set(.08*flap,side*(ground?1.05:dive?.76:.06),side*spread)
       })
       body.position.y+=ground?-.253:dive?0:.082*flap
       body.rotation.z+=orbit?-.31:ground?.08:0
       body.rotation.x+=dive?.51:pose==='ascend'?-.24:breath?.25:ground?.18:0
       head.rotation.x=breath?.62:pose==='frostAim'?.18+.34*brace:ground?.47:.11
       tail.rotation.y=(orbit?.48:.2)*sin(t*3.8)
       tail.rotation.x=ground?.06:dive?.31:-.18+.15*flap
       rig.apply(a)
       return
     }
     for(const wing of wings)wing.rotation.x=wing.rotation.y=0
   }
   const flap=t*(boss?4.4:7)+run
   body.position.y+=.194+.1*cos(flap)
   wings.forEach((o,i)=>o.rotation.z=(i?1:-1)*(.32+.452*sin(flap)+.422*brace))
   head.rotation.x=.15+.085*sin(t*3)-brace*.195
   tail.rotation.y=.226*sin(t*3.8)
   tail.rotation.x=.14*cos(flap)
   rig?.apply(a)
 }
}

export function makeAnimal60(parent,zone,index){
 const boss=index<0,odd=index%2===1
 if(!zone)return wolf(parent,boss,boss?'moon':odd?'wolf':'fox')
 if(zone===2&&boss)return wolf(parent,true)
 const root=group(parent),body=group(root)
 const animate=zone===1?(boss?glacialMammoth(body):odd?iceSpirit(body):crystalCrab(body)):
   zone===2?stoneWalker(body,!odd):flyingBeast(body,!odd&&!boss,boss)
 const size=boss?(zone===3?2.11:2.31):zone===2?1.02:zone===3?.84:1.16
 const shade=stain(root,0x182740,2.63,.65)
 shade.position.y=.03
 let yaw=0,phase=0,last
 return {root,update(a,g,t,dt){
   if(last!==a){last=a;yaw=a.face;phase=0}
   const speed=hypot(a.vx,a.vz),run=a.stun?0:clamp(speed/2.5,0,1)
   const hit=clamp(a.flash/.13,0,1),brace=a.wind&&!a.move64?clamp(1-a.wind/.78,0,1):0
   const life=a.hp?1:clamp(a.dead/.43,0,1)
   phase+=Math.min(speed,5)*dt*4.1/size
   yaw+=Math.atan2(sin(a.face-yaw),cos(a.face-yaw))*(1-Math.exp(-dt*15))
   root.position.set(a.x,g.height(a),a.z)
   root.rotation.y=yaw
   root.scale.setScalar(size*Math.max(.001,Math.sqrt(life)))
   body.position.set(0,a.air/size+.03*sin(3*t+a.x)+run*.06*Math.abs(sin(phase))-.134*brace+.106*hit,0)
   body.rotation.set(.19*brace-.301*hit-.262*(a.ram||0),0,.13*hit+1.38*(1-life))
   contactShade64(shade,a,g,root.position.y,.56/(1+1.78*a.air))
   animate(t+a.z*.017,run,phase,brace,a)
 }}
}
