// Post-freeze diagnostic only. No change to the selected source, score or generator.
// Extend each held ending. Change only the commands from t=.5 s onward.
import assert from 'node:assert/strict'
import {load,playDrill,save,read,digest,url,DT,mag} from './probe.mjs'
import {meter} from './metrics.mjs'
import {separationObserver} from './release.mjs'
const {converge,drill,request}=await import(url('research/contact/drills.ts'))
await load(['stock','chosen'])
const saved=JSON.parse(read('fresh-motor.json'))
const groups=JSON.parse(read('fresh-motor-raw.json'))
const data=[]
for(const r of saved.filter(s=>s.leftover&&['stock','chosen'].includes(s.model))) {
  const raw=groups.find(g=>g.model===r.model&&g.name===r.name&&g.reversed===r.reversed)
  assert.equal(r.info.seconds,.5)
  const pair=[]
  for(const withdraw of [false,true]) {
    const c=converge(r.info),cmd=c.command
    c.seconds=1.5
    if(r.reversed)c.players.reverse()
    c.command=(p,t)=>!withdraw||t<.5?cmd(p,t):request({x:p.team?3.5:-3.5,y:0},p.facing,0,'chase')
    const a=drill(c,9855800)
    assert.equal(digest(a.from),r.start)
    const m=meter(16),paths=separationObserver(m.observe,16)
    const run=await playDrill(r.model,a,paths.observe)
    const before=m.groups.filter(g=>g.step<60)
    assert.equal(digest(before),digest(raw.groups))
    const tail=m.steps.filter(s=>s.step>=60)
    const cleared=tail.find((s,i)=>tail.slice(i).every(v=>v.pressed===0))
    const later=m.hits.filter(h=>h.step>=60)
    const row={model:r.model,name:r.name,reversed:r.reversed,withdraw,hash:run.hash,
      start:r.start,opening:digest(before),before:raw.groups.flatMap(g=>g.loads).length,
      later:later.length,latePowered:later.filter(h=>h.kind==='strike').length,
      timeToClearMs:cleared?(cleared.t-.5)*1000:null,retained:tail.at(-1).pressed,
      lastSpeed:mag(tail.at(-1).ball.velocity),mid:tail[0],end:tail.at(-1),
      raw:m.groups.filter(g=>g.step>=60)}
    pair.push(row)
    console.log(row.model,row.name,row.reversed,withdraw,row.before,row.later,row.timeToClearMs,row.retained,row.lastSpeed)
    data.push(row)
  }
  assert.equal(pair[0].opening,pair[1].opening)
}
assert.equal(data.length,16)
save('withdrawal.json',data)
