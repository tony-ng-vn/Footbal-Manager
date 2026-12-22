import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(resolve('package.json'))
const { build } = await import(pathToFileURL(require.resolve('vite')))
const {output} = await build({configFile:false, logLevel:'error', publicDir:false,
  build:{write:false,reportCompressedSize:false,modulePreload:false,rolldownOptions:{input:'player.html'}}})
const html=output.find(o=>o.fileName.endsWith('.html')).source
const js=output.find(o=>o.type==='chunk')
const assets=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]).filter(s=>!s.startsWith('data:'))
const motion=[...js.code.matchAll(/["'`](\/motion\/[^"'`]+\.bin)["'`]/g)].map(m=>m[1])
console.log(JSON.stringify({files:output.map(o=>[o.fileName,Buffer.byteLength(o.source??o.code)]),
  assets,motion,needed:motion.map(path=>readFileSync('public'+path).length),
  dependencies:Object.keys(js.modules).filter(s=>/\/src\/(body\/(movement|recordings|match)|eleven\/match|match-view\/(stage|timeline))\.ts$/.test(s)).map(s=>s.slice(s.lastIndexOf('/src/')+1)),
  ready:output.length === 1 && assets.length+motion.length===0},null,2))
if (assets.length+motion.length>0) process.exitCode=1
