// Check saved poses in reverse, using each original mesh without rendering.
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join,resolve } from 'node:path'
import assert from 'node:assert/strict'
const { E,R }=process.env
const use=name=>import(pathToFileURL(resolve(R,name+'.mjs')))
const { references,checkArchive }=await use('references')
const { seek }=await use('seek')
const read=f=>readFileSync(join(E,'replay',f))
let n=0, stamps=0, impacts=0, skips=0, samples=0
const tiny=JSON.parse(read('tiny.json'))
for (const [archive,file] of [['clips.jsonl.gz','reference.json'],['held-out.jsonl.gz','held-out-poses.json'],
  ['residual-9868816.jsonl.gz','residual-9868816-poses.json']]) {
  const refs=JSON.parse(read(file))
  const rows=gunzipSync(read(archive)).toString().trim().split('\n')
  assert.equal(Object.keys(refs).length,rows.length)
  for (const s of rows) {
    const clip=JSON.parse(s), ref=refs[clip.name]
    checkArchive(clip)
    const ts=ref.map(v=>v.t).reverse()
    const live=references(clip,ts).reverse()
    assert.equal(JSON.stringify(live),JSON.stringify(ref),clip.name)
    stamps+=ts.length
    n++
    for (const h of clip.hits) {
      const state=seek(clip,h.time,true)
      assert.deepEqual(state.ball,h.outgoing)
      if (h.time>clip.credibleUntil) {
        assert.throws(()=>seek(clip,h.time),RangeError)
        skips++
      }
      impacts++
    }
    if(clip.name===tiny.name) {
      const { k,time }=tiny.hit
      const state=seek(clip,time)
      assert.deepEqual(clip.frames.slice(k,k+2),tiny.frames)
      assert.deepEqual(clip.hits[1],tiny.hit)
      assert.deepEqual(clip.checks[k],tiny.check)
      assert.deepEqual(state.sight,tiny.sight)
      assert.deepEqual(state.requests,tiny.requests)
      assert.deepEqual(ref.find(p=>p.t===time),tiny.ref)
      samples++
    }
  }
}
assert.equal(samples,1)
console.log(JSON.stringify({ n,stamps,impacts,skips,samples }))
