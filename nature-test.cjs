const {chromium}=require('playwright-core'),path=require('path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('url')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||path.resolve('../.test-run/web-renderer/chrome-win/headless_shell.exe'),args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1080,height:660},offline:true}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>window.capture=true)
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href)
  const ready=()=>page.waitForFunction(()=>window.probe,null,{timeout:90000})
  const capture=async name=>{if(process.env.NATURE_SHOTS)await page.screenshot({path:path.join(process.env.NATURE_SHOTS,name+'.jpg')})}
  await ready()
  await page.evaluate(()=>{probe.orbit(0,17,.48);probe.draw(.016)})
  await capture('clear53')
  const depths=await page.evaluate(()=>{
   const {p,nature,climate,step,draw}=probe
   const before=nature.sample(p.x,p.z).depth
   climate.mode=4
   for(let i=0;i<110;i++)step(.05)
   document.getElementById('hour').click()
   draw(.03)
   return [before,nature.sample(p.x,p.z).depth]
  })
  assert.ok(depths[1]>depths[0]+.08)
  await capture('storm53')
  const fall=await page.evaluate(()=>{
   const {nature,relocate,p,step,draw,climate}=probe
   climate.mode=1
   relocate(-1322,-114);probe.orbit(.32,12,.47)
   nature.spell('f',p.x,p.z,5);nature.spell('r',p.x,p.z,5)
   p.vx=8
   for(let i=0;i<10;i++)step(.04)
   draw(.016)
   return p.fallen
  })
  assert.equal(fall,true)
  await capture('fall53')
  const hours=await page.evaluate(()=>{
   for(let i=0;i<45;i++)probe.step(.04)
   if(probe.p.fallen)throw Error('recovery')
   probe.nature.track(-1319,-108,.18,1)
   probe.saveEnvironment()
   return probe.nature.elapsedHours
  })
  await page.reload();await ready()
  assert.ok(await page.evaluate(h=>probe.nature.elapsedHours>=h&&probe.nature.trackAt(-1319,-108)>.9,hours))
  assert.deepEqual(errors,[])
  console.log('Storm, ice fall, recovery and persistent snow passed',depths)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
