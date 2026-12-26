// Refresh coordinates for the listed Ctrip pages. Preserve records when a page cannot be read.
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const dir=dirname(fileURLToPath(import.meta.url)),run=promisify(execFile)
const filename=process.argv[2]??'additional-businesses.json'
const path=join(dir,filename),data=JSON.parse(await readFile(path,'utf8'))
const list=data.records.filter(r=>r.source==='携程'&&r.url.includes('hotels.ctrip.com'))
let next=0,found=0
async function worker(){
  while(next<list.length){
    const r=list[next++]
    try{
      const url=r.url.replace('Hemu%20Scenic%20Area2141910','hemuscenicarea2141910')
      const {stdout}=await run('curl.exe',['--noproxy','*','-sS','-L','--compressed','--max-time','20',url],{maxBuffer:20*1024*1024})
      let s=stdout
      for(let i=0;i<3;i++)s=s.replaceAll(String.fromCharCode(92)+'"','"')
      let m
      if(r.category==='民宿'){
        if(s.includes(r.name.split('(')[0]))m=s.match(/"hotelPositionInfo":\{"lng":"([\d.]+)","lat":"([\d.]+)","mapType":"bd"/)
        if(m)m=[null,m[1],m[2]]
      }else{
        const clean=n=>n.replace(/[（）()·]/g,'').replace(/^禾木/,'')
        for(const match of s.matchAll(/"poiId":\d+,"name":"([^"]+)"/g)){
          if(clean(match[1])!==clean(r.name))continue
          const segment=s.slice(match.index,match.index+16000).split('"poiId":')[1]??''
          const c=segment.match(/"baiduCoord":\{"lat":([\d.]+),"lon":([\d.]+)\}/)
          if(c){m=[null,c[2],c[1]];break}
        }
      }
      if(m&&+m[1]>87.3&&+m[1]<87.6&&+m[2]>48.5&&+m[2]<48.7){
        r.url=url
        r.sourcePosition={longitude:+m[1],latitude:+m[2],system:'BD-09',url};found++
      }
    }catch{}
  }
}
await Promise.all(Array.from({length:4},()=>worker()))
data.checkedAt=new Date().toISOString()
await writeFile(path,JSON.stringify(data,null,2)+'\n')
console.log('Ctrip coordinates found:',found,'of',list.length)
