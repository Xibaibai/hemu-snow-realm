// Local +Z points through the toes. Probe heel, toe and both edges of each
// planted paw, ignoring discontinuities at roof edges and adjacent tall walls.
const {atan2,sin,cos,min,max,abs}=Math
function sole(sample,x,z,y,s,c,row,i){
 const clamp=v=>max(-.62,min(.62,v))
 const px=x+.95*(row[i]*c+row[i+2]*s)
 const pz=z+.95*(row[i+2]*c-row[i]*s)
 const read=(dx,dz)=>{
  const diff=sample(px+dx*c+dz*s,pz+dz*c-dx*s)-y
  return abs(diff)<.45?diff:0
 }
 const toe=read(0,.13),heel=read(0,-.13),outside=read(.09,0),inside=read(-.09,0)
 const planted=max(0,min(1,1-(row[i+1]-.104)/.23))
 const yOffset=(toe+heel+inside+outside)*.25/.95
 return {y:max(-.23,min(.27,yOffset))*(yOffset>0?1:planted),
  pitch:clamp(atan2(heel-toe,.26))*planted,
  bank:clamp(atan2(outside-inside,.18))*planted}
}
export function footIK(height,x,z,y,yaw,pose){
 const s=sin(yaw),c=cos(yaw)
 const left=sole(height,x,z,y,s,c,pose,13),right=sole(height,x,z,y,s,c,pose,16)
 // Allow the downhill knee to extend before lowering the hips.
 const hip=max(-.15,min(.13,min(left.y,right.y)+.048,(left.y+right.y)/2))
 return {left,right,hip}
}
