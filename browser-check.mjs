// Exercise the actual offline package using a disposable, clean Edge profile.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch(process.env.HEMU_BROWSER
  ?{executablePath:process.env.HEMU_BROWSER,headless:true,args:['--enable-gpu','--use-angle=d3d11']}
  :{channel:process.env.BROWSER_CHANNEL||'msedge',headless:true})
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
  await page.keyboard.press('h')
  assert.equal(await page.locator('#content .row strong').filter({hasText:'星辉石阵'}).count(),1)
  assert.equal(await page.locator('#content .row strong').filter({hasText:'雪路送茶'}).count(),1)
  await page.keyboard.press('Escape')
  if(process.env.CAPTURE)await page.screenshot({path:'screenshots/禾木村.jpg',quality:96})
  // A quality switch redraws a paused game once. No new frames are needed until resume.
  const afterFrames=()=>page.evaluate(()=>new Promise(resolve=>{
    requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(window.clears)))
  }))
  await page.keyboard.press('Escape')
  for(const preset of ['low','balanced','high']){
    const before=await afterFrames()
    await page.selectOption('#quality',preset)
    const changed=await afterFrames()
    assert.ok(changed>before,'Quality changes must redraw the paused scene')
    assert.equal(await afterFrames(),changed,'Paused '+preset+' preset redraws every frame')
  }
  await page.keyboard.press('Escape')
  await page.keyboard.press('m')
  await page.locator('#atlas').waitFor({state:'visible'})
  assert.equal(await page.locator('#mapDirectory button').count(),12)
  await page.click('#guideTab')
  const frame=page.frameLocator('#fieldGuide iframe')
  await frame.locator('.entry').first().waitFor()
  assert.equal(await frame.locator('.entry').count(),115)
  assert.equal(await frame.locator('.transit-pin').count(),8)
  assert.equal(await frame.locator('.pin').count(),85)
  assert.ok((await frame.locator('.pin').first().boundingBox()).width>=7)
  await frame.locator('#transitTab').click()
  assert.equal(await frame.locator('#route option').count(),6)
  await frame.locator('#route').selectOption('2')
  assert.equal(await frame.locator('#links path').count(),4,'outbound and return share a segment')
  await frame.locator('#route').selectOption('1')
  assert.equal(await frame.locator('#links path').count(),0,'unknown stops must break the line')
  await frame.locator('#routeStops .stop-row').first().click({position:{x:10,y:10}})
  await frame.locator('#businessTab').click()
  await frame.locator('#search').fill('树说')
  assert.equal(await frame.locator('.entry').count(),1)
  await frame.locator('#search').press('Escape')
  await page.locator('#atlas').waitFor({state:'visible'})
  await page.click('[data-site="8"]')
  assert.match(await page.textContent('.travel'),/老村冬市/)
  await page.click('#pinClear')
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
  // Use a disposable profile with both tea stalls discovered and the guardian
  // defeated. Acquiring rewards, delivering tea and casting are real inputs.
  await page.evaluate(()=>localStorage.setItem('hemu:journey-v1',JSON.stringify({
    defeated:['wild8'],visited:[0,8,9,11],taken:[],checkpoint:8
  })))
  await page.reload()
  await page.waitForSelector('#loading.ready',{timeout:30000})
  await page.locator('#interact').waitFor()
  assert.match(await page.textContent('#interact'),/接下送茶/)
  await page.keyboard.press('f')
  const waitSave=(name,value)=>page.waitForFunction(([key,n])=>
    JSON.parse(localStorage.getItem('hemu:journey-v1'))[key]===n,[name,value],{timeout:5000})
  await waitSave('tea',1)
  const travel=async id=>{
    await page.keyboard.press('m')
    await page.click('[data-site="'+id+'"]')
    assert.match(await page.textContent('.travel'),/传送至/)
    await page.click('.travel')
    await waitSave('checkpoint',id)
  }
  await travel(9)
  await page.keyboard.down('s')
  await page.keyboard.down('a')
  await page.locator('#interact').filter({hasText:'交给掌柜'}).waitFor({timeout:4000})
  await page.keyboard.up('s')
  await page.keyboard.up('a')
  await page.click('#interact')
  await waitSave('tea',2)
  await travel(11)
  for(const [i,key] of ['q','e','r'].entries()){
    await page.keyboard.press(key)
    await waitSave('seal',i+1)
  }
  await page.reload()
  await page.waitForSelector('#loading.ready',{timeout:30000})
  await waitSave('tea',2)
  await waitSave('seal',3)
  assert.equal(await page.textContent('#mpText'),'360 / 360')
  await page.setViewportSize({width:390,height:844})
  await page.keyboard.press('m')
  await page.locator('#atlas').waitFor()
  for(const id of ['#atlas','#guideTab','#mapDirectory','.travel']){
    const box=await page.locator(id).boundingBox()
    assert.ok(box.x>=-1&&box.x+box.width<=391,id+' overflows phone viewport')
  }
  await page.click('#guideTab')
  await frame.locator('#search').fill('树说')
  assert.equal(await frame.locator('.entry').count(),1)
  assert.deepEqual(errors,[])
  console.log('Offline WebGL, settings, map, transit, movement, spells, quest progress, reload, restart, mid-cast travel, tea delivery, dial rewards and phone map passed.')
}finally{
  if(errors.length)console.error(errors)
  await browser.close()
}
