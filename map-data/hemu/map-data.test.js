import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))

test('Hemu vector snapshot contains buildings, roads and water with valid coordinates',()=>{
  const raw=read('osm-raw.json'),geo=read('osm-hemu.geojson')
  assert.ok(raw.osm3s.timestamp_osm_base)
  assert.equal(geo.type,'FeatureCollection')
  for(const key of ['building','highway','waterway'])
    assert.ok(geo.features.some(f=>f.properties[key]),'Missing '+key)
  for(const f of geo.features){
    const points=f.geometry.type==='Point'?[f.geometry.coordinates]:
      f.geometry.type==='Polygon'?f.geometry.coordinates.flat():f.geometry.coordinates
    for(const [x,y] of points)assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<=180&&Math.abs(y)<=90)
  }
})

test('business records retain sources and distinguish estimated coordinates',()=>{
  const {records}=read('business-map-points.json')
  assert.ok(records.length>=50)
  assert.ok(records.filter(r=>r.source==='高德地图').length>=20)
  assert.equal(new Set(records.map(r=>r.name)).size,records.length)
  for(const zone of ['新村','老村'])assert.ok(records.some(r=>r.zone===zone))
  for(const r of records){
    assert.equal(new URL(r.url).protocol,'https:')
    assert.ok(r.name&&r.address)
    if(r.estimatedWgs84){
      assert.ok(['BD-09','GCJ-02','WGS84'].includes(r.sourcePosition?.system)&&r.sourcePosition.url)
      const [x,y]=r.estimatedWgs84
      assert.ok(x>=87.410&&x<=87.475&&y>=48.563&&y<=48.599)
    }
  }
  for(const r of records.filter(r=>r.locationNote?.includes('脱敏')))assert.equal(r.estimatedWgs84,null)
})

test('expanded public business research remains uniquely sourced and marks uncertain records',()=>{
  const {records}=read('business-map-points.json')
  assert.ok(records.length>=110)
  assert.ok(records.some(r=>r.source==='OpenStreetMap'))
  assert.ok(records.some(r=>r.locationNote?.includes('营业状态待核实')))
  assert.ok(records.some(r=>r.name==='乌托邦食喻餐吧'&&r.source==='高德地图'))
  assert.equal(new Set(records.map(r=>r.name)).size,records.length)
  for(const r of records){
    assert.ok(r.source&&r.url)
    if(r.source==='OpenStreetMap')assert.equal(r.sourcePosition.system,'WGS84')
  }
})

test('transit routes expose source links and only pin sourced stop coordinates',()=>{
  const t=read('transit.json')
  assert.ok(t.routes.length>=5)
  assert.ok(t.routes.some(r=>r.stops.includes('白桦林')))
  assert.ok(t.routes.some(r=>r.stops.includes('新村第三站')))
  assert.ok(t.routes.every(r=>t.sources.some(s=>s.id===r.source)))
  assert.ok(t.stops.some(s=>s.source==='高德地图'&&s.sourcePosition.system==='GCJ-02'))
  assert.ok(t.stops.some(s=>!s.sourcePosition&&s.locationNote))
})

test('game reference is clipped to its local metre bounds',()=>{
  const {queryBounds:[minX,minZ,maxX,maxZ],features}=read('game-reference.json')
  assert.ok(features.some(f=>f.kind==='building'))
  for(const f of features)for(const [x,z] of f.xz){
    assert.ok(Number.isFinite(x)&&Number.isFinite(z))
    assert.ok(x>=minX-.02&&x<=maxX+.02&&z>=minZ-.02&&z<=maxZ+.02)
  }
})
