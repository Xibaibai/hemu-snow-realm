const {chromium}=require('playwright-core')
const {pathToFileURL}=require('url')
const path=require('path'),assert=require('node:assert/strict')

;(async()=>{
 const browser=await chromium.launch({
  executablePath:process.env.BROWSER_PATH||path.resolve('../.test-run/web-renderer/chrome-win/headless_shell.exe'),
  args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']
 })
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2,offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>window.capture=true)
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href)
  await page.waitForFunction(()=>window.probe,null,{timeout:90000})
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const attack='#touchPad [data-key="j"]'
  async function controls(){
   for(const selector of ['#stick',attack,'#mapbtn']){
    const rect=await page.locator(selector).boundingBox({timeout:3000})
    const {width,height}=page.viewportSize()
    assert(rect&&rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width+1&&rect.y+rect.height<=height+1,selector+' must fit on screen')
   }
  }
  await controls()
  const stick=await page.locator('#stick').boundingBox()
  const center={id:1,x:stick.x+stick.width/2,y:stick.y+stick.height/2}
  const forward={...center,y:center.y-stick.height*.45}
  const camera={id:2,x:485,y:155}
  const before=await page.evaluate(()=>[probe.p.x,probe.p.z,probe.game().angle])
  await touch('touchStart',center)
  await touch('touchMove',forward)
  await touch('touchStart',forward,camera)
  await touch('touchMove',forward,{...camera,x:575})
  const after=await page.evaluate(()=>{
   for(let i=0;i<6;i++)probe.step(.04)
   return [probe.p.x,probe.p.z,probe.game().angle]
  })
  assert(Math.hypot(after[0]-before[0],after[1]-before[1])>.1,'movement while rotating')
  assert(Math.abs(after[2]-before[2])>.05,'camera drag while walking')
  await touch('touchCancel')
  assert.deepEqual(await page.evaluate(()=>[...probe.keys]),[],'cancel releases joystick')
  const distance=()=>page.evaluate(()=>{probe.step(.016);return Math.hypot(probe.cam.position.x-probe.p.x,probe.cam.position.z-probe.p.z)})
  const far=await distance()
  await touch('touchStart',{id:1,x:350,y:160},{id:2,x:450,y:160})
  await touch('touchMove',{id:1,x:287,y:160},{id:2,x:513,y:160})
  await touch('touchEnd')
  assert(await distance()<far-.5,'spreading two fingers zooms in')
  await page.locator(attack).tap({timeout:3000})
  assert.equal(await page.evaluate(()=>probe.p.action?.k),'j')
  await page.evaluate(()=>{for(let i=0;i<30;i++)probe.step(.02)})
  const heavy=await page.locator('#touchPad [data-key="l"]').boundingBox()
  await touch('touchStart',{id:4,x:heavy.x+heavy.width/2,y:heavy.y+heavy.height/2})
  assert.equal(await page.evaluate(()=>{for(let i=0;i<50;i++)probe.step(.02);return probe.p.action?.charge}),1)
  await touch('touchEnd')
  assert.equal(await page.evaluate(()=>{probe.step(.02);return probe.p.action?.charging}),false)
  await page.setViewportSize({width:390,height:844})
  await page.waitForFunction(()=>innerWidth===390,null,{timeout:3000})
  await controls()
  await page.locator('#mapbtn').tap({timeout:3000})
  assert(await page.locator('#chart').isVisible())
  await page.locator('#close').tap({timeout:3000})
  assert(await page.locator('#chart').isHidden())
  await page.locator('#boardBtn').tap()
  const render=()=>page.evaluate(()=>probe.draw(.04))
  await render()
  assert(await page.evaluate(()=>probe.board.visible&&!!probe.p.carve))
  await page.locator('#actions [data-key="u"]').tap()
  await render()
  assert(await page.evaluate(()=>probe.p.carve.speed>0))
  await page.locator('#boardBtn').tap()
  await render()
  await page.locator('#gearBtn').tap()
  assert(await page.locator('#gearPanel').isVisible())
  await page.locator('[data-tab=focus]').tap()
  await page.locator('[data-gear=r]').tap()
  await page.locator('#kitClose').tap()
  assert(await page.evaluate(()=>probe.gearStats().spell.r>1))
  await page.setViewportSize({width:844,height:390})
  await page.evaluate(()=>{probe.relocate(174,-40);probe.game().progress.rent=true;probe.draw(.02)})
  await page.locator('#actions [data-key=e]').tap()
  await render()
  assert(await page.locator('#actions [data-key=k]').isVisible(),'gate run supports grabs')
  await page.locator('#actions [data-key=b]').tap()
  await render()
  assert(await page.evaluate(()=>!probe.game().contest))
  assert.deepEqual(errors,[])
  console.log('Mobile movement, simultaneous camera drag, cancel, pinch, attack, rotation, map, village riding, gear and grabs passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
