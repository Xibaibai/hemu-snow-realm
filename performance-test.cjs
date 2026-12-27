const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path')

// Run against the built offline page. Frame intervals include browser scheduling.
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||path.resolve('.test-run/web-renderer/chrome-win/headless_shell.exe'),args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1360,height:780},offline:true})
  await page.addInitScript(()=>{window.capture=true})
  await page.goto(pathToFileURL(path.join(__dirname,'dist/index.html')).href)
  await page.waitForFunction(()=>window.probe,null,{timeout:60000})
  const results=await page.evaluate(async()=>{
   const {riverX,relocate,orbit,draw,r}=probe
   const scenarios=[['村落',-1320,-115],['河岸',riverX(-212)+10,-212],['雪场',174,-40]],out=[]
   r.info.autoReset=false
   for(let [name,x,z] of scenarios){
    relocate(x,z);orbit(.8,24,.76)
    let frames=[],cpu=[],calls=[],last=0
    for(let i=0;i<90;i++){
     let t=await new Promise(resolve=>requestAnimationFrame(resolve))
     if(i>20)frames.push(t-last)
     last=t;r.info.reset();let start=performance.now();draw(1/60)
     if(i>20){cpu.push(performance.now()-start);calls.push(r.info.render.calls)}
    }
    const pct=(a,q)=>[...a].sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*q))]
    const mean=a=>a.reduce((a,b)=>a+b,0)/a.length
    out.push({scenario:name,fps:+(1000/mean(frames)).toFixed(1),p95FrameMs:+pct(frames,.95).toFixed(1),p99FrameMs:+pct(frames,.99).toFixed(1),meanSubmitMs:+mean(cpu).toFixed(1),meanDrawCalls:Math.round(mean(calls))})
   }
   r.info.autoReset=true;return out
  })
  console.log(JSON.stringify(results,null,2))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
