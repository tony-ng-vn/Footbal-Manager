// Restore the archived exports for this command only. The real files are untouched.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const url=file=>pathToFileURL(resolve(file)).href
const blobs=JSON.parse(readFileSync(0,'utf8'))
const originals=new Map(Object.entries(blobs).map(([name,source])=>[url(name),source]))
const loaded=new Set()
registerHooks({load(name,ctx,next) {
  if(!originals.has(name)) return next(name,ctx)
  loaded.add(name)
  return {shortCircuit:true,format:'module',source:originals.get(name)}
}})
const {F,L}=process.env
const {stock,sha}=await import(url(F+'/reference.mjs'))
const {readback}=await import(url(F+'/readback.mjs'))
const evidence=L+'/evidence'
const data=readback(evidence)
assert.equal(loaded.size,2)
assert.deepEqual(data,JSON.parse(readFileSync(evidence+'/readback.json')))
assert.ok(data.solo.every(r=>r.preTouchSightSame && r.limit===null))
const result={restored:loaded.size,physical:data.cases,eyes:data.eyes,decisions:data.decisions,
  samples:data.samples,solo:data.solo.length,series:{}}
const hashes=new Set()
for(const filename of ['engine-final.txt','holdout.txt','corrected/probe.json']) {
  const s=readFileSync(evidence+'/'+filename,'utf8')
  const rows=filename.endsWith('.txt')?JSON.parse(s.slice(s.indexOf('\n'))).rows:JSON.parse(s)
  for(const r of rows) {
    const digest=sha(stock(r.input))
    assert.equal(digest,r.expected??r.hash,JSON.stringify(r.input))
    hashes.add(digest)
  }
  result.series[filename]=rows.length
}
for(const row of Object.values(JSON.parse(readFileSync(evidence+'/proof.json')))) hashes.add(row.raw)
result.distinctRawCaptures=hashes.size
console.log(JSON.stringify(result))
