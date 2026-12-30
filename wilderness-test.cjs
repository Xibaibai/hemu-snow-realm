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
  await page.goto(pathToFileURL(path.resolve(__dirname,'dist/index.html')).href)
  await page.waitForFunction(()=>window.probe,null,{timeout:45000}).catch(e=>{throw Error(errors.join('; ')||e.message)})
  const shot=async name=>{
   await page.evaluate(()=>probe.draw(.016))
   if(process.env.MOTION_SHOTS)await page.screenshot({path:path.resolve(process.env.MOTION_SHOTS,name+'.jpg'),quality:94})
  }
  await page.evaluate(()=>{
   const {step,p,duel,keys}=probe
   window.tap=key=>{for(const name of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(name,{key}))}
   window.wait=t=>{for(let n=0;n<Math.round(t*40);n++)step(.025)}
   window.check=(ok,msg)=>{if(!ok)throw Error(msg)}
   window.start=(i,board=false)=>{
    tap('m');document.querySelector('[data-hunt="'+i+'"]').click()
    step(.025)
    if(board)tap('b')
    const {x,z}=p
    tap('e')
    const g=duel()
    check(g?.zone===i&&g.open&&x===p.x&&z===p.z,'challenge in place '+i)
    check(Math.hypot(x-g.b.x,z-g.b.z)<12,'boss too far '+i)
    return g
   }
   const g=start(0,true)
   check(p.carve,'board lost on entry')
   const z=g.b.z
   wait(.91)
   check(g.b.z>z+2.6,'wolf pursuit')
   keys.add('w');tap('j');wait(.28)
   check(p.carve?.speed>0&&p.carve.slash>0&&g.b.hp<g.maxHP,'moving slash')
   const hp=g.b.hp
   tap('t');wait(.33);keys.clear()
   check(g.b.hp<hp&&p.carve,'lightning on board')
  })
  await shot('wolves63')
  await page.evaluate(()=>{
   const {duel,p,step,riverX,naturalIce,destruction63:d}=probe
   tap('y');check(p.carve&&duel().zone===0,'mounted retry')
   tap('b');step(.02);check(!p.carve,'battle dismount')
   tap('b');step(.02);check(p.carve,'battle remount')
   tap('h');check(p.carve&&!duel(),'mounted exit')
   const g=start(1)
   probe.orbit(-.78,22,.63)
   wait(.1)
   const z=d.iceZ
   check(Math.abs(z+557)<10&&naturalIce.solid(riverX(z),z),'river not frozen')
   wait(1.55)
   check(g.phase==='special','ice warning')
  })
  await shot('river63')
  await page.evaluate(()=>{
   const {p,duel,step,riverX,naturalIce,destruction63:d,relocate,flow42,keys}=probe
   const z=duel().origin.z
   wait(1.6)
   check(d.broken.ice&&d.slides.length&&!naturalIce.solid(riverX(z),z),'river fracture and avalanche')
   wait(1);relocate(riverX(z)-9,z);tap('r');wait(1.1)
   check(flow42.floes.some(a=>a.life>0)&&probe.frozen42(riverX(z),z),'battle ice bridge')
   tap('h');step(.02);check(d.iceZ===null,'left river fight')
   const g=start(2)
   keys.add('s');wait(2.5);keys.clear()
   check(duel()===g&&p.z>-51,'ring still clamps position')
   const x=p.x,endZ=p.z
   tap('h');check(!duel()&&p.x===x&&p.z===endZ,'retreat moved player')
   const dragon=start(3)
   wait(3.65)
   check(dragon.phase==='orbit'&&dragon.b.air>5&&dragon.b.model.root.getObjectByName('frostMouth63').getWorldPosition(probe.cam.position.clone()).y>probe.height(dragon.b.x,dragon.b.z)+5,'airborne dragon')
  })
  await shot('dragon63')
  await page.evaluate(()=>{
   const g=probe.duel()
   wait(2.65);check(g.phase==='frostAim'&&g.warn,'frost warning')
   wait(1.2);check(g.phase==='breath','frost breath')
  })
  await shot('breath63')
  const report=await page.evaluate(()=>{
   const {p,duel,destruction63:d,world61,relocate,animals,hunting60,keys}=probe
   const g=duel()
   wait(1.2);check(g.phase==='diveAim'&&g.warn,'dive warning')
   wait(1);check(g.phase==='dive'&&g.b.air>0,'dive')
   wait(.75);check(g.phase==='dazed'&&!g.b.air&&g.b.stun&&d.slides.length,'dive landing')
   tap('h');check(!g.b.model.root.visible,'boss cleanup')
   const [x,z]=hunting60[0]
   for(const kind of ['rock','tree']){
    const t=d.targets.find(t=>t.kind===kind&&Math.hypot(x-t.x,z-t.z)<10&&!t.wall.broken)
    check(t&&!world61.canStand(t.x,t.z,.15),'missing '+kind)
    relocate(t.x,t.z+1.8);p.face=Math.PI
    for(let i=0;i<2&&!t.wall.broken;i++){
     p.face=Math.PI
     tap('j');p.face=Math.PI;wait(.62)
    }
    if(!t.wall.broken){
     keys.add('l');dispatchEvent(new KeyboardEvent('keydown',{key:'l'}));p.face=Math.PI;wait(.94)
     keys.delete('l');wait(.9)
    }
    check(t.wall.broken&&world61.canStand(t.x,t.z,.15)&&probe.ok(t.x,t.z),'collision after breaking '+kind)
   }
   const chase=start(2)
   relocate(chase.b.x,chase.b.z+66);wait(.1)
   check(!duel()&&!document.body.classList.contains('open63'),'escape distance')
   return d.broken
  })
  assert.deepEqual(errors,[])
  console.log('Open hunts, mounted attacks, terrain, bridge, flight and escape passed',report)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
