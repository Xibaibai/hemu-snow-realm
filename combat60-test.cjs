const {chromium}=require('playwright-core')
const assert=require('node:assert/strict'),path=require('node:path')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({
  executablePath:process.env.BROWSER_PATH||path.resolve(__dirname,'../.test-run/web-renderer/chrome-win/headless_shell.exe'),
  args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']
 })
 try{
  const page=await browser.newPage({viewport:{width:960,height:570},offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>window.capture=true)
  await page.goto(pathToFileURL(path.join(__dirname,'dist/index.html')).href)
  await page.waitForFunction(()=>window.probe?.hunting60,null,{timeout:90000}).catch(e=>{throw Error(errors.join('; ')||e.message)})
  const report=await page.evaluate(()=>{
   const {beginDuel,leaveDuel,draw,step,p,duel,animals,game,relocate}=probe
   const tap=key=>{for(const name of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(name,{key}))}
   const wait=t=>{for(let n=0;n<Math.round(t*40);n++)step(1/40)}
   const must=(condition,msg)=>{if(!condition)throw Error(msg)}
   const combos={}
   // Keep all four reactions on the same unarmoured test target and timing.
   for(const [a,b] of ['rt','fu','oi','rj']){
    beginDuel(2)
    const g=duel()
    g.timer=30;animals.forEach(a=>a.hp=0);relocate(0,-65.8)
    tap(a);wait(.83);tap(b);wait(1.58);draw(.016)
    must(g.reaction&&document.getElementById('tip34').textContent.includes(g.reaction),'no reaction '+a+b)
    wait(1.75)
    combos[a+b]=g.maxHP-g.b.hp
    leaveDuel()
    must(!probe.elements.length&&!probe.waves.length,'spell cleanup')
   }
   const bosses=[]
   for(let zone=0;zone<4;zone++){
    tap('m')
    const btn=document.querySelector('[data-hunt="'+zone+'"]')
    must(btn,'no map destination '+zone)
    btn.click();step(.016)
    const x=p.x,z=p.z
    tap('e')
    must(duel()?.open&&p.x===x&&p.z===z,'moved to arena '+zone)
    wait(1.55);draw(.016)
    const g=duel()
    must(g?.zone===zone,'wrong zone '+zone)
    bosses.push([g.zone,g.phase,g.maxHP])
    wait(zone===3?7:2.1);must(g.hp<100,'attack did not hit '+zone)
    tap('y');must(duel().zone===zone&&p.x===x&&p.z===z,'retry')
    // Leave only the last hit to exercise damage, victory and saving together.
    const retry=duel()
    retry.b.hp=1;animals.forEach(a=>a.hp=0);relocate(retry.b.x,retry.b.z+2.5);tap('j');wait(.6)
    must(retry.end&&game().progress.bossWins[zone]===1,'first win '+zone)
    const endX=p.x,endZ=p.z
    tap('e')
    must(!duel()&&p.x===endX&&p.z===endZ,'exit failed '+zone)
   }
   const {bossWins,crystals,xp}=JSON.parse(localStorage.getItem('hemu.between.2'))
   return {combos,bosses,bossWins,crystals,xp}
  })
  assert.deepEqual(errors,[])
  assert.deepEqual(report.bosses,[[0,'special',560],[1,'special',810],[2,'sweep',1080],[3,'ascend',1440]])
  assert.deepEqual(report.bossWins,[1,1,1,1])
  assert.equal(report.crystals,19)
  assert.equal(report.xp,320)
  // Each combination has to outperform the sum of the two base hits.
  for(const [name,base] of Object.entries({rt:29,fu:39,oi:59,rj:20})){
   assert.ok(report.combos[name]>base,name+' missing damage bonus')
  }
  console.log('Four regional bosses, reactions, retries, return points and first victories passed',report)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
