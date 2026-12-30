const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('assert')
;(async()=>{let br=await chromium.launch({executablePath:process.env.BROWSER_PATH||process.cwd()+'/.test-run/web-renderer/chrome-win/headless_shell.exe',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
const p=await br.newPage({viewport:{width:1152,height:648},offline:true})
p.on('pageerror',e=>console.log(e.message));p.on('console',m=>console.log(m.text().slice(0,350)))
await p.addInitScript(()=>window.capture=true)
await p.goto(pathToFileURL(__dirname+'/dist/index.html').href)
await p.waitForFunction(()=>window.probe,null,{timeout:45000})

console.log(await p.evaluate(()=>{
let {p,step,draw,game,keys,journey,duel,ok}=probe
const tap=k=>{for(let n of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(n,{key:k}))}
function walk(k,n){keys.add(k);for(let j=0;j<n;j++)step(.05);keys.clear()}
function report(){return [p.x,p.z,game().station,game().ride,document.getElementById('hint').textContent]}
let out=[report()]
probe.orbit(0,23,.7)
follow(probe.sites[0]);tap('e');out.push(report(),game().progress.money)
if(!game().progress.cup)throw Error('tea')
follow(probe.platform(0));tap('3');tap('e');out.push(report())
if(!game().ride)throw Error('board')
for(let i=0;i<6000&&game().ride;i++)step(.05)
out.push(report());if(game().station!==15||game().ride)throw Error('arrival')
follow([65,6]);tap('e');out.push(report());walk('',505);out.push(report())
if(!game().contest)throw Error('lift')
for(let i=0;i<8300&&game().contest;i++){
 keys.clear();if((2750-p.x)%850<55)keys.add('a')
 if(p.x<491&&p.x>468)tap('r')
 step(.05)
 if(i%800===0)out.push(report(),game().contest?.speed)
}
out.push(report(),game().progress.lastRun)
function follow(dest){
 for(let j=0;j<3500;j++){
 let d=Math.hypot(dest[0]-p.x,dest[1]-p.z);if(d<2.5)break
 let [a,b]=probe.route(dest)||dest
 probe.orbit(Math.atan2(p.x-a,p.z-b),24,.7)
 keys.clear();keys.add('w');step(.05)
 }
 keys.clear();step(.05);out.push(report());if(Math.hypot(p.x-dest[0],p.z-dest[1])>3) throw Error(JSON.stringify(out))
}
follow([0,-59]);tap('e');out.push(!!duel())
probe.orbit(0,35,.923);walk('s',31);if(!duel()?.open)throw Error('left hunt too early');tap('h');out.push(!!duel())
follow([0,-50]);follow([-32,-50]);follow([25,-35]);follow(probe.platform(15));tap('1');tap('e')
if(!game().ride)throw Error('return '+JSON.stringify(out))
for(let i=0;i<4200&&game().station!==2;i++)step(.05)
tap('e');if(game().ride||game().station!==2)throw Error('bridge')
follow([-1324.5,-107]);out.push(probe.climate.hour)
return out
}))
}finally{await br.close()}})()
