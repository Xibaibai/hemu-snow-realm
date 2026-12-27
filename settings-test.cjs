const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const {existsSync}=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')

;(async()=>{
 const candidates=[process.env.BROWSER_PATH,path.join(__dirname,'.test-run/web-renderer/chrome-win/headless_shell.exe'),path.join(__dirname,'../.test-run/web-renderer/chrome-win/headless_shell.exe')]
 const executablePath=candidates.find(p=>p&&existsSync(p))
 if(!executablePath)throw Error('请用 BROWSER_PATH 指定 Chrome 或 Chromium 路径')
 const browser=await chromium.launch({executablePath,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1200,height:720}})
  await page.addInitScript(()=>{
   window.capture=true
   if(!localStorage.getItem('settings-test-seeded')){
    localStorage.setItem('settings-test-seeded','1')
    localStorage.setItem('hemu.between.2',JSON.stringify({day:3,money:19,fruit:[1],riverQuest:2,extraField:'retained'}))
   }
  })
  const url=pathToFileURL(path.join(__dirname,'dist/index.html')).href
  const ready=()=>page.waitForFunction(()=>window.probe,null,{timeout:60000})
  await page.goto(url);await ready()
  let progress=await page.evaluate(()=>probe.game().progress)
  assert.equal(progress.day,3);assert.equal(progress.riverQuest,2);assert.equal(progress.extraField,'retained')
  await page.locator('#streetBtn').click()
  await page.waitForFunction(()=>document.querySelector('#streetBtn').getAttribute('aria-pressed')==='true')
  await page.keyboard.press('v')
  await page.waitForFunction(()=>document.querySelector('#streetBtn').getAttribute('aria-pressed')==='false')
  await page.locator('#settingsBtn').click()
  assert.equal(await page.locator('#settingsPanel').evaluate(p=>p.open),true)
  await page.locator('[data-quality="1"]').click()
  assert.equal(await page.locator('[data-quality="1"]').getAttribute('aria-pressed'),'true')
  await page.locator('#settingsClose').click()
  await page.keyboard.press('F2')
  assert.equal(await page.evaluate(()=>localStorage.getItem('hemu.quality.1')),'2')
  await page.reload();await ready()
  assert.equal(await page.locator('[data-quality="2"]').getAttribute('aria-pressed'),'true')
  await page.evaluate(()=>localStorage.setItem('hemu.between.2','{broken'))
  await page.reload();await ready()
  assert.equal(await page.evaluate(()=>probe.game().progress.day),1)
  assert.match(await page.locator('#notice').textContent(),/存档读取失败/)
  console.log('Settings persistence and legacy/corrupt save checks passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
