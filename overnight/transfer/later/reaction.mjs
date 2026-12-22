import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {trim,command}=await import(new URL('window.mjs',d))
const {markers}=await import(new URL('markers.mjs',d))
const {reactive}=await import(new URL('branch.mjs',d))
const {hash}=await import(new URL('../transfer/observe.mjs',d))
const t=unpack(readFileSync(process.env.O+'/receipt-2201.json.gz'))
const rows=[]
for (const [i,q] of examples(t).entries()){
  const x=trim(t,q),live=[]
  const a=command(x,markers(x))
  if (!i) assert.equal(hash(a),hash(JSON.parse(readFileSync(process.env.D+'/results/first.json'))))
  const control=await reactive(x,markers(x),{mode:'command'})
  assert.equal(hash(a),hash(control.measurement))
  assert.equal(control.audit.newTicks,0)
  const {measurement:r,audit}=await reactive(x,markers(x),{trace:p=>{
    const j=x.ids.indexOf(x.actor)
    live.push({tick:p.tick,last:p.last,ball:p.ball,view:p.views[j],intent:p.intents[j]})
  }})
  if (a.extra) assert.deepEqual(a.head,r.head)
  console.log(i, x.actor,a.outcome,a.minimum.gap,r.outcome,r.deltaMs,r.first?.player,r.first?.side,r.first?.part,r.minimum.gap,r.range,audit.newTicks,audit.maxError)
  rows.push({seed:x.seed,release:x.release,actor:x.actor,old:x.old,control,reactive:r,audit,live})
}
writeFileSync(process.env.D+'/results/reaction.json',JSON.stringify(rows,null,2)+'\n',{flag:'wx'})
