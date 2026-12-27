const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('assert')
;(async()=>{let br=await chromium.launch({executablePath:process.env.BROWSER_PATH||process.cwd()+'/.test-run/web-renderer/chrome-win/headless_shell.exe',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
const p=await br.newPage({viewport:{width:1152,height:648},offline:true})
p.on('pageerror',e=>console.log(e.message));p.on('console',m=>console.log(m.text().slice(0,350)))
await p.addInitScript(()=>window.capture=true)
await p.goto(pathToFileURL(__dirname+'/dist/index.html').href)
await p.waitForFunction(()=>window.probe,null,{timeout:45000})

console.log(await p.evaluate(()=>{
 let {game,relocate,climate,step,models,banks,people,keys,inn,dispatch,stops,sites}=probe,g=game().progress
 const tap=key=>{for(let n of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(n,{key}))}
 const use=(x,z)=>{relocate(x,z);step(.05);tap('e');step(.05)}
 const check=b=>{if(!b)throw Error(JSON.stringify([g,document.getElementById('hint').textContent]))}
 for(let m of models)for(let c of m.p.children){c.geometry.computeBoundingBox();check(c.geometry.boundingBox.min.y>-2)}
 use(...dispatch);use(...sites[0]);use(...inn);check(g.money===20);use(...inn);check(g.money===20)
 use(-1324.5,-107);check(g.day===2)
 use(...dispatch);use(...inn);use(...sites[2]);check(g.money===35)
 climate.mode=1;use(-1324.5,-107);use(...dispatch);use(...stops[15]);use(...inn);check(g.money===53)
 use(-1324.5,-107);climate.mode=4;for(let i=0;i<430;i++)step(.05)
 check(climate.cover>.99);use(...dispatch);use(...sites[2]);use(...inn);check(g.money===75)
 climate.mode=1;climate.hour=13;for(let i=0;i<160;i++)step(.05)
 check(people[2].x>inn[0]+3)
 relocate(65,6);step(.05);tap('q');tap('e')
 for(let i=0;i<510;i++)step(.05)
 check(game().contest?.path[0]===0)
 for(let i=0;i<7600&&game().contest;i++)step(.05)
 check(g.lastRun?.lift===2)
 return [g.day,g.money,g.delivered,g.lastRun,banks.length]
}))
}finally{await br.close()}})()
