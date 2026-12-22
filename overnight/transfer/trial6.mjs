import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {readArchive,record,refs}=await import(new URL('observe.mjs',root))
const {adjacent,counts}=await import(new URL('selection.mjs',root))
const {evaluate}=await import(new URL('probe.mjs',root))
const {controls}=await import(new URL('control.mjs',root))
const fixed=controls(process.env.E+'/feet/follow-through/traces.json.gz')
console.log(fixed.checks.map(r=>[r.side,r.name,r.first?.side,r.first?.part,r.first?.time,r.ignoredLater]))
const archive=readArchive(process.env.O+'/original.json.gz'), rows=[], stops=[]
for(const {seed} of refs){
 const t=await record(seed,'base',34,34,archive)
 const all=adjacent(t)
 const sample=evaluate(t,all.queries)
 stops.push(...all.stops.map(r=>({seed,...r})))
 rows.push(...sample)
 console.log(seed,sample.length,counts(sample,r=>r.outcome),all.stops.length)
}
console.log('totals',counts(rows,r=>r.outcome),stops.length)
console.log(rows.filter(r=>r.first).slice(0,8).map(r=>[r.seed,r.release,r.passer,r.stock,r.first.reason,r.first.player,r.first.side,r.first.part,r.deltaMs]))
writeFileSync(process.env.O+'/trial6.json',JSON.stringify({fixed,rows,stops})+'\n',{flag:'wx'})
