import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {record,refs,readArchive,hash}=await import(new URL('observe.mjs',root))
const {adjacent}=await import(new URL('selection.mjs',root))
const {independent}=await import(new URL('independent.mjs',root))
const archive=readArchive(process.env.O+'/original.json.gz')
const first=JSON.parse(readFileSync(process.env.O+'/trial6.json'))
const all=[]
for (const {seed} of refs) {
 const t=await record(seed,'base',34,34,archive)
 const {rows,checks}=independent(t,adjacent(t).queries)
 assert.equal(hash(rows),hash(first.rows.filter(r=>r.seed===seed)))
 all.push(...rows.map((r,i)=>({seed,release:r.release,stock:r.stock,at:r.stockTime,outcome:r.outcome,...checks[i]})))
}
writeFileSync(process.env.O+'/trial11.json',JSON.stringify(all)+'\n',{flag:'wx'})
console.log('rows',all.length,'tests',all.reduce((s,r)=>s+r.tests,0),'max seconds error',Math.max(...all.map(r=>r.secondsError??0)))
console.log('entries',all.filter(r=>r.first && !r.first.occupied).map(r=>[r.seed,r.first.player,r.stock,r.first.side,r.first.part,1000*(r.first.time-r.at)]))
console.log('focal',all.filter(r=>r.seed===2201 && r.at>=6 && r.at<10.7).map(r=>[r.stock,r.at,r.closest?.player,r.closest?.gap,r.receiver?.gap,r.receiver?.time]))
