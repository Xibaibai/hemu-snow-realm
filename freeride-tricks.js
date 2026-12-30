// A full jump lasts 1.53 s on level snow. Allow time to initiate even a 720.
const tricks=new Map([
 ['front',{label:'前空翻',seconds:.82,flip:1,points:200}],
 ['back',{label:'后空翻',seconds:.86,flip:-1,points:220}],
 ['360',{label:'转体 360°',seconds:.66,spin:1,points:150}],
 ['720',{label:'转体 720°',seconds:1.12,spin:2,points:320}],
 ['grab',{label:'抓板',seconds:.52,points:100}]
])

export function startTrick(q,kind){
 const move=tricks.get(kind)
 if(!move||q.trick||!(q.air>0))return false
 q.trick={...move,elapsed:0}
 return true
}

export function updateTrick(q,h){
 const move=q.trick
 if(!move)return
 move.elapsed=Math.min(move.seconds,move.elapsed+h)
 const t=move.elapsed/move.seconds
 q.grab=t<1?Math.sin(Math.PI*t)*(move.spin?.25:move.flip?.6:1):0
}

export function poseTrick(board,q){
 const move=q.trick
 if(!move||move.elapsed>=move.seconds)return
 const t=move.elapsed/move.seconds
 const angle=2*Math.PI*t*t*(3-2*t)
 // Rotate about the rider's centre in the board's local frame (+Z forward).
 board.translateY(.8)
 if(move.flip)board.rotateX(angle*move.flip)
 else if(move.spin)board.rotateY(angle*move.spin)
 else board.rotateZ(-.32*q.grab)
 board.translateY(-.8)
}

export function finishTrick(q){
 const move=q.trick
 if(!move||q.air>0)return ''
 q.trick=null
 q.grab=0
 const incomplete=move.elapsed+1e-8<move.seconds
 if(incomplete||Math.abs(q.edge)>.55){
  const factor=incomplete?.53:.75
  q.speed*=factor
  q.vx*=factor
  q.vz*=factor
  return incomplete?'落地失衡 · 动作未完成':'落地失衡 · 落地前松开转向'
 }
 q.style+=move.points
 return '平稳落地 · '+move.label+' +'+move.points
}
