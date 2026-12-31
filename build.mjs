import {build} from 'esbuild'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const html=(await readFile('ui.html','utf8')).replace('/*ATLAS_CSS*/',await readFile('map.css','utf8')+await readFile('touch.css','utf8')+await readFile('gear.css','utf8')+await readFile('adventure.css','utf8'))
const lib=await readFile('node_modules/three/LICENSE','utf8').catch(()=>readFile('../node_modules/three/LICENSE','utf8'))
const valleyCode=await readFile('valley.js','utf8')
const winter=await readFile('winter.js','utf8')
const skiCode=await readFile('carve.js','utf8')
const art33=(await readFile('alpine.js','utf8'))+await readFile('star.js','utf8')
const duel=await readFile('duel.js','utf8')+'\n'+await readFile('melee.js','utf8')
const expansion=await readFile('wild.js','utf8')+await readFile('frost.js','utf8')+await readFile('glacier.js','utf8')+await readFile('mantle.js','utf8')+await readFile('elements.js','utf8')+'\n'+await readFile('ranges.js','utf8')+'\n'+await readFile('life.js','utf8')+'\n'+await readFile('landscape.js','utf8')+'\n'+await readFile('bus.js','utf8')+'\n'+await readFile('atlas42.js','utf8')+'\n'+await readFile('weather42.js','utf8')
const riverQuest=await readFile('river-quest.js','utf8')
const adventure=(await Promise.all(['gear','creatures','combat60','ski60','village-board','hunting','encounter63','tactics63','dragon63','destruction63','fighter64','boss64'].map(file=>readFile(file+'.js','utf8')))).join('\n')
const {outputFiles}=await build({absWorkingDir:process.cwd(),stdin:{contents:(await readFile('main.js','utf8')).replace('/*VALLEY*/',()=>valleyCode+winter+skiCode+art33+duel+expansion+'\n'+riverQuest+'\n'+adventure),resolveDir:process.cwd()},bundle:true,minify:true,format:'iife',target:'es2020',write:false,loader:{'.wav':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'binary'}})
const output=html.replace('<!--GAME-->',()=> '<!--'+lib+'--><script>'+outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>')
await mkdir('dist',{recursive:true})
await writeFile('dist/index.html',output)
console.log('dist/index.html',Math.round(Buffer.byteLength(output)/1024),'KB')


