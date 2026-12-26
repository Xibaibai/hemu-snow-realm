// Fetch only the explicitly listed public hotel pages. Keep coordinates in
// their source coordinate system and discard page content.
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const dir=dirname(fileURLToPath(import.meta.url)),run=promisify(execFile)
const records=JSON.parse(await readFile(join(dir,'business-sources.json'),'utf8'))
let next=0
async function worker(){
  while(next<records.length){
    const r=records[next++]
    const id=r.url.match(/(?:hotels\/|hoteldetail\/|hotel-detail-)(\d+)/)?.[1]
    if(!id||!['民宿','客栈','住宿'].includes(r.category))continue
    try{
      const {stdout}=await run('curl.exe',['-sS','-L','--compressed','--max-time','35',
        'https://hotels.ctrip.com/hotels/'+id+'.html'],{maxBuffer:20*1024*1024,encoding:'utf8'})
      let s=stdout
      for(let i=0;i<3;i++)s=s.replaceAll(String.fromCharCode(92)+'"','"')
      const m=s.match(/"hotelPositionInfo":\{"lng":"([\d.]+)","lat":"([\d.]+)","mapType":"([^"]+)"/)
      if(m&&r.name.slice(0,4).split('（')[0]&&s.includes(r.name.slice(0,4))){
        r.sourcePosition={longitude:Number(m[1]),latitude:Number(m[2]),system:m[3]==='bd'?'BD-09':m[3],
          url:'https://hotels.ctrip.com/hotels/'+id+'.html'}
      }
      console.log(r.name,r.sourcePosition?.system??'无坐标')
    }catch{console.log(r.name,'读取失败')}
  }
}
await Promise.all([worker(),worker(),worker()])
await writeFile(join(dir,'businesses.json'),JSON.stringify({checkedAt:new Date().toISOString(),records},null,2)+'\n')
