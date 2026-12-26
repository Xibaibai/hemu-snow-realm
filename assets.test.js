import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

function glb(name){
  const bytes=readFileSync(new URL('./assets/'+name+'.glb',import.meta.url))
  assert.equal(bytes.toString('ascii',0,4),'glTF')
  assert.equal(bytes.readUInt32LE(4),2)
  assert.equal(bytes.readUInt32LE(8),bytes.length)
  assert.equal(bytes.toString('ascii',16,20),'JSON')
  return JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString())
}
const expected={
  cabin:[],forest:['Spruce','Birch'],sword:[],
  warden:['Warden','hips','handL','grip','hemL','hemR','tips'],
  creatures:['Wolf','Golem','Dragon','Wolf_skin','Golem_skin','Dragon_skin'],
  dressing:['FencePost','FenceRail','FenceBrace','Reeds','Rowan','Drift','Cask','LogStack','Sledge','FrostHeart'],
  'dragon-armor':['Carapace','Crown','WolfArmor','GolemArmor','HeroPauldron'],
  'village-props':['Bridge','Lantern'],crystals:['GlacialShard'],
  boulders:['Boulder0','Boulder1','Boulder2'],
  bazaar:['Counter','Embroidery','Felt','Fruit','Flatbread','Samovar','Garland','SnowGate'],
  merchants:['MarketRig','TeaKeeper','Baker'],mill:['Watermill','MillWheel'],
  orrery:['Watchstone','Meridian','Keystone'],stag:['Stag','AltaiStag','hindL3','frontR3']
}
for(const [name,nodes] of Object.entries(expected)){
  test(name+' contains renderable glTF assets',()=>{
    const model=glb(name)
    assert.ok(model.meshes?.length)
    assert.ok(model.materials?.length)
    for(const node of nodes)assert.ok(model.nodes.some(n=>n.name===node),'Missing '+node)
    for(const image of model.images??[])assert.ok(image.bufferView!==undefined||image.uri?.startsWith('data:'))
    for(const mesh of model.meshes)for(const primitive of mesh.primitives){
      assert.ok(primitive.attributes.POSITION!==undefined)
      assert.ok(primitive.attributes.NORMAL!==undefined)
    }
  })
}

test('character meshes use skin weights and authored action clips',()=>{
  const actions={
    merchants:['Greet','Nod','WarmHands'],stag:['watch','graze','walk','flee'],
    warden:['idle','run','jump','dash','slash1','slash2','slash3','guard','riposte','ice','fire','storm','hurt','dead'],
    creatures:['Wolf','Golem','Dragon'].flatMap(name=>['idle','run','attack','hurt','dead'].map(action=>name+'_'+action))
  }
  for(const [name,clips] of Object.entries(actions)){
    const model=glb(name)
    assert.equal(model.skins.length,name==='creatures'?3:1)
    for(const skin of model.skins)assert.ok(skin.joints.length>=4)
    for(const node of model.nodes.filter(n=>n.mesh!==undefined)){
      assert.ok(model.skins[node.skin],name+' has a mesh without a rig')
      for(const primitive of model.meshes[node.mesh].primitives){
        const attrs=primitive.attributes
        assert.equal(model.accessors[attrs.POSITION].count,model.accessors[attrs.JOINTS_0].count)
        assert.equal(model.accessors[attrs.POSITION].count,model.accessors[attrs.WEIGHTS_0].count)
      }
    }
    for(const action of clips){
      const clip=model.animations.find(clip=>clip.name===action)
      assert.ok(clip?.channels.length,action+' needs animation channels')
      assert.ok(clip.channels.some(ch=>ch.target.path==='rotation'&&
        model.accessors[clip.samplers[ch.sampler].input].count>2),action+' needs rotation keys')
    }
  }
})

test('near forest models have three-dimensional crowns and vertex colors',()=>{
  const forest=glb('forest')
  for(const node of forest.nodes.filter(n=>n.mesh!==undefined)){
    const {attributes}=forest.meshes[node.mesh].primitives[0]
    const {count,min,max}=forest.accessors[attributes.POSITION]
    assert.ok(count>1000)
    assert.ok([0,1,2].every(axis=>max[axis]-min[axis]>.1))
    assert.equal(forest.accessors[attributes.COLOR_0].count,count)
  }
})
