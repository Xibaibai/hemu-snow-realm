const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||path.resolve('.test-run/web-renderer/chrome-win/headless_shell.exe'),args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({offline:true})
  await page.addInitScript(()=>{window.capture=true})
  await page.goto(pathToFileURL(path.join(__dirname,'dist/index.html')).href)
  await page.waitForFunction(()=>window.probe,null,{timeout:60000})
  const result=await page.evaluate(()=>{
   const {relocate,step,sites,riverQuestSites,riverQuestState,cast,flow42,p,riverX}=probe
   const interact=()=>{step(.02);for(let type of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(type,{key:'e'}))}
   const s=riverQuestSites();relocate(...sites[5]);interact()
   let stages=[riverQuestState().stage]
   relocate(...s[1]);interact();stages.push(riverQuestState().stage)
   relocate(...s[2]);interact();stages.push(riverQuestState().stage)
   cast('r');for(let i=0;i<40;i++)step(.05)
   let ice=flow42.floes.length
   interact();stages.push(riverQuestState().stage)
   relocate(...sites[5]);interact();stages.push(riverQuestState().stage)
   return {stages,ice,money:probe.game().progress.money}
  })
  assert.deepEqual(result.stages,[1,2,2,3,4]);assert(result.ice>0);assert.equal(result.money,28)
  console.log('River survey browser interaction passed',result)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
