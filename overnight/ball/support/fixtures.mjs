// Standalone evidence for a coupled-response owner. One substep at a time.
// Regeneration uses the engine to preserve all moving-player and ankle state.
import assert from 'node:assert/strict'
import {load,live,save,read,digest,pin} from './probe.mjs'
const api=await load(['stock','r9','chosen'],false)
const starts=JSON.parse(read('first.json')).starts
const encode=x=>JSON.parse(JSON.stringify(x,(_,v)=>v instanceof Map||v instanceof Set?[...v]:v))
const decode=values=>{
  const x=structuredClone(values)
  x[3].ankles=new Map(x[3].ankles)
  x[3].spent=new Set(x[3].spent)
  for(let i=5;i<8;i++)if(x[i]==null)x[i]=undefined
  return x
}
function receipt(model,args){
  const r=api.info[model].solve(...args)
  return {hash:digest(r),loads:r.contacts.map(c=>[args[1][c.index].id,c.kind,c.fraction,c.speed]),out:r.ball}
}
const saved=[]
for(const source of ['stock','r9']){
  const key=JSON.parse(read('height-'+source+'-'+source+'.json'))
  const pick=new Set([1152,1158,1161,...key.groups.filter(g=>g.loads.some(h=>h.loadedClearance)).map(g=>g.step)])
  const snaps=[]
  live(api,source,source,0,(step,values)=>{if(pick.has(step))snaps.push([step,structuredClone(values)])},12,83167)
  assert.equal(snaps.length,pick.size)
  for(const [step,values] of snaps){
    if(starts[source+step])assert.equal(digest(values),starts[source+step].fixed)
    const inputs=encode(values),results={}
    for(const model of ['stock','r9','chosen']){
      const args=decode(inputs)
      assert.equal(digest(values),digest(args))
      const a=receipt(model,structuredClone(values)),b=receipt(model,args)
      assert.equal(a.hash,b.hash)
      results[model]=a
    }
    assert.equal(results.stock.hash,results.chosen.hash)
    saved.push({source,step,tick:Math.floor(step/6),substep:step%6,inputHash:digest(values),inputs,results})
  }
}
save('burst-starts.json',{pin,seed:83167,format:'Spread inputs into stepBall after decoding feet.spent as Set and feet.ankles as Map. Optional arguments null represent undefined. See fixtures.mjs. These are isolated starts. Regenerate prefixes for a live continuation.',saved})
console.log('Serialized, restored and verified',saved.length,'physical starts on all three models')
