const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('assert')
;(async()=>{let br=await chromium.launch({executablePath:process.env.BROWSER_PATH||process.cwd()+'/.test-run/web-renderer/chrome-win/headless_shell.exe',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
const p=await br.newPage({viewport:{width:1360,height:780},offline:true})
p.on('pageerror',e=>console.log(e.message));p.on('console',m=>console.log(m.text().slice(0,350)))
await p.addInitScript(()=>window.capture=true)
await p.goto(pathToFileURL(__dirname+'/dist/index.html').href)
await p.waitForFunction(()=>window.probe,null,{timeout:45000})

const data=await p.evaluate(()=>{
 const {shops,sites,platform,stops,dispatch,inn,route,ok,relocate,step,lines,atlas42,riverX,canCross}=probe
 let results=[],missing=[],water=[],blocked=[],names=shops.filter(s=>s.at)
 let distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 for(let s of names){
 let stop=stops.reduce((a,b)=>distance(a,s.at)<distance(b,s.at)?a:b)
 let origin=platform(stops.indexOf(stop))
 if(!route(s.at,...origin))missing.push(s.name)
 relocate(...s.at);step(.02)
 if(!document.getElementById('hint').textContent.includes(s.name.slice(0,15)))blocked.push([s.name,document.getElementById('hint').textContent])
 }
 for(let site of [sites[3],sites[4],sites[5],sites[8],inn,stops[14],stops[7],stops[0]]){
 let start=performance.now()
 results.push([site[2],!!route(site,...dispatch.slice(0,2)),Math.round(performance.now()-start)])
 }
 for(let [l,b] of atlas42.paths.entries())for(let pts of b)for(let [x,z]of pts){
 if(!canCross(x,z))water.push([l,x,z])
 }
 return {missing,blocked,results,water:water.length,allStops:stops.every((s,j)=>ok(...platform(j))),covered:names.length}
})
console.log(data)
assert(data.allStops&&data.water===0&&!data.missing.length&&!data.blocked.length&&data.results.every(a=>a[1]))
}finally{await br.close()}})()
