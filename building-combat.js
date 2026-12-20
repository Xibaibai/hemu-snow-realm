import {Vector3} from 'three'

// Queries use world-space metres. All attacks share the same solid geometry
// used for movement and camera collision.
const at=(p,dy=0)=>new Vector3(p.x,p.y+dy,p.z)
export function buildingTrace(buildings,from,to){
  if(!buildings)return null
  const origin=at(from),direction=at(to).sub(origin),length=direction.length()
  if(length<1e-5)return null
  return buildings.raycast(origin,direction.multiplyScalar(1/length),length)
}
export function buildingVisible(buildings,from,to){
  if(!buildings)return true
  const hit=buildingTrace(buildings,from,to)
  return !hit||hit.distance>=at(from).distanceTo(at(to))-.12
}
export function strikeBuildingWithBlade(buildings,p,chain){
  if(!buildings)return false
  const origin=at(p,1.23),reach=chain===3?3.65:3.05
  const arc=chain===3?Math.PI*.78:1.03
  let best=null,score=Infinity,direction=null
  // Sweep a fan at the height of the blade, including the sides of the arc.
  for(let i=-4;i<=4;i++){
    const yaw=p.yaw+arc*i/4
    const dir=new Vector3(-Math.sin(yaw),-.035,-Math.cos(yaw)).normalize()
    const hit=buildings.raycast(origin,dir,reach)
    if(!hit)continue
    const cost=hit.distance+Math.abs(i)*.12
    if(cost<score){best=hit;score=cost;direction=dir}
  }
  if(!best)return false
  return buildings.hit(best.point,direction,[0,.35,.47,.7][chain],'slash'+chain)
}
export function spellDestination(buildings,player,destination){
  const origin=at(player,1.48),end=at(destination,1.05)
  const hit=buildingTrace(buildings,origin,end)
  if(!hit)return destination
  // Keep the blast just outside the struck surface so its visibility tests
  // cannot reach through the wall.
  const point=hit.point.clone().addScaledVector(hit.normal,.075)
  return {...destination,x:point.x,y:point.y,z:point.z,buildingSurface:true}
}
export function blastBuilding(buildings,kind,center,offsetX=0,offsetZ=0){
  if(!buildings)return
  const config={ice:[2.7,.85],fire:[3.25,1.5],storm:[2.1,.95]}[kind]
  if(!config)return
  const [radius,power]=config
  const point={x:center.x+offsetX,y:center.y,z:center.z+offsetZ}
  buildings.areaImpact(point,radius,power,kind)
}
