import { readFile, writeFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
const source = new URL('./Hemu-Frostfall.html.gz', import.meta.url)
const target = new URL('./Hemu-Frostfall.html', import.meta.url)
await writeFile(target, gunzipSync(await readFile(source)))
console.log('已生成 Hemu-Frostfall.html')
