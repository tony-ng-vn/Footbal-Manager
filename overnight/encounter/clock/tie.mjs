// Read-only roster reversal after the registered score. Never count the
// late tie beyond the earlier physical cutoff.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const lab=pathToFileURL(resolve('research/phase1')+'/')
const mod=n=>import(new URL(n+'.mjs',lab))
const {variants}=await mod('encounter-clock/runs')
const {duel}=await mod('encounter-clock/adapter')
const {limbScreen}=await mod('encounter/limbs')
const {A,B}=await mod('encounter/design')
const {fingerprint}=await mod('encounter/checks')
const rows=gunzipSync(readFileSync(new URL('fresh/responseWide-2.jsonl.gz',import.meta.url))).toString().trim().split('\n')
const screen=limbScreen()
let n=0
for (const line of rows) {
  const old=JSON.parse(line)
  if (old.key!==9884610) continue
  for (const name of ['blind','late']) {
    const {start,a,b}=variants(old.spec)[name]
    const r=duel(start,[a,b],screen)
    const q=duel(start,[b,a],screen)
    const s=duel(start,[{...a,id:B},{...b,id:A}],screen)
    const v=old.cases[name].arms.chosen.pair
    assert.equal(fingerprint(r),fingerprint(q))
    assert.equal(fingerprint(r),fingerprint(s,true))
    assert.deepEqual(r.stop,v.marker.stop)
    assert.equal(r.stop.reason,'simultaneous contacts')
    assert.equal(r.stop.feet.length,2)
    assert.ok(!v.clean && v.cut.time<r.stop.time)
    assert.ok(r.hits.every(h=>h.time<r.stop.time))
    console.log(old.key,old.side,name,'invalid',v.cut.time,'unresolved tie',r.stop.time,r.stop.feet)
    n++
  }
}
assert.equal(n,4)
console.log('All four late tie records preserve their earlier limit and no impulse at the tie on order and identity swaps.')
