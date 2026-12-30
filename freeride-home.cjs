const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url'),path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||path.resolve('../.test-run/web-renderer/chrome-win/headless_shell.exe'),args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1100,height:670},offline:true})
  await page.addInitScript(()=>window.capture=true)
  page.on('console',msg=>{if(msg.text().startsWith('RUN'))console.log(msg.text())})
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href)
  await page.waitForFunction(()=>window.probe,null,{timeout:90000})
  await page.keyboard.press('m')
  await page.locator('#summit62').click()
  console.log(await page.evaluate(()=>{
  const {p,step,game,keys,route,board}=probe
  const {atan2,sin,cos,max,min,abs,hypot,PI}=Math
  const q=p.carve,goal=game().nav
  const held=(k,b)=>b?keys.add(k):keys.delete(k)
  const tap=k=>{for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{key:k}))}
  // Choose a line using the visible mountain geometry. Only the normal controls
  // are changed, including at the district boundaries and on the village streets.
  const trail=x=>{
   if(x<200)return -40
   const a=PI*(x-200)/850,s=sin(a)**2
   const width=min(1,4*s)*(x>1900?52:32)
   const spine=6+s*(x>1900?9:x>1050?18:30)*sin(3*a)
   return x>1050?spine+width:spine-width-46*max(0,1-(x-200)/87)
  }
  let maxSpeed=0,idle=0,last=2800
  for(let i=0;i<14000;i++){
   const x=p.x,z=p.z,s=q.speed
   if(p.carve!==q||!board.visible||game().contest)throw Error('unexpected dismount at '+x+','+z)
   if(hypot(x-goal[0],z-goal[1])<2.75){
    tap('f');keys.clear();step(.05)
    if(q.speed>.1||q.air||q.distance<4000)throw Error('incomplete run')
    return {x,z,travel:q.distance,maxSpeed,seconds:i*.05}
   }
   let [u,v]=x>75?[x-9,trail(x-9)]:route(goal)||goal
   let target=atan2(u-x,v-z)
   const wrap=t=>atan2(sin(t),cos(t))
   let turn=wrap(target-q.heading)-.15*q.edge
   held('a',turn>.045);held('d',turn<-.045)
   const lim=x<-1270?4.8:x<75?10:16
   held('s',s>lim+1||s>3&&abs(turn)>.91)
   held('w',s<lim&&abs(turn)<.93)
   if(s<1&&i>40)idle++;else idle=0
   if(idle===10)tap('r')
   if(idle>48){held('a',false);held('d',true);held('w',true)}
   if(x<last-200||i%1000===0||idle===12){
    console.log('RUN '+[i,x,z,s,q.heading,u,v].map(a=>a.toFixed(1)).join(' '));last=x
   }
   if(idle>160)throw Error('stuck '+x+','+z)
   step(.05);maxSpeed=max(maxSpeed,s)
  }
  throw Error('no arrival '+p.x+','+p.z)
  }))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
