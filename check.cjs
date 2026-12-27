const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),assert=require('assert')
;(async()=>{
let br=await chromium.launch({executablePath:process.env.BROWSER_PATH||process.cwd()+'/.test-run/web-renderer/chrome-win/headless_shell.exe',args:['--enable-unsafe-swiftshader','--use-angle=d3d11']})
try{
const page=await br.newPage({offline:true})
page.on('pageerror',e=>console.log(e.message))
await page.addInitScript(()=>window.capture=true)
await page.goto(pathToFileURL(__dirname+'/dist/index.html').href)
await page.waitForFunction(()=>window.probe)
const results=await page.evaluate(()=>{
 const {duel,step,game,p,keys}=probe
 const tap=k=>{window.dispatchEvent(new KeyboardEvent('keydown',{key:k}));window.dispatchEvent(new KeyboardEvent('keyup',{key:k}))}
 let results=[]
 for(let fps of [20,30,60])for(let mode of ['idle','J','magic','active']){
 if(duel())tap('e');probe.relocate(0,-59);tap('e');game().progress.crown=false;let g=duel(),repeats=0,slams=0,prev='',dodges=0
 if(mode==='J')keys.add('j')
 for(let i=0;i<fps*150&&!g.end;i++){
 if(g.phase!==prev){if(g.phase==='rush'&&prev==='charge')repeats++;if(g.phase==='leap')slams++;prev=g.phase}
 if(mode==='active'||mode==='magic'){
 keys.clear()
 let b=g.b,d=Math.hypot(p.x-b.x,p.z-b.z)
 if(mode==='active'){
 if(g.phase==='leap'){
 let x=g.safe.x-p.x,z=g.safe.z-p.z
 if(Math.abs(x)>.6)keys.add(x>0?'d':'a')
 if(Math.abs(z)>.6)keys.add(z>0?'s':'w')
 keys.add('shift')
 }
 if(g.phase==='rush'&&g.timer<.26&&!p.roll){
 let a=g.dirB+Math.PI/2;if(Math.sin(a)*p.x+Math.cos(a)*(p.z+65)>0)a+=Math.PI
 keys.add(Math.abs(Math.sin(a))>.7?(Math.sin(a)>0?'d':'a'):(Math.cos(a)>0?'s':'w'))
 tap(' ');if(p.roll)dodges++
 }
 if(g.phase==='quake'&&g.timer<.35&&!p.air)tap('k')
 if(g.phase==='sweep'&&g.timer<.19&&!p.roll){tap(' ');if(p.roll)dodges++}
 }
 if(i%Math.max(1,Math.round(fps*.1))===0&&!p.action&&!p.down&&!p.roll){
 let k=['t','i','f','o','r','u'].find(k=>!(g.cd[k]>0&&g.cd[k]>g.t+g.base)&&(!'ru'.includes(k)||d<6.5))
 if(k)tap(k);else if(mode==='active'&&d<3.55)tap('j')
 }}
 step(1/fps)
 }
 results.push([fps,mode,+g.t.toFixed(2),g.hp,g.b.hp,g.stage,repeats,slams,dodges])
 }
 probe.relocate(0,-57);tap('h')
 return results
})
console.table(results.map(([fps,mode,time,player,boss,stage,doubleCharge,slam,roll])=>({fps,mode,time,player,boss,stage,doubleCharge,slam,roll})));require('fs').writeFileSync(__dirname+'/balance.json',JSON.stringify(results,null,1))
for(let a of results){if(a[1]==='J'||a[1]==='idle')assert(a[3]===0&&a[4]>0);if(a[1]==='magic')assert(a[3]===0);if(a[1]==='active')assert(a[4]===0&&a[3]>0&&a[5]===3&&a[6]>0&&a[7]>0)}
}finally{await br.close()}
})()
