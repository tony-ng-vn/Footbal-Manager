// The receipt's per-request summary ends at tick 400. Only the stream hash
// extends to 480. This supplemental check keeps the reviewed files frozen.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const root = process.cwd() + '/' + process.env.M
const {capture, configure, digest, hz, sha}=await import(root+'/core.mjs')
const {readMatch}=await import(root+'/observe.mjs')
const {compare}=await import(root+'/compare.mjs')
const raw=readFileSync(process.env.R+'/one-setting-batch7.json')
assert.equal(sha(raw),'b58e0e481067b49269d5fe73f07647455ebda4ced6de863f0984746b24f58e1d')
const seed=9898031
const ref=JSON.parse(raw).data.find(q=>q.seed===seed)
const a=capture(configure(seed))
assert.equal(a.stream,ref.reference)
const rows=[]
const diff=(a,b)=>JSON.stringify(a)!==JSON.stringify(b)
for(const p of ref.panel.filter(p=>p.firstRequest===null)){
  const b=capture(configure(seed,p))
  assert.equal(b.stream,p.stream)
  const at=a.frames.findIndex((f,i)=>diff(f.intents,b.frames[i].intents))
  assert(at>400 && at+hz<481)
  const f=a.frames[at],g=b.frames[at]
  const who=f.players.filter((_,i)=>diff(f.intents[i],g.intents[i]))
  assert.equal(who.length,1)
  const actor=who[0].id
  const u=await readMatch(configure(seed),[actor]), v=await readMatch(configure(seed,p),[actor])
  const c=compare(u,v,{...p,seed,actor,streams:[a.stream,b.stream]})
  assert.equal(c.first.intent,at)
  for(const [j,r] of [a,b].entries()){
    const hits=r.events.filter(e=>e.decisionTick>=at&&(e.kind==='strike'||e.kind==='touch'))
    assert.deepEqual(c.branches[j].contacts,hits.slice(0,2))
  }
  assert.equal(digest(v.privateRows.get(actor)[at]),c.belief)
  rows.push({seed,team:p.team,key:p.key,actor,at,private:c.belief,priorEvents:c.priorEvents,
    stream:b.stream,contacts:c.branches.map(x=>x.contacts.map(e=>[e.time,e.kind,e.player,e.decisionTick]))})
}
assert.equal(rows.length,2)
console.log(JSON.stringify({source:'Full hash verified against batch7. First two events use independently replayed plain streams after the summary cutoff.',rows},null,2))
