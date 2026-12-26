import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
const dir=dirname(fileURLToPath(import.meta.url))
const read=async p=>JSON.parse(await readFile(join(dir,p),'utf8'))
const write=async (p,s)=>writeFile(join(dir,p),s)
const raw=await read('osm-raw.json'), base=await read('businesses.json'), extra=await read('additional-businesses.json')
const research=await read('research-businesses.json'),restaurantResearch=await read('restaurant-research.json'),transit=await read('transit.json')
const businesses={checkedAt:restaurantResearch.checkedAt,records:[...base.records,...extra.records,...research.records,...restaurantResearch.records]}
// The same restaurant appears on both platforms. Keep its original coordinates and both links.
const cloud=businesses.records.find(r=>r.name==='云端漫居餐厅')
if(cloud)cloud.additionalSources=[{source:'高德地图',url:'https://www.amap.com/place/B0HRRMRLB2'}]
const bounds=[87.410,48.563,87.475,48.599]
const features=[]
for(const e of raw.elements){
  const tags=e.tags||{}, coords=e.geometry?.map(p=>[p.lon,p.lat])
  let geometry
  if(e.type==='node'&&Number.isFinite(e.lon)&&Number.isFinite(e.lat))
    geometry={type:'Point',coordinates:[e.lon,e.lat]}
  else if(e.type==='way'&&coords?.length>1){
    const closed=coords.length>=4&&coords[0][0]===coords.at(-1)[0]&&coords[0][1]===coords.at(-1)[1]
    const area=closed&&(tags.building||tags.landuse||tags.natural==='water'||tags.amenity||tags.tourism||tags.shop)
    geometry=area?{type:'Polygon',coordinates:[coords]}:{type:'LineString',coordinates:coords}
  }
  if(!geometry)continue
  // Keep useful map attributes in the derived view. The original is separate.
  const properties={osmType:e.type,osmId:e.id}
  for(const k of ['name','name:zh','building','height','building:levels','highway','waterway','natural','landuse','tourism','amenity','shop','place','bridge','surface'])
    if(tags[k]!=null)properties[k]=tags[k]
  features.push({type:'Feature',properties,geometry})
}
const geo={type:'FeatureCollection',queryBbox:bounds,features}
await write('osm-hemu.geojson',JSON.stringify(geo)+'\n')

// Local metres for game prototyping. Clip long OSM ways to the query extent.
const originPoint=[87.4303716,48.5692063],rad=Math.PI/180
const metresX=111320*Math.cos(originPoint[1]*rad),metresZ=111320
const local=([x,y])=>[(x-originPoint[0])*metresX,(originPoint[1]-y)*metresZ]
const [minX,maxZ]=local([bounds[0],bounds[1]]),[maxX,minZ]=local([bounds[2],bounds[3]])
const limits=[minX,minZ,maxX,maxZ]
function segment(a,b){
  let lo=0,hi=1
  const dx=b[0]-a[0],dz=b[1]-a[1]
  for(const [p,q] of [[-dx,a[0]-minX],[dx,maxX-a[0]],[-dz,a[1]-minZ],[dz,maxZ-a[1]]]){
    if(Math.abs(p)<1e-10){if(q<0)return null;continue}
    const t=q/p
    if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t)
    if(lo>hi)return null
  }
  return [[a[0]+lo*dx,a[1]+lo*dz],[a[0]+hi*dx,a[1]+hi*dz]]
}
function lineParts(line){
  const out=[]
  for(let i=1;i<line.length;i++){
    const s=segment(line[i-1],line[i]);if(!s)continue
    const last=out.at(-1),end=last?.at(-1)
    if(end&&Math.hypot(end[0]-s[0][0],end[1]-s[0][1])<.01)last.push(s[1])
    else out.push(s)
  }
  return out
}
function ring(points){
  let p=points
  for(const [axis,edge,sign] of [[0,minX,1],[0,maxX,-1],[1,minZ,1],[1,maxZ,-1]]){
    if(!p.length)break
    const next=[];let a=p.at(-1),da=(a[axis]-edge)*sign
    for(const b of p){
      const db=(b[axis]-edge)*sign
      if((da>=0)!==(db>=0)){
        const t=da/(da-db);next.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
      }
      if(db>=0)next.push(b)
      a=b;da=db
    }
    p=next
  }
  return p.length>=3?p:null
}
const gameFeatures=[]
for(const f of features){
  const g=f.geometry,p=f.properties
  if(g.type==='Point')continue
  const polygon=g.type==='Polygon'
  const coords=(polygon?g.coordinates[0]:g.coordinates).map(local)
  const shapes=polygon?[ring(coords)].filter(Boolean):lineParts(coords)
  for(const shape of shapes)gameFeatures.push({osmType:p.osmType,osmId:p.osmId,
    kind:p.building?'building':p.highway?'road':p.waterway||p.natural==='water'?'water':p.landuse?'landuse':'other',
    name:p.name||null,attributes:p,shape:polygon?'ring':'line',xz:shape.map(v=>v.map(n=>+n.toFixed(2)))})
}
await write('game-reference.json',JSON.stringify({license:'ODbL-1.0',attribution:'© OpenStreetMap contributors',
  sourceTimestamp:raw.osm3s?.timestamp_osm_base,originWgs84:originPoint,units:'metres',
  axes:'x east, z south; no elevation',queryBounds:limits,features:gameFeatures})+'\n')

