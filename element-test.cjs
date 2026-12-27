const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('assert')
;(async()=>{let br=await chromium.launch({executablePath:process.env.BROWSER_PATH||process.cwd()+'/.test-run/web-renderer/chrome-win/headless_shell.exe',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
const p=await br.newPage({viewport:{width:1152,height:648},offline:true})
const errors=[]
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await p.addInitScript(()=>window.capture=true)
await p.goto(pathToFileURL(__dirname+'/dist/index.html').href)
await p.waitForFunction(()=>window.probe,null,{timeout:45000})

const report=await p.evaluate(()=>{
 const {elements,step,draw,duel,animals,p,cast,waves}=probe
 const tap=key=>{for(const name of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(name,{key}))}
 const wait=t=>{for(let n=0;n<Math.round(t*60);n++)step(1/60)}
 const must=(condition,msg)=>{if(!condition)throw Error(msg)}
 let damage={}
 for(const k of 'ftuio'){
  probe.relocate(0,-59);tap('e');let g=duel()
  g.timer=8;g.b.z=-66;p.z=-62
  let wolf=animals[0],d0=Math.hypot(wolf.x,wolf.z-g.b.z)
  tap(k);wait(.85);draw(.016)
  must(elements[0]?.k===k,k+' spawn')
  if(k==='i')must(g.b.hp===1080,'meteor early')
  if(k==='o')must(Math.hypot(wolf.x,wolf.z-g.b.z)<d0,'pull')
  if(k==='u')must(Math.abs(wolf.x)>5,'push')
  if(k==='t')must(elements[0].hit.size===3,'chain')
  wait(2.8);damage[k]=1080-g.b.hp;must(damage[k]>0,k+' damage')
  probe.relocate(0,-57);tap('h');must(!elements.length,'cleanup')
 }
 for(const k of 'ftuio'){
  tap(k);wait(.45);draw(.01);must(elements[0]?.k===k,k+' village')
  wait(6.3);must(!elements.length,'expire')
 }
 cast('r');wait(1.6);cast('f');wait(.38)
 must(elements[0]?.steam,'steam');wait(.5);must(!waves.length,'thaw')
 return damage
})
assert.deepStrictEqual(errors,[]);console.log(report)
}finally{await br.close()}})()
