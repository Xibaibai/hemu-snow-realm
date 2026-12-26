import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const dir=dirname(fileURLToPath(import.meta.url)),run=promisify(execFile)
const data=JSON.parse(await readFile(join(dir,'businesses.json'),'utf8'))
const ids={
  '可爱的新疆·丝路宴（禾木店）':'130804732',
  '禾木神山图瓦部落餐厅':'1975345',
  '禾木隐食·浮光餐厅':'153559991',
  '禾木柒个马餐厅':'8002000153740039',
  '云端漫居餐厅':'153608911',
  '猛男烤肉·原切0合成·白烧鳗鱼（禾木老村店）':'8002000153735586'
}
let next=0
const list=data.records.filter(r=>ids[r.name])
async function worker(){
  while(next<list.length){
    const r=list[next++],id=ids[r.name]
    const url='https://you.ctrip.com/yougourmet/restdetail/hemuscenicarea2141910/'+id+'.html'
    try{
      const {stdout}=await run('curl.exe',['-sS','-L','--compressed','--max-time','35',url],{maxBuffer:20*1024*1024})
      let s=stdout
      for(let i=0;i<3;i++)s=s.replaceAll(String.fromCharCode(92)+'"','"')
      const matches=[...s.matchAll(/"poiId":\d+,"name":"([^"]+)"/g)]
      for(const m of matches){
        const name=m[1].replace(/[（）()]/g,'').replace('禾木','')
        const expected=r.name.replace(/[（）()]/g,'').replace('禾木','')
        if(!name.includes(expected.slice(0,5))&&!expected.includes(name.slice(0,5)))continue
        const segment=s.slice(m.index,m.index+16000).split('"poiId":')[1]??''
        const coord=segment.match(/"baiduCoord":\{"lat":([\d.]+),"lon":([\d.]+)\}/)
        if(coord){
          r.sourcePosition={latitude:Number(coord[1]),longitude:Number(coord[2]),system:'BD-09',url}
          break
        }
      }
      console.log(r.name,r.sourcePosition?.system??'无可确认坐标')
    }catch{console.log(r.name,'读取失败')}
  }
}
await Promise.all([worker(),worker()])
await writeFile(join(dir,'businesses.json'),JSON.stringify(data,null,2)+'\n')
