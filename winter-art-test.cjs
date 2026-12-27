const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),path=require('path'),assert=require('assert')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||path.resolve('../.test-run/web-renderer/chrome-win/headless_shell.exe'),args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:760},offline:true}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>window.capture=true)
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href)
  await page.waitForFunction(()=>window.probe,null,{timeout:90000})
  const result=await page.evaluate(()=>{
   const {winterArt,grove,draw,scene}=probe
   draw(.016)
   let instances=0
   const used=new Set()
   scene.traverse(o=>{
    if(!o.isMesh)return
    for(const [name,levels] of winterArt)if(levels.includes(o.geometry)&&(!o.isInstancedMesh||o.count>0))used.add(name)
   })
   scene.traverse(o=>{if(o.isInstancedMesh&&o.geometry.attributes.winterGlow)instances+=o.count})
   return {missing:[...winterArt.keys()].filter(n=>!used.has(n)),names:winterArt.size,levels:[...winterArt.values()].every(a=>a.length===3&&a.every(g=>g.attributes.position.count>0)),trees:grove.length,instances}
  })
  assert.deepEqual(result.missing,[]);assert.equal(result.names,35);assert(result.levels&&result.trees>500&&result.instances>1000)
  if(process.env.ART_SCREENSHOT)await page.screenshot({path:process.env.ART_SCREENSHOT})
  assert.deepEqual(errors,[])
  console.log('Winter art integration passed',result)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
