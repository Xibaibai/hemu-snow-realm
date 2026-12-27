const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('assert')
;(async()=>{let br=await chromium.launch({executablePath:process.env.BROWSER_PATH||process.cwd()+'/.test-run/web-renderer/chrome-win/headless_shell.exe',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
const p=await br.newPage({viewport:{width:1360,height:780},offline:true})
p.on('pageerror',e=>console.log(e.message));p.on('console',m=>console.log(m.text().slice(0,350)))
await p.addInitScript(()=>window.capture=true)
await p.goto(pathToFileURL(__dirname+'/dist/index.html').href)
await p.waitForFunction(()=>window.probe,null,{timeout:45000})

const a=await p.evaluate(()=>{
 const {shops,ok,relocate,flow42,riverX,canCross,cast,sites,inn,game,stops,platform,step,p,draw,orbit,keys,route,climate}=probe
 const tap=key=>{for(let n of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(n,{key}))}
 const wait=t=>{for(let j=0;j<t;j++)step(.05)}
 const check=(b,reason)=>{if(!b)throw Error(reason+' '+[p.x,p.z,game().station,document.getElementById('hint').textContent])}
 let entrances=shops.filter(s=>s.at),bad=entrances.filter(s=>!ok(...s.at.slice(0,2)))
 check(!bad.length,'entrance '+bad.map(s=>s.name))
 let btn=(name,q)=>[...document.querySelectorAll('#'+name+' button')].find(b=>b.textContent.includes(q)).click()
 let search=q=>{let i=document.getElementById('query42');i.value=q;i.dispatchEvent(new Event('input'))}
 const special=probe.buildings42.filter(b=>b.info)
 check(special.length===9&&special.filter(b=>b.info.type==='ger').length===4,'mapped landmarks')
 check(special.find(b=>b.info.name==='禾木山庄餐厅').outline.length===12,'restaurant footprint')
 tap('m');search('禾木山庄餐厅');btn('rows42','地标')
 check(game().nav?.[2]==='禾木山庄餐厅'&&ok(...game().nav.slice(0,2),.49),'restaurant destination')
 tap('m');search('331号');check(document.getElementById('rows42').textContent.includes('库迪咖啡'),'directory')
 search('西融精舍');btn('rows42','指路');wait(2)
 const goal=game().nav
 check(goal?.[2]==='西融精舍','shop nav')
 relocate(...platform(0));tap('2');wait(1);tap('e');wait(3)
 check(game().ride,'bus 2')
 tap('m');btn('types42','站点');btn('rows42','新村二号')
 for(let j=0;j<2300&&game().ride;j++)step(.05)
 check(!game().ride&&game().station===6&&game().nav===goal,'stop request')
 const walk=dest=>{
 for(let j=0;j<1700&&Math.hypot(dest[0]-p.x,dest[1]-p.z)>2;j++){
 let [a,b]=route(dest)||dest;probe.orbit(Math.atan2(p.x-a,p.z-b),24,.7);keys.add('w');step(.05)
 }
 keys.clear();wait(3);check(Math.hypot(dest[0]-p.x,dest[1]-p.z)<3,'walk '+dest)
 }
 walk(goal);tap('e');check(game().progress.book.includes(118),'shop E')
 walk(inn)
 let z=-212
 while(z>-290&&(!ok(riverX(z)+9,z)||!ok(riverX(z)-9,z)||canCross(riverX(z),z)))z--
 check(z>-290,'could not find bank')
 let x=riverX(z)
 relocate(x+9,z);orbit(1.1,34,.78);wait(2);cast('r');p.face=-Math.PI/2;wait(28)
 check(flow42.floes.length===1&&canCross(x,z),'freeze river')
 climate.mode=1;climate.hour=13;orbit(.77,36,.69);draw(.05)
 return [shops.length,entrances.length,bad.length,game().progress.book,z]
})
console.log('Directory, entrances, blocked, visit, ice test',a)
if(process.env.SAVE_TEST_SCREENSHOT)await p.screenshot({path:process.env.SAVE_TEST_SCREENSHOT,quality:93})
console.log(await p.evaluate(()=>{
 const {flow42,riverX,canCross,cast,game,step,p,keys,orbit,relocate}=probe
 const wait=t=>{for(let j=0;j<t;j++)step(.05)}
 const check=(b,reason)=>{if(!b)throw Error(reason+' '+[p.x,p.z,p.vx,flow42.floes.length])}
 const z=p.z,x=riverX(z)
 orbit(0,26,.7);keys.add('a');wait(32);keys.clear();check(p.x<x+3&&p.x>x-3,'walk onto ice')
 cast('t');wait(7);check(flow42.charge>0,'charge')
 wait(26);cast('f');p.face=Math.PI/2;wait(9);check(flow42.steam.length>0,'steam')
 wait(16);check(!canCross(x,z)&&Math.abs(p.x-x)>6.4,'recover')
 wait(14);cast('r');p.face=-Math.PI/2;wait(28);keys.add('a');wait(80);keys.clear()
 check(p.x<x-6.4,'cross ice')
 wait(280);check(!canCross(x,z),'expiry')
 cast('u');p.face=0;wait(10);check(flow42.gust>0&&p.vz>0,'wind')
 return 'freeze, shock, thaw, bank rescue, passage, expiry and wind passed'
}))
}finally{await br.close()}})()
