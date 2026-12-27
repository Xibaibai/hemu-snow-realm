import {build} from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const repo=fs.existsSync('../altai.jpg')?'..':'../../workspace'
const out=path.resolve(process.env.HEMU_OUTPUT||'.')
const read=f=>fs.readFileSync(path.join(out,f))
const data=['LOD0','LOD1','LOD2'].map(k=>read(k+'.glb').toString('base64'))
const code=await build({entryPoints:['viewer.js'],alias:{'game-sky':path.resolve(repo,'atmosphere.js')},bundle:true,minify:true,write:false})
const src=fs.readFileSync(repo+'/altai.jpg').toString('base64')
const html=fs.readFileSync('shell.html','utf8')
fs.writeFileSync(path.join(out,'index.html'),html.replace('<!--SCENE-->',()=>`<script>const files=${JSON.stringify(data)},plan=${read('layout.json')},skyURL="data:image/jpeg;base64,${src}";${code.outputFiles[0].text}</script>`))
