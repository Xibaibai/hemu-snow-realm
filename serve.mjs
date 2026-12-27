import {networkInterfaces} from 'node:os'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const page=await readFile(new URL('./dist/index.html',import.meta.url))
const port=Number(process.env.PORT||5173)
const lan=process.argv.includes('--lan')
const addresses=Object.values(networkInterfaces()).flat().filter(n=>
 n.family==='IPv4'&&!n.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(n.address)
).map(n=>n.address)
if(lan&&!addresses.length)throw Error('请连接局域网后再启动手机预览')
for(const host of lan?[...new Set(addresses)]:['127.0.0.1'])createServer((req,res)=>{
 if(req.url!=='/'&&req.url!=='/index.html'){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
 res.end(page)
}).listen(port,host,()=>console.log('禾木雪境 http://'+host+':'+port))
