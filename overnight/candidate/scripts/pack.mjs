// Like Watch, use the installed in-memory production builder and exact binary
// motion file. The only baked-in evidence is one pair of versioned events.
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'
import { hash, identity } from './evidence.mjs'
import { session } from './record.ts'

const [destination, evidence] = process.argv.slice(2)
assert.ok(destination?.endsWith('.html') && evidence, 'Provide a new .html file and the signed-off episode JSON')
const summary = JSON.parse(await readFile(evidence,'utf8'))
const { original, joint, input } = summary.cases[0]
const lab=session()
assert.deepEqual(input.fixture,lab.config)
assert.equal(input.lastTick,lab.replay.end)
assert.equal(hash(original.events),original.eventHash)
assert.equal(hash(lab.replay.events),joint.eventHash)
assert.equal(hash(lab.replay),joint.replayHash)
const index=joint.events.findIndex((e,i)=>JSON.stringify(identity(e))!==JSON.stringify(identity(original.events[i])))
assert.ok(index>=0 && original.events[index])
const pair={index,before:original.events[index],after:joint.events[index]}
const src='research/phase1/candidate'
const [{output}]=await build({
  configFile:false,publicDir:false,logLevel:'error',
  build:{ write:false,reportCompressedSize:false,target:'es2023',
    lib:{ entry:src+'/app.ts',formats:['es'],fileName:'player' },
    rolldownOptions:{ output:{minify:true} } },
})
assert.equal(output.length,1)
const [chunk]=output
assert.equal(chunk.type,'chunk')
assert.deepEqual([...chunk.imports,...chunk.dynamicImports,...(chunk.referencedFiles??[])],[])
const paths=new Set([...chunk.code.matchAll(/["'`](\/motion\/[\w.-]+\.bin)["'`]/g)].map(m=>m[1]))
assert.ok(paths.has('/motion/actions.bin'))
let script=chunk.code
for (const path of paths) {
  const bytes=await readFile('public'+path)
  script=script.replaceAll(path,'data:application/octet-stream;base64,'+bytes.toString('base64'))
}
assert.doesNotMatch(script,/<\/script|\/motion\/[^\s"']+\.bin|\/Users\//i)
let html=await readFile(src+'/lab.html','utf8')
const css=await readFile(src+'/lab.css','utf8')
assert.doesNotMatch(css,/@import|url\s*\(|<\/style/i)
assert.doesNotMatch(html,/\s(?:src|href)="(?!#)/i)
function replace(find,value) {
  assert.equal(html.split(find).length,2,find)
  html=html.replace(find,()=>value)
}
replace('<meta charset="utf-8">',`<meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; connect-src data:; img-src data: blob:">`)
replace('/* STYLE */',css)
replace('REFERENCE',JSON.stringify(pair).replaceAll('<','\\u003c'))
replace('/* MODULE */',script)
await writeFile(destination,html,{flag:'wx'})
console.log(JSON.stringify({node:process.version,motion:[...paths],bytes:Buffer.byteLength(html),eventHash:joint.eventHash,pair},null,2))
