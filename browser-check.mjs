// Exercise the actual offline package using a disposable, clean Edge profile.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},offline:true})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
    if(m.type()==='error'||(m.type()==='warning'&&/unavailable/i.test(m.text())))errors.push(m.text())
  })
  await page.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype,clear=gl.clear
    window.clears=0
    gl.clear=function(mask){window.clears++;return clear.call(this,mask)}
  })
  const file=pathToFileURL('dist/index.html').href
  await page.goto(file)
  await page.waitForSelector('#loading.ready',{timeout:15000})
  await page.waitForTimeout(650)
  assert.match(await page.textContent('#questTitle'),/狼影/)
  if(process.env.CAPTURE)await page.screenshot({path:'screenshots/禾木村.jpg',quality:96})
  // A quality switch redraws a paused game once. No new frames are needed until resume.
  const afterFrames=()=>page.evaluate(()=>new Promise(resolve=>{
    requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(window.clears)))
  }))
  await page.keyboard.press('Escape')
  for(const preset of ['low','high']){
    const before=await afterFrames()
    await page.selectOption('#quality',preset)
    const changed=await afterFrames()
    assert.ok(changed>before,'Quality changes must redraw the paused scene')
    assert.equal(await afterFrames(),changed,'Paused '+preset+' preset redraws every frame')
  }
  await page.keyboard.press('Escape')
  await page.keyboard.press('m')
  await page.locator('#atlas').waitFor({state:'visible'})
  await page.keyboard.press('Escape')
  await page.keyboard.down('w')
  await page.locator('.waypoint').waitFor({state:'hidden',timeout:6000})
  await page.waitForTimeout(555)
  await page.keyboard.up('w')
  for(const [key,name] of [['q','ice'],['e','fire'],['r','storm']]){
    await page.keyboard.press(key)
    await page.waitForFunction(id=>!!document.querySelector('[data-name='+id+'] .cool').textContent,name,{timeout:4500})
    await page.waitForTimeout(350)
    if(process.env.CAPTURE)await page.screenshot({path:'screenshots/'+name+'.jpg',quality:94})
    await page.waitForTimeout(430)
  }
  await page.waitForFunction(()=>document.getElementById('questTitle').textContent.includes('北岸'),null,{timeout:6500})
  await page.reload()
  await page.waitForSelector('#loading.ready',{timeout:15000})
  assert.match(await page.textContent('#questTitle'),/北岸/)
  await page.keyboard.press('Escape')
  await page.locator('#content .secondary').click()
  await page.locator('#content .secondary').click()
  await page.waitForFunction(()=>document.getElementById('questTitle').textContent.includes('狼影'))
  // Travel before the first thunderstorm has expired. The new player must be ready immediately.
  await page.keyboard.press('r')
  await page.waitForFunction(()=>!!document.querySelector('[data-name=storm] .cool').textContent)
  await page.keyboard.press('m')
  const map=page.locator('#atlas')
  await map.waitFor()
  const size=await map.boundingBox()
  await map.click({position:{x:size.width*.5,y:size.height*(.5+54/356)}})
  assert.match(await page.textContent('#content .travel'),/传送至 禾木村/)
  await page.click('#content .travel')
  await page.waitForFunction(()=>!document.querySelector('[data-name=storm] .cool').textContent,null,{timeout:2500})
  assert.equal(await page.textContent('#mpText'),'300 / 300')
  assert.deepEqual(errors,[])
  console.log('Offline WebGL, quality and pause, map, movement, three spells, quest progress, reload, restart and mid-cast travel passed.')
}finally{
  if(errors.length)console.error(errors)
  await browser.close()
}
