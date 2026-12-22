import assert from 'node:assert/strict'
import {live,load,digest,read,save,DT,distance,mag,minus,traceTo,at,D,H,vecAt} from './probe.mjs'
const api=await load(['stock','plane','r9'])
const old=[],rows=[],originalInputs=new Map()
const before=live(api,'stock','stock',0,(k,args)=>{
  if(k>1158)return
  const beforeStep=structuredClone(args); return {finish(r) {
    if(r.contacts.length||k===1158)originalInputs.set(k,beforeStep)
    for(const h of r.contacts) old.push([k,h.fraction,args[1][h.index].id])
  }}
},12)
const reference=JSON.parse(read('first.json')).starts
assert.equal(digest(originalInputs.get(1158)),reference.stock1158.fixed)
const priorIndex=old.filter(([step])=>step<1158)
const selections=[...new Set(priorIndex.map(([step])=>step))]
for(const [label,choice] of [
  ['stock',()=>false],['plane',()=>true],
  ...selections.map(p=>['only-'+p,k=>k===p]),
  ...selections.map(p=>['through-'+p,k=>k<=p])
]){
  let start,startHash,playerGap,firstInput
  const actual=live(api,'stock',k=>choice(k)?'plane':'stock',0,(k,a)=>{
    if(k===1158){
      start=structuredClone(a[0]);startHash=digest(a)
      playerGap=a[1].flatMap((p,i)=>['home-10','away-8'].includes(p.id)?[[p.id,a[2][i].action,distance(a[3].start[i],a[0].position)-D]]:[])
    }
    if(label==='only-'+k) firstInput=digest(a)
  },12)
  const startStep=Number(label.slice(5))
  if(label.startsWith('only-'))assert.equal(firstInput,digest(originalInputs.get(startStep)))
  const changed=before.events.findIndex((e,i)=>JSON.stringify(e)!==JSON.stringify(actual.events[i]))
  const a=before.events[changed],b=actual.events[changed]
  const row={label,firstInput,first:changed<0?null:[a?.time,a?.player,b?.time,b?.player],deltaUs:changed<0?0:(b.time-a.time)*1e6,
    start,startHash,playerGap,offsetAtBurst:distance(start.position,reference.stock1158.ball.position),
    peak:actual.peak,contacts:actual.hits.length,eventHash:actual.eventHash,sampleHash:actual.sampleHash}
  rows.push(row)
  console.log(label,row.deltaUs.toFixed(4),row.startHash.slice(0,8),(1000*row.offsetAtBurst).toFixed(3),row.peak.peak,row.contacts)
}
assert.equal(rows[1].startHash,reference.r91158.fixed)
save('cause.json',{priorIndex,rows})