// Approximate display-only conversion. Source BD-09 coordinates remain intact
// in businesses.json. This is not a surveying or navigation transformation.
const pi=Math.PI
function bdToGcj(lon,lat){
  const x=lon-.0065,y=lat-.006,z=Math.hypot(x,y)-.00002*Math.sin(y*pi*3000/180)
  const t=Math.atan2(y,x)-.000003*Math.cos(x*pi*3000/180)
  return [z*Math.cos(t),z*Math.sin(t)]
}
function delta(lon,lat){
  const x=lon-105,y=lat-35
  let a=-100+2*x+3*y+.2*y*y+.1*x*y+.2*Math.sqrt(Math.abs(x))
  a+=(20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3
  a+=(20*Math.sin(y*pi)+40*Math.sin(y*pi/3))*2/3
  a+=(160*Math.sin(y*pi/12)+320*Math.sin(y*pi/30))*2/3
  let b=300+x+2*y+.1*x*x+.1*x*y+.1*Math.sqrt(Math.abs(x))
  b+=(20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3
  b+=(20*Math.sin(x*pi)+40*Math.sin(x*pi/3))*2/3
  b+=(150*Math.sin(x*pi/12)+300*Math.sin(x*pi/30))*2/3
  const rad=lat*pi/180,magic=1-.006693421622965943*Math.sin(rad)**2
  const root=Math.sqrt(magic),earth=6378245
  return [b*180/(earth/root*Math.cos(rad)*pi),a*180/((earth*(1-.006693421622965943))/(magic*root)*pi)]
}
function approximateWgs(lon,lat,system){
  if(system==='WGS84')return [lon,lat]
  const target=system==='BD-09'?bdToGcj(lon,lat):[lon,lat]
  let p=[...target]
  for(let i=0;i<5;i++){
    const d=delta(...p)
    p=[target[0]-d[0],target[1]-d[1]]
  }
  return p
}
const points=businesses.records.map((r,i)=>{
  const p=r.sourcePosition
  const coordinates=['BD-09','GCJ-02','WGS84'].includes(p?.system)?approximateWgs(p.longitude,p.latitude,p.system):null
  const inBounds=coordinates&&coordinates[0]>=bounds[0]&&coordinates[0]<=bounds[2]&&coordinates[1]>=bounds[1]&&coordinates[1]<=bounds[3]
  return {...r,source:r.source??'携程',id:i+1,estimatedWgs84:inBounds?coordinates.map(n=>+n.toFixed(7)):null}
})
await write('business-map-points.json',JSON.stringify({
  note:'平台 BD-09 或 GCJ-02 经非官方近似换算为 WGS84；OSM 坐标直接使用。不能用于测绘或精确定位。',
  records:points
},null,2)+'\n')

const [west,south,east,north]=bounds,origin=(north+south)/2
const mx=111320*Math.cos(origin*pi/180),my=111320
const width=(east-west)*mx,height=(north-south)*my
const project=([x,y])=>[(x-west)*mx,(north-y)*my]
const path=coords=>coords.map((p,i)=>{
  const [x,y]=project(p)
  return (i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)
}).join('')
const layers={land:[],water:[],buildings:[],roads:[],places:[]}
for(const f of features){
  const p=f.properties,g=f.geometry
  if(g.type==='Point'){
    if(p.name){const [x,y]=project(g.coordinates);layers.places.push({x,y,name:p.name})}
    continue
  }
  const coords=g.type==='Polygon'?g.coordinates[0]:g.coordinates
  const d=path(coords)+(g.type==='Polygon'?'Z':'')
  if(p.building)layers.buildings.push(d)
  else if(p.waterway||p.natural==='water')layers.water.push({d,area:g.type==='Polygon'})
  else if(p.highway)layers.roads.push({d,major:['primary','secondary','tertiary','residential','unclassified'].includes(p.highway)})
  else if(p.landuse)layers.land.push(d)
}
const pins=points.filter(p=>p.estimatedWgs84).map(p=>{
  const [x,y]=project(p.estimatedWgs84);return {id:p.id,x,y,zone:p.zone,name:p.name}
})
const stops=transit.stops.map(s=>{
  const p=s.sourcePosition
  if(!p)return {...s,point:null}
  const wgs=approximateWgs(p.longitude,p.latitude,p.system)
  const inBounds=wgs[0]>=west&&wgs[0]<=east&&wgs[1]>=south&&wgs[1]<=north
  const point=inBounds?project(wgs):null
  return {...s,point}
})
const payload=JSON.stringify({width,height,layers,points,pins,transit:{...transit,stops},checkedAt:businesses.checkedAt}).replaceAll('<','\\u003c')
const template=await readFile(join(dir,'viewer-template.html'),'utf8')
await write('地图.html',template.replace('/* MAP_DATA */', 'const data='+payload+';'))
console.log('Map features',features.length,'buildings',layers.buildings.length,'businesses',points.length,'estimated pins',pins.length)
