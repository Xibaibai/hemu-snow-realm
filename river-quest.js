// The river survey uses the same bank and ice rules as movement and spell casting.
let riverSurveySites=null
function riverQuestSites(){
 if(riverSurveySites)return riverSurveySites
 function bank(z0,name){
  for(let dz=0;dz<=24;dz++)for(let sign of [1,-1]){
   let z=z0+dz*sign,x=riverX(z)
   for(let side of [1,-1]){
    let u=x+side*10
    if(!nearBridge(u,z)&&!nearBridge(x,z)&&ok(u,z,.55))return [u,z,name]
   }
  }
  return [...nearestWalk(riverX(z0)+11,z0),name]
 }
 riverSurveySites=[sites[5],bank(-212,'河岸水文点'),bank(-290,'结冰试验点')]
 return riverSurveySites
}
function riverQuestState(){
 let stage=Number.isInteger(progress.riverQuest)?progress.riverQuest:0
 return {stage:stage>=0&&stage<=4?stage:0}
}
function riverQuestTarget(){
 let {stage}=riverQuestState(),s=riverQuestSites()
 return stage===1?s[1]:stage===2?s[2]:stage===3?s[0]:null
}
function riverQuestOffer(offer){
 let {stage}=riverQuestState(),s=riverQuestSites()
 function advance(next,message){
  progress.riverQuest=next
  if(next===4)progress.money+=20
  nav=riverQuestTarget();save();toast(message)
 }
 if(stage===0&&D(...s[0])<4.5)offer('E 河流调查 · 接受委托',()=>advance(1,'调查开始 · 前往河岸水文点'))
 if(stage===1&&D(...s[1])<3.5)offer('E 记录河岸水文',()=>advance(2,'水文记录完成 · 去结冰试验点施放 R'))
 // Ice can carry the player several metres along the bank after casting.
 if(stage===2&&D(...s[2])<10){
  let z=s[2][1],x=riverX(z),ready=frozen42(x,z)
  offer(ready?'E 记录冰桥试验':'R 凝结冰桥 · 再按 E 记录',()=>{
   if(!frozen42(x,z))return toast('站在岸边施放 R，待冰桥成形后记录')
   advance(3,'冰桥试验完成 · 返回桥边交付')
  })
 }
 if(stage===3&&D(...s[0])<4.5)offer('E 交付河流调查 · 20 雪币',()=>advance(4,'河流调查完成 · 获得 20 雪币'))
}
