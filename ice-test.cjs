const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('assert')
;(async()=>{let br=await chromium.launch({executablePath:process.env.BROWSER_PATH||process.cwd()+'/.test-run/web-renderer/chrome-win/headless_shell.exe',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
const p=await br.newPage({viewport:{width:1152,height:648},offline:true})
p.on('pageerror',e=>console.log(e.message));p.on('console',m=>console.log(m.text().slice(0,350)))
await p.addInitScript(()=>window.capture=true)
await p.goto(pathToFileURL(__dirname+'/dist/index.html').href)
await p.waitForFunction(()=>window.probe,null,{timeout:45000})

const data=await p.evaluate(()=>{
 let {step,cast,keys,waves,onSheet,p,grove,relocate,ok,draw}=probe
 const wait=n=>{for(let i=0;i<n;i++)step(1/60)}
 function coast(ice){
 relocate(0,2);if(ice)cast('r');wait(60)
 keys.add('d');wait(30);keys.clear()
 let x=p.x;wait(30);return Math.abs(p.x-x)}
 let dry=coast(false),ice=coast(true)
 cast('f');wait(55)
 let melted=!waves.length
 wait(100)
 let t=grove.find(t=>t.x< -1420&&t.z< -200&&ok(t.x+2,t.z))
 relocate(t.x+2,t.z);cast('r');wait(65);draw(.01)
 let trees=waves[0].trees.length,tint=t.tree.instanceColor.array[t.j*3+2]
 wait(330)
 return {dry,ice,melted,trees,tint,reset:t.tree.instanceColor.array[t.j*3+2],waves:waves.length,old:document.querySelectorAll('iframe,#port,#back').length}
})
console.log(data)
assert(data.ice>data.dry*2&&data.trees>0&&data.tint>1&&data.reset===1&&data.melted&&data.waves===0&&data.old===0)
}finally{await br.close()}})()
