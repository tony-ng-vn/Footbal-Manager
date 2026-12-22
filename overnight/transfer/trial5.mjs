import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {readArchive,record,refs}=await import(new URL('observe.mjs',root))
const {select,score,summary}=await import(new URL('selection.mjs',root))
const archive=readArchive(process.env.O+'/original.json.gz'), cases=[],rows=[]
for(const {seed} of refs){
 const t=await record(seed,'base',34,34,archive)
 const selected=select(t)
 const sample=score(t,selected)
 cases.push(t.audit)
 rows.push(...sample)
 console.log(seed,selected.length,sample.map(r=>r.outcome).join(' '),t.audit.cues)
}
console.log(JSON.stringify(summary(rows)))
console.log(rows.filter(r=>r.first).map(r=>[r.seed,r.release,r.named,r.stock,r.first.reason,r.first.player,r.first.side,r.first.part,r.deltaMs]))
writeFileSync(process.env.O+'/trial5.json',JSON.stringify({cases,summary:summary(rows),rows})+'\n',{flag:'wx'})
