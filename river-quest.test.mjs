import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

let position=[0,0],ice=false,saves=0,notices=[]
const context={
 progress:{money:8},nav:null,sites:[[0,0,'起点'],null,null,null,null,[0,0,'禾木桥']],
 riverX:()=>100,nearBridge:()=>false,ok:()=>true,nearestWalk:(x,z)=>[x,z],
 D:(x,z)=>Math.hypot(x-position[0],z-position[1]),frozen42:()=>ice,
 save:()=>saves++,toast:s=>notices.push(s)
}
runInNewContext(readFileSync(new URL('./river-quest.js',import.meta.url),'utf8'),context)
function offer(){let action=null;context.riverQuestOffer((label,fn)=>{action=fn});return action}
offer()();assert.equal(context.progress.riverQuest,1)
position=[110,-212];offer()();assert.equal(context.progress.riverQuest,2)
position=[110,-290];offer()();assert.equal(context.progress.riverQuest,2)
ice=true;offer()();assert.equal(context.progress.riverQuest,3)
position=[0,0];offer()();assert.equal(context.progress.riverQuest,4)
assert.equal(context.progress.money,28);assert.equal(offer(),null);assert.equal(saves,4)
assert.equal(context.riverQuestTarget(),null)
context.progress.riverQuest=999;assert.equal(context.riverQuestState().stage,0)
console.log('River survey progression, ice requirement and one-time reward passed')
