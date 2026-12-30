const {chromium}=require('playwright-core')
const path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')

;(async()=>{
 const browser=await chromium.launch({
  executablePath:process.env.BROWSER_PATH||path.resolve('../.test-run/web-renderer/chrome-win/headless_shell.exe'),
  args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']
 })
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1200,height:700}})
  const errors=[]
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  await page.addInitScript(()=>window.capture=true)
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href)
  await page.waitForFunction(()=>window.probe,null,{timeout:90000})
  const key=k=>page.keyboard.press(k)
  const frames=(n,keys=[])=>page.evaluate(([n,buttons])=>{
   const {p,step,keys,world61,cat}=probe
   keys.clear();for(const k of buttons)keys.add(k)
   const states=new Set()
   for(let i=0;i<n;i++){step(1/60);states.add(p.motion?.state)}
   keys.clear()
   return {x:p.x+1320,z:p.z+115,y:p.motion?.y,state:p.motion?.state,air:p.motion?.vy,
    on:p.motion?.grounded,edge:probe.controller61.edge()?.kind,
    hint:document.querySelector('#hint').textContent,states:[...states],board:probe.board.visible,
    pose:cat.root.position.toArray(),ground:world61.sample(p.x,p.z).kind}
  },[n,keys])
  const shot=async name=>{
   if(!process.env.MOTION_SHOTS)return
   await page.evaluate(()=>probe.draw(0))
   await page.screenshot({path:path.resolve(process.env.MOTION_SHOTS,name+'.jpg'),quality:91})
  }
  const expect=(state,ok)=>{if(!ok)throw Error(JSON.stringify(state))}
  const reset=async()=>{
   await key('m')
   await page.locator('#practice61').click()
   await frames(20)
  }
  await reset()
  let s=await frames(2)
  expect(s,s.edge==='fence'&&Math.abs(s.x+10)<.01&&Math.abs(s.z-18.94)<.01)
  await shot('yard61')
  await key('e');s=await frames(36)
  expect(s,s.states.includes('vault')&&s.on&&s.z<17)
  await key('e');s=await frames(51)
  expect(s,s.ground==='crate'&&s.y>1&&s.y<1.3)
  await frames(11,['w'])
  await key('e');s=await frames(52)
  expect(s,s.y>2&&s.ground==='crate')
  await key('Space')
  s=await frames(36,[' ','w'])
  if(s.state!=='hang')await key('e')
  s=await frames(13)
  expect(s,s.state==='hang')
  await shot('hang61')
  const x=s.x
  s=await frames(9,['d']);expect(s,s.state==='shimmy'&&s.x>x+.1)
  await frames(9,['a'])
  await key('e');s=await frames(53)
  expect(s,s.ground==='roof'&&s.y>4&&s.on)
  await shot('roof61')
  const roofY=s.y
  await key('b');s=await frames(1)
  expect(s,s.board&&Math.abs(s.pose[1]-roofY)<.5)
  await key('b');s=await frames(2)
  expect(s,!s.board&&s.on&&Math.abs(s.y-roofY)<.2)
  const roofPosition=await page.evaluate(()=>[probe.p.x,probe.p.z,probe.p.face])
  await key('b')
  await frames(28,['w'])
  await shot('roofRide62')
  const drop=await page.evaluate(()=>{
   const {keys,step,villageBoard61}=probe
   keys.add('w');let high=0
   for(let i=0;i<200;i++){step(1/60);high=Math.max(high,villageBoard61().air)}
   keys.clear()
   return [high,villageBoard61().y]
  })
  assert(drop[0]>2&&drop[1]<1,'ride off roof to street '+drop)
  await key('b')
  await page.evaluate(([x,z,face,y])=>{
   probe.relocate(x,z);probe.p.face=face;probe.controller61.place(y);probe.orbit(0,12,.49)
  },[...roofPosition,roofY])
  s=await frames(48,['w','shift'])
  expect(s,s.ground==='roof')
  await key('Space')
  s=await frames(41,['w','shift',' '])
  await shot('leap61')
  s=await frames(45)
  expect(s,s.ground==='roof'&&s.z<3&&s.on)
  // Run off the side, recover and switch to a board without a teleport.
  s=await frames(165,['a','shift'])
  expect(s,s.states.includes('fall')&&(s.states.includes('slam')||s.states.includes('roll')))
  s=await frames(70)
  expect(s,s.on&&!s.board&&s.y<1)
  await key('b');s=await frames(2);expect(s,s.board)
  await key('b')
  await reset()
  s=await frames(28,['w','shift'])
  expect(s,s.states.includes('vault'))
  await page.evaluate(()=>probe.relocate(-1323.2,-120.2))
  await frames(2);await key('b');s=await frames(1)
  expect(s,!s.board&&s.on)
  await page.evaluate(()=>{probe.relocate(-1320,-115);probe.orbit(0,17,.54)})
  s=await frames(24,['d','shift'])
  await key('b');s=await frames(1)
  assert(s.board&&await page.evaluate(()=>probe.villageBoard61().speed>3),'running mount')
  assert.deepEqual(errors,[])
  console.log('Yard, vault, stacked crates, jump catch, shimmy, rooftop leap, heavy landing and running board transition passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
