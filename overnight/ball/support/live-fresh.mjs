import assert from 'node:assert/strict'
import {load,live,save,digest,H,DT} from './probe.mjs'
import {meter} from './metrics.mjs'
import {separationObserver} from './release.mjs'
const [,,label,first,...models]=process.argv
assert.equal(models[0],'stock')
const api=await load(models)
const rows=[],raw=[]
for(let seed=+first;seed<+first+4;seed++){
  let stock
  for(const model of models) {
    const m=meter(8),paths=separationObserver(m.observe,8)
    let start,highSteps=0
    const run=live(api,model,model,0,(step,args)=>{
      start??=digest(args)
      if(args[0].position.z>.01)highSteps++
      return paths.observe(step,args)
    },12,seed,true)
    assert.equal(m.hits.length,run.hits.length)
    const summary=m.summary()
    const row={seed,model,direction:-1,swap:!!(seed%2),start,highSteps,highInstants:m.groups.filter(g=>g.position.z>.01).length,
      events:run.events.length,sampleHash:run.sampleHash,eventHash:run.eventHash,impulseHash:digest(m.groups),
      summary,episodes:paths.summary(summary.peak),
      powerMismatch:Math.max(0,...m.hits.filter(h=>h.kind==='strike').map(h=>Math.abs(h.mismatch))),
      vectorMismatch:Math.max(0,...m.hits.filter(h=>h.kind==='strike').map(h=>h.mismatchVector)),
      actualNonclosing:m.hits.filter(h=>h.kind==='strike'&&h.swept<=0).map(h=>({step:h.step,id:h.id,sweep:h.swept,closing:h.closing})),
      passiveMismatch:m.hits.filter(h=>h.kind==='touch'&&h.mismatchVector>1e-8).length}
    stock??=row
    assert.equal(row.start,stock.start)
    row.sameSample=row.sampleHash===stock.sampleHash
    row.sameImpulses=row.impulseHash===stock.impulseHash
    rows.push(row)
    raw.push({seed,model,groups:m.groups,records:paths.records,jumps:paths.jumps})
    console.log(seed,model,row.sameSample,row.sameImpulses,highSteps,row.highInstants,summary.impulses,row.episodes.all.distinct,summary.peak.peak,summary.freshGap,summary.excess,row.powerMismatch.toFixed(4))
  }
}
save(label+'-live.json',rows)
save(label+'-live-raw.json',raw)
