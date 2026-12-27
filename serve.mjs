import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const page=await readFile(new URL('./dist/index.html',import.meta.url))
const port=Number(process.env.PORT||5173)
createServer((req,res)=>{
 if(req.url!=='/'&&req.url!=='/index.html'){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
 res.end(page)
}).listen(port,'127.0.0.1',()=>console.log('禾木雪境 http://127.0.0.1:'+port))
