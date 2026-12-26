import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createMelee} from './melee.js'

const flat=()=>0
async function setup(){
  const {createAegis}=await import('./aegis.js')
  const scene=new T.Scene(),fx=createAegis(scene,flat)
  function frame(dt){
    fx.update(dt,0,null,'high')
    const box=new T.Box3()
    for(const mesh of scene.children.filter(m=>m.visible)){
      const g=mesh.geometry,p=g.attributes.position
      assert.ok(g.drawRange.count>0&&g.drawRange.count<=g.index.count)
      for(let i=0;i<g.drawRange.count;i++){
        const point=new T.Vector3().fromBufferAttribute(p,g.index.getX(i))
        assert.ok(Number.isFinite(point.length()))
        box.expandByPoint(point)
      }
    }
    return box
  }
  return {fx,frame,scene}
}

test('guard opens in front, follows yaw and expires at the end of recovery',async()=>{
  const {fx,frame}=await setup()
  fx.cast('guard',3,0,5,Math.PI/2)
  const small=frame(.02),open=frame(.08)
  assert.ok(open.max.x<3)
  assert.ok(open.getSize(new T.Vector3()).z>small.getSize(new T.Vector3()).z)
  assert.ok(frame(.46).isEmpty())
})

test('perfect parry has a wider burst and a longer afterglow than block',async()=>{
  const {fx,frame}=await setup()
  fx.cast('block',0,0,0)
  const simple=frame(.07)
  assert.ok(!simple.isEmpty())
  assert.ok(frame(.26).isEmpty())
  fx.cast('parry',0,0,0)
  const full=frame(.07)
  assert.ok(full.getSize(new T.Vector3()).x>simple.getSize(new T.Vector3()).x)
  assert.ok(!frame(.26).isEmpty())
})

test('counter cut travels with the lunge then stays at the strike',async()=>{
  const {fx,frame}=await setup()
  const p={x:0,y:0,z:0}
  fx.cast('riposte',0,0,0,0,p)
  p.z=-2.25
  const hit=frame(.231)
  assert.ok(!hit.isEmpty()&&hit.max.z<-2)
  p.z=5
  assert.ok(frame(.085).max.z<-2)
  assert.ok(frame(.33).isEmpty())
})

test('overlapping effects reuse a bounded batch and clear on reset',async()=>{
  const {fx,frame,scene}=await setup()
  const meshes=[...scene.children]
  for(let i=0;i<64;i++)fx.cast(['guard','block','parry','riposte'][i%4],1,2,3,i)
  assert.ok(!frame(.16).isEmpty())
  assert.deepEqual(scene.children,meshes)
  assert.ok(frame(10).isEmpty())
  assert.ok(frame(.01).isEmpty())
})

test('golden riposte ribbon ends at the moving sword tip',()=>{
  const scene=new T.Scene(),root=new T.Group()
  const blade={action:'riposte',phase:0,base:new T.Vector3(0,.8,0),tip:new T.Vector3(1,.5,-1)}
  const melee=createMelee(scene,flat,{root,blade})
  melee.cast('riposte',0,0,0,0)
  root.position.z=-2
  blade.phase=.36
  blade.tip.set(.1,1.3,-4)
  blade.base.set(.3,.9,-2.7)
  melee.update(.23)
  const ribbon=scene.children.find(m=>m.visible&&m.geometry.attributes.paint)
  assert.ok(ribbon)
  const g=ribbon.geometry,last=g.index.getX(g.drawRange.count-1)
  const point=i=>new T.Vector3().fromBufferAttribute(g.attributes.position,i)
  assert.ok(point(last).lerp(point(last-1),.5).distanceTo(blade.tip)<1e-5)
  assert.ok(g.attributes.paint.getY(last)>.9)
  melee.update(10)
  assert.ok(scene.children.every(m=>!m.visible))
})
