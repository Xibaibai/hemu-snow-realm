import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const {outputFiles} = await build({absWorkingDir:process.cwd(),entryPoints:['./play.js'], format:'iife',bundle:true,minify:true,write:false,target:'es2020',loader:{'.glb':'dataurl','.jpg':'dataurl','.wav':'dataurl','.png':'dataurl'}})
const html=await readFile('ui.html','utf8')
const license=await readFile('../node_modules/three/LICENSE','utf8')
const result=html.replace('<!--THREE-->',()=> '<!--'+license+'-->').replace('<!--PLAY-->',()=>'<script>'+outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>')
await writeFile('Hemu-Frostfall.html',result)
console.log('Hemu-Frostfall',Math.round(Buffer.byteLength(result)/10000)/100,'MB')
