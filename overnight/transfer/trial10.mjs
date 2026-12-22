import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack,verifyReceipt}=await import(new URL('receipt.mjs',root))
const {examples,offsets}=await import(new URL('challenges.mjs',root))
const {evaluate}=await import(new URL('probe.mjs',root))
const {reacted}=await import(new URL('response.mjs',root))
const {counts}=await import(new URL('selection.mjs',root))
const data=readFileSync(process.env.O+'/receipt-2201.json.gz')
const original=unpack(data), changed=unpack(data)
changed.steps[700].before.spin.x+=.1
assert.throws(()=>examples(changed),/Stock translation/)
console.log('Underlying physics also rejects substituted spin')
for(const q of examples(original)) {
 const a=evaluate(original,[q])
 const b=reacted(original,[q]).rows
 const cut=q.b.event.decisionTick+1
 const t={ids:original.ids,seed:2201,variant:'base',roots:original.roots.slice(0,q.b.k+2),
   frames:original.frames.slice(0,cut),eyes:original.eyes.slice(0,cut)}
 // At an exact 20 Hz boundary the fresh view cannot affect the previous arc.
 t.frames.push({intents:t.ids.map(()=>({action:'clear'}))})
 t.eyes.push(t.ids.map(()=>({gaze:1.7,ball:null})))
 assert.deepEqual(evaluate(t,[q]),a)
 assert.deepEqual(reacted(t,[q]).rows,b)
 console.log(q.b.event.player,'later frames, actions and event list removed')
}
const rows=offsets(original,32,{strafe:false})
writeFileSync(process.env.O+'/trial10.json',JSON.stringify(rows)+'\n',{flag:'wx'})
for(const clock of ['motor','native']) for(let j=0;j<3;j++){
 const group=rows.filter(r=>r.clock===clock).map(r=>r.rows[j])
 console.log(clock,group[0].stock,counts(group,r=>r.outcome),Math.min(...group.map(r=>r.stockMarker[2])))
}
