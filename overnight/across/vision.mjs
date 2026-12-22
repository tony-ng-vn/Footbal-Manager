import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const root = pathToFileURL(process.cwd()+'/research/phase1/across/')
const {measure,execute}=await import(new URL('trial.mjs',root))
const {transport,modes}=await import(new URL('transport.mjs',root))
const {reserve,ready}=await import(new URL('policy.mjs',root))
const {save,summarize}=await import(new URL('study.mjs',root))
const {axes,development}=JSON.parse(readFileSync(process.env.A+'/draws.json'))
const controls=Object.fromEntries(['reference','cross','inside','wide','angle90speed12','angle180speed9','angle0speed9','angle0speed3.2'].map(k=>[k,{...axes[k],delay:2}]))
const rows=[]
const checks={equivalent:0,earlyGo:0,lateIdentical:0,lateImagesChanged:0,noEvidence:0}
for(const [key,start] of Object.entries({...controls,...development})) for(const side of ['Right','Left']){
 const input={...start,side}
 const records=execute(input,{ready,reserve})
 for(const mode of modes)records[mode]=transport(input,reserve,mode)
 const base=records.reserve
 for(const k of ['trial','observations','exit','decisions','firstSeen'])assert.deepEqual(base[k],records.normal[k],k)
 checks.equivalent++
 for(const mode of ['dark','single','stale']){
   assert.equal(records[mode].exit.choice,'decline')
   assert.deepEqual(records[mode].trial.frames,records.stride.trial.frames)
   checks.noEvidence++
 }
 if(base.exit.choice==='go' && base.exit.tick<6){
   checks.earlyGo++
   for(const mode of ['lateDrop','lateDark','lateLag']){
     const r=records[mode]
     assert.deepEqual(base.decisions,r.decisions)
     assert.deepEqual(base.trial,r.trial)
     checks.lateIdentical++
     if(JSON.stringify(base.observations)!==JSON.stringify(r.observations))checks.lateImagesChanged++
   }
 }
 rows.push({key,side,input,results:measure(records)})
}
const summary=summarize(rows)
summary.checks=checks
save(process.env.A+'/vision',{rows,summary},process.argv.includes('--verify'))
console.log(checks)
for(const mode of modes){
 const n=f=>rows.filter(row=>f(row.results[mode],row.results.reserve)).length
 const delta=summary.deltas[mode+'-reserve'].forward
 console.log(mode,'go',n(x=>x.launched),'changed decision',n((x,y)=>x.exit.tick!==y.exit.tick||x.launched!==y.launched),
 'path changed',n((x,y)=>x.path!==y.path),'paired forward',delta.gains.length,delta.losses.length)
}
