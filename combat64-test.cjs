const {chromium}=require('playwright-core')
const assert=require('node:assert/strict'),path=require('node:path')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({
  executablePath:process.env.BROWSER_PATH||path.resolve(__dirname,'../.test-run/web-renderer/chrome-win/headless_shell.exe'),
  args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']
 })
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>window.capture=true)
  await page.goto(pathToFileURL(path.resolve(__dirname,'practice.html')).href)
  await page.waitForFunction(()=>window.probe?.duel(),null,{timeout:30000}).catch(e=>{throw Error(errors.join('; ')||e.message)})
  const shot=async name=>{
   await page.evaluate(()=>probe.draw(.01))
   if(process.env.MOTION_SHOTS)await page.screenshot({path:path.resolve(process.env.MOTION_SHOTS,name+'.jpg'),quality:93})
  }
  const chain=await page.evaluate(()=>{
   const {p,duel,step,animals}=probe
   window.press=(key,type='keydown')=>dispatchEvent(new KeyboardEvent(type,{key}))
   window.release=k=>press(k,'keyup')
   window.tap=k=>{press(k);release(k)}
   window.wait=t=>{for(let i=0;i<Math.round(t*60);i++)step(1/60)}
   window.reset=()=>{
    tap('y')
    const g=duel();g.timer=30;animals.forEach(a=>a.hp=0)
    return g
   }
   window.check=(ok,msg)=>{if(!ok)throw Error(msg)}
   const g=reset(),moves=[]
   press('j')
   for(let i=0;i<240;i++){
    step(1/60)
    const m=p.action
    if(m?.cast&&moves.at(-1)!==m.move)moves.push(m.move)
    if(moves.length===6)break
   }
   release('j')
   return {moves,damage:g.maxHP-g.b.hp,guard:g.guard}
  })
  assert.deepEqual(chain.moves,['slash','backhand','spin','thrust','leap','whirl'])
  assert.ok(chain.damage>=80&&chain.guard===6)
  await shot('whirl64')
  await page.evaluate(()=>{
   const {p,duel}=probe
   const g=reset()
   press('q');wait(.32)
   check(p.block64,'held guard')
   g.phase='sweep';g.timer=.01;wait(.1)
   check(g.hp>=94&&g.hp<100&&!p.down,'chip damage')
   release('q');wait(.2)
   check(!p.block64,'release guard')
   const retry=reset();retry.phase='sweep';retry.timer=.09;press('q');wait(.15)
   check(retry.hp===100&&retry.phase==='dazed'&&p.parry64>0,'timed parry')
   release('q')
  })
  await shot('parry64')
  await page.evaluate(()=>{
   const g=probe.duel()
   g.guard=6
   tap('e');check(probe.p.action?.move==='execute','execution')
   wait(.56);check(g.b.hp<g.maxHP-60&&g.executed64,'execution damage')
   wait(.4);tap('e');check(probe.p.action?.move!=='execute','second execution')
   const d=reset();d.phase='sweep';d.timer=.04;tap(' ');wait(.13)
   check(d.hp===100&&d.slow64>0,'perfect roll')
   wait(.77);check(!d.slow64,'slow time ended')
   tap('j');check(probe.p.action?.move==='counter','rolling strike')
   const g2=reset()
   tap('k');wait(.35);press('l');wait(.24);release('l')
   check(probe.p.action?.move==='plunge'&&g2.b.hp<g2.maxHP,'plunge')
   const g3=reset()
   g3.phase='sweep';g3.timer=.01;wait(.08)
   check(g3.hp<100&&probe.p.hurt64>0&&Number.isFinite(probe.p.hurtDir64),'directional hit')
   tap('y');check(!probe.p.hurt64&&!probe.p.block64&&!probe.p.parry64,'reset')
  })
  await page.evaluate(()=>{reset();tap('t');wait(.22)})
  await shot('thunder64')
  assert.deepEqual(errors,[])
  console.log('Six hits, defense, counter, execution, perfect dodge, plunge, impact and cleanup passed',chain)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
