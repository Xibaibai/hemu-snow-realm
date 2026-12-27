const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),assert=require('assert')
;(async()=>{
 const br=await chromium.launch({executablePath:process.env.BROWSER_PATH||process.cwd()+'/.test-run/web-renderer/chrome-win/headless_shell.exe',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
  const page=await br.newPage({viewport:{width:1360,height:780},offline:true}),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>window.capture=true)
  await page.goto(pathToFileURL(__dirname+'/dist/index.html').href)
  await page.waitForFunction(()=>window.probe,null,{timeout:60000})
  let result=await page.evaluate(()=>{
   let {riverX,riverAt,waterDepth,waterWalk,relocate,p,step,keys,orbit,draw,riverWater,canCross,climate}=probe
   let z=-212;while(z> -290&&waterDepth(riverX(z),z)<.15)z--
   if(z<=-290)throw Error('No wet river section')
   let x=riverX(z);relocate(x+10,z);orbit(0,24,.75);climate.hour=13;climate.mode=1
   keys.add('a');for(let i=0;i<55;i++)step(.05);keys.clear()
   let entered=waterDepth(p.x,p.z),energy=riverWater.sim.h.reduce((a,b)=>a+b*b,0)
   draw(.016);draw(.016)
   return {entered,energy,walking:waterWalk(x,z),iceOnly:canCross(x,z),ref:riverWater.uniforms.uRef.value,position:[p.x,p.z],z}
  })
  assert(result.entered>.06&&result.energy>0&&result.walking&&!result.iceOnly&&result.ref===1,JSON.stringify(result))
  if(process.env.SAVE_TEST_SCREENSHOT)await page.screenshot({path:process.env.SAVE_TEST_SCREENSHOT})
  assert.deepStrictEqual(errors,[],'WebGL or browser errors: '+errors.join('\n').slice(0,3500))
  console.log('Water interaction and WebGL shaders passed',result)
 }finally{await br.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
