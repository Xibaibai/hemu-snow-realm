const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),assert=require('node:assert/strict')

;(async()=>{
 const browser=await chromium.launch({
  executablePath:process.env.BROWSER_PATH||path.resolve('../.test-run/web-renderer/chrome-win/headless_shell.exe'),
  args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']
 })
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.addInitScript(()=>window.capture=true)
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href)
  await page.waitForFunction(()=>window.probe,null,{timeout:90000})
  const key=k=>page.keyboard.press(k)
  const shot=async name=>{
   if(!process.env.MOTION_SHOTS)return
   await page.evaluate(()=>probe.draw(0))
   await page.screenshot({quality:91,path:path.resolve(process.env.MOTION_SHOTS,name+'.jpg')})
  }
  const run=(n,held='')=>page.evaluate(([n,held])=>{
   const {keys,p,step,game,board,cam}=probe
   keys.clear();for(const k of held)keys.add(k)
   for(let i=0;i<n;i++)step(.025)
   keys.clear()
   const q=probe.villageBoard61()
   return {x:p.x,z:p.z,y:q?.y,heading:q?.heading,style:q?.style,speed:q?.speed,air:q?.air,
    mode:q?.surface,move:q?.trick?.label,guided:!!game().contest,fov:cam.fov,
    visible:board.visible,target:game().nav?.[2],foot:p.motion?.y}
  },[n,held])
  const check=(s,b)=>assert(b,JSON.stringify(s))
  await key('m')
  await page.locator('#summit62').click()
  let s=await run(18)
  check(s,s.x<2746&&s.x>2740&&s.speed>0&&!s.guided&&s.target==='我的木屋')
  const start=s
  s=await run(92,'w')
  check(s,s.x<start.x-15&&s.speed>10&&s.fov>start.fov)
  await shot('summit62')
  await run(10,' ')
  await key('m');await key('m')
  check(s,!(await run(1)).air)
  s=await run(55,'s')
  check(s,s.speed<1)
  const heading=s.heading
  s=await run(50,'sa')
  check(s,s.heading-heading>2.2&&s.speed<.1)
  await key('b')
  s=await run(3)
  check(s,!s.visible&&s.foot>800)
  // The flag course is physically connected to the upper mountain and village.
  // Crossing x=200 or x=65 must never select a race or remove the board.
  await page.evaluate(()=>probe.relocate(205,-40))
  await key('b')
  s=await run(480,'w')
  check(s,s.x<65&&s.z<-28&&s.visible&&!s.guided)
  await key('b')
  // A failed ravine jump returns to the departure side, never to the bottom.
  await page.evaluate(()=>probe.relocate(468.35,36.97))
  await key('b')
  await page.evaluate(()=>{const q=probe.villageBoard61();q.vx=-2;q.speed=2})
  await key('r');s=await run(80,'w')
  check(s,s.x>=468&&!s.air&&s.visible)
  await page.evaluate(()=>{const q=probe.villageBoard61();q.freeze=0;q.vx=-11;q.speed=11;q.charge=1})
  s=await run(91)
  check(s,s.x<461&&!s.air&&s.visible)
  await key('b')
  await page.evaluate(()=>{probe.relocate(-1320,-115);probe.orbit(0,15,.55)})
  await key('b')
  for(const [k,points] of [['k',100],['i',300],['o',520],['j',670],['l',990]]){
   await run(24,' ')
   await run(2)
   await key(k)
   s=await run(14)
   check(s,s.move&&s.air>1)
   if(k==='i')await shot('flip62')
   await key('b')
   s=await run(57)
   check(s,s.visible&&!s.air&&s.style===points)
  }
  await key('h')
  assert.equal((await run(1)).target,'我的木屋')
  await key('b')
  assert.deepEqual(errors,[])
  console.log('Summit, braking and reverse, both mountain boundaries, ravine recovery and crossing, five tricks and home guidance passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
