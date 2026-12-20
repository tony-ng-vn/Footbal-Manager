// Compare two runs of order.mjs from their original roster. Count the
// last player at each instant. Never use post-whistle impacts for credit.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [a,b] = await Promise.all(process.argv.slice(2).map(async file=>JSON.parse(await readFile(file,'utf8'))))
assert(a && b && process.argv.length===4)
assert.deepEqual(a.map(r=>r.spec),b.map(r=>r.spec))
const base = { starts:a.length,misses:[a,b].map(r=>r.filter(v=>v.first.total===0).length),
  reordered:[a,b].map(r=>r.filter(v=>v.changed.includes('last')).length),
}
if (a[0].first.whistle!==undefined) {
  const whistles = [a,b].map(r=>r.filter(v=>v.first.whistle!=='[]').length)
  assert(b.every(v=>v.first.whistle!==undefined))
  const changedWhistles = a.filter((v,i)=>v.first.whistle!==b[i].first.whistle).length
  console.log(JSON.stringify({ ...base,whistles,changedWhistles }))
} else compare()

function compare() {
  const output = { ...base,players:0,teams:0,calls:0,startsChanged:0,clear:0,clearChanges:0,largestChangedGapNs:0 }
  let worst
  for (const [i,before] of a.entries()) {
    const after = b[i]
    assert.equal(after.first.whistle,undefined)
    const [x,y] = [before,after].map(r=>r.calls[0])
    assert.equal(x.length,y.length,'Different contest count. Inspect the underlying traces.')
    let changed = false
    for (const [j,p] of x.entries()) {
      const q = y[j]
      assert.equal(p.event,q.event)
      assert.deepEqual(p.order.toSorted(),q.order.toSorted(),'Different participants')
      assert(p.finalTeam!==undefined && q.finalTeam!==undefined)
      output.calls++
      const gap = Math.max(p.gapNewtonSeconds,q.gapNewtonSeconds)
      if (gap>1e-12) output.clear++
      const from = p.order.at(-1), to = q.order.at(-1)
      if (from===to) continue
      assert.equal(p.time,q.time,'Contest moved in time')
      changed = true
      output.players++
      if (p.finalTeam!==q.finalTeam) output.teams++
      if (gap>1e-12) output.clearChanges++
      if (!worst || gap>output.largestChangedGapNs) {
        output.largestChangedGapNs = gap
        worst = { spec:before.spec,before:p,after:q }
      }
    }
    if (changed) output.startsChanged++
  }
  console.log(JSON.stringify({ ...output,worst }))
}
