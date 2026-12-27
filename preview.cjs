const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('assert')
;(async()=>{let br=await chromium.launch({executablePath:process.env.BROWSER_PATH||process.cwd()+'/.test-run/web-renderer/chrome-win/headless_shell.exe',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
const p=await br.newPage({viewport:{width:1360,height:780},offline:true})
p.on('pageerror',e=>console.log(e.message));p.on('console',m=>console.log(m.text().slice(0,350)))
await p.addInitScript(()=>window.capture=true)
await p.goto(pathToFileURL(__dirname+'/dist/index.html').href)
await p.waitForFunction(()=>window.probe,null,{timeout:45000})

const shot=async(name,fun)=>{console.log(name,await p.evaluate(fun));await p.screenshot({path:__dirname+'/'+name+'.jpg',quality:94})}
await shot('Village',()=>{
 let {climate,step,draw,orbit,game,buildings42,shops,ok,stops,platform,sites}=probe
 climate.hour=17;climate.mode=2;for(let i=0;i<30;i++)step(.05)
 orbit(.42,33,.75);draw(.03)
 return [buildings42.length,shops.filter(s=>s.at).length,stops.map((s,j)=>ok(...platform(j))),sites.map(s=>ok(s[0],s[1])),game().nav]
})
await shot('Atlas',()=>document.getElementById('mapbtn').click())
await shot('NorthMap',()=>{[...document.querySelectorAll('#tabs42 button')][2].click();document.querySelectorAll('#buses42 button')[1].click()})
await shot('Coach',()=>{
 document.getElementById('close').click();let {relocate,stops,step,draw,orbit,game,keys}=probe
 relocate(...stops[0]);dispatchEvent(new KeyboardEvent('keydown',{key:'2'}));step(.05);game().action();for(let i=0;i<82;i++)step(.05)
 orbit(probe.bus.rotation.y+.81,23,.32);draw(.04);return [game().ride,probe.bus.position]
})
await shot('North',()=>{
 let {step,draw,orbit,game,relocate,inn,climate}=probe
 if(game().ride){game().action();for(let i=0;i<900&&game().ride;i++)step(.05)}
 climate.mode=1;climate.hour=17.5;relocate(...inn);orbit(.02,34,.68);for(let i=0;i<68;i++)step(.05);draw(.03);return [game().ride,probe.p.x,probe.p.z]
})
await shot('Store',()=>{let {step,relocate,shops,orbit,draw,climate}=probe;climate.mode=1;relocate(...shops.find(s=>s.id===118).at);orbit(-.32,27,.54);for(let i=0;i<17;i++)step(.05);draw(.03)})
await shot('Bridge',()=>{let {sites,relocate,orbit,draw,step}=probe;relocate(...sites[5]);orbit(.48,36,.81);for(let i=0;i<24;i++)step(.05);draw(.03)})
}finally{await br.close()}})()
