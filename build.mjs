import {build} from 'esbuild'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
const js = await build({entryPoints:['main.js'],bundle:true,minify:true,format:'iife',target:'es2020',write:false,loader:{'.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'dataurl','.html':'text','.wav':'dataurl'}})
const css = await build({entryPoints:['style.css'],bundle:true,minify:true,write:false,loader:{'.png':'dataurl','.jpg':'dataurl','.webp':'dataurl'}})
const license=await readFile('node_modules/three/LICENSE','utf8')
const page= (await readFile('index.html','utf8'))
 .replace(/<script id="offline-entry">.*?<\/script>/,'')
 .replace('<head>',()=>'<head>\n<!-- Three.js\n'+license+'-->')
 .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css.outputFiles[0].text+'</style>')
 .replace('<script type="module" src="./main.js"></script>',()=>'<script>'+js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>')
await mkdir('dist',{recursive:true})
await writeFile('dist/index.html',page)
console.log('Offline dist/index.html  '+(Buffer.byteLength(page)/1e6).toFixed(2)+' MB')
