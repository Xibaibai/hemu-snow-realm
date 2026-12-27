const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),path=require('path'),assert=require('assert')
;(async()=>{
const b=await chromium.launch({executablePath:process.env.BROWSER_PATH||path.resolve('../../.test-run/web-renderer/chrome-win/headless_shell.exe'),args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1200,height:750},offline:true}),errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const out=path.resolve(process.env.HEMU_OUTPUT||'.')
 await p.goto(pathToFileURL(path.join(out,'index.html')).href)
 await p.waitForSelector('body[data-ready]',{timeout:15000})
 await p.addStyleTag({content:'nav,header,aside{opacity:0}'})
 for(let i=0;i<7;i++){
  await p.locator('button').nth(i).click()
  console.log(i,await p.locator('#stats').innerText())
  await p.screenshot({path:path.join(out,'view'+i+'.jpg'),quality:92})
 }
 let options=await p.locator('option').evaluateAll(list=>list.map(o=>o.value).filter(Boolean))
 assert.equal(options.length,35)
 for(let name of options){
  await p.selectOption('select',name)
  assert(parseInt(await p.locator('#stats').innerText())>0)
 }
 await p.selectOption('select','')
 assert.deepEqual(errors,[])
 console.log('Verified 7 views and',options.length,'individual assets')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
