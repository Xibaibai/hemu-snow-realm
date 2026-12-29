const {chromium}=require('playwright-core')
const {pathToFileURL}=require('url')
const path=require('path'),assert=require('node:assert/strict')

;(async()=>{
 const browser=await chromium.launch({
  executablePath:process.env.BROWSER_PATH||path.resolve('../.test-run/web-renderer/chrome-win/headless_shell.exe'),
  args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']
 })
 try{
  const page=await browser.newPage({viewport:{width:1152,height:648},offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>window.capture=true)
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href)
  await page.waitForFunction(()=>window.probe,null,{timeout:90000})
  const result=await page.evaluate(()=>{
   const {p,step,keys,board,game,relocate,draw}=probe
   const tap=key=>{for(const type of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(type,{key}))}
   const advance=n=>{for(let i=0;i<n;i++)step(.05)}
   const check=(pass,message)=>{if(!pass)throw new Error(message+' at '+p.x.toFixed(1))}
   const mount=(x,z)=>{
    relocate(x,z);tap('b')
    const q=game().contest
    check(q?.wild&&board.visible,'mount')
    return q
   }
   const dismount=()=>{
    tap('b');check(!game().contest&&!board.visible&&!p.carve,'dismount')
   }

   let q=mount(1685,39)
   keys.add('s');advance(36)
   check(q.caught&&q.collisions===1,'avalanche catches braking rider')
   dismount()
   q=mount(1770,30)
   keys.add('w')
   for(let i=0;i<900&&!q.escaped&&!q.caught;i++){
    if(q.chase)tap('u')
    if(i%5===0)step(.05);else probe.ski(.05)
   }
   check(q.escaped&&!q.caught,'tuck and wind escape avalanche')
   dismount()

   q=mount(984,15)
   check(q.path[2]===1,'left fork')
   keys.add(' ');advance(12);keys.delete(' ');advance(2)
   tap('k');advance(6)
   check(q.grab>.75,'grab pose')
   advance(26)
   check(q.style===200,'full flip and straight landing')
   tap('f');check(q.cave,'fire unlocks cave')
   for(let i=0;i<700&&p.x>748;i++)probe.ski(.05)
   draw(.016)
   check(p.x<=748&&p.x>690,'cave transit')
   const {x,z}=p
   dismount()
   q=mount(x,z)
   check(q.cave&&q.style===200,'resume route and trick points')
   const before=game().progress.crystals||0
   let refused=false
   for(let i=0;i<2500&&game().contest;i++){
    if(q.bird?.distance<6)tap('j')
    if(p.x<496&&p.x>468&&!q.bridge)tap('r')
    if(!refused&&p.x<466&&p.x>463){
     tap('b')
     check(game().contest===q,'prevent dismounting above the ravine')
     refused=true
    }
    if(i%5===0)step(.05);else probe.ski(.05)
   }
   const {lastRun,crystals}=game().progress
   check(!game().contest&&q.bridge&&refused&&q.kills>=1,'ice bridge, hawks and finish')
   check(lastRun.cave&&lastRun.style===200&&crystals-before===q.kills,'run saved and crystals granted')
   return {style:q.style,kills:q.kills,cave:lastRun.cave}
  })
  assert.deepEqual(errors,[])
  console.log('Mountain riding, avalanche, trick, remount and combat passed',result)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
