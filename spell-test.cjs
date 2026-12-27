const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('assert')
;(async()=>{let br=await chromium.launch({executablePath:process.env.BROWSER_PATH||process.cwd()+'/.test-run/web-renderer/chrome-win/headless_shell.exe',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
const p=await br.newPage({viewport:{width:1152,height:648},offline:true})
const errors=[]
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await p.goto(pathToFileURL(__dirname+'/spells.html').href)
await p.waitForSelector('#spells58 button',{timeout:45000})
for(const key of 'rftuio'){
 if(key==='o')await p.setViewportSize({width:390,height:844})
 await p.locator('#spells58 [data-key="'+key+'"]').last().click({timeout:4000})
 const result=await p.evaluate(key=>{
  for(let n=0;n<(key==='i'?90:45);n++)probe.step(1/60)
  probe.draw(.016)
  return [probe.waves.length,probe.elements.map(e=>e.k),probe.r.getContext().getError()]
 },key)
 console.log(key,result)
 assert.deepStrictEqual(result,key==='r'?[1,[],0]:[0,[key],0])
 if(process.env.SPELL_SHOTS)await p.screenshot({path:process.env.SPELL_SHOTS+'/'+key+'.jpg'})
}
assert.deepStrictEqual(errors,[])
}finally{await br.close()}})().catch(e=>{console.error(e);process.exitCode=1})
