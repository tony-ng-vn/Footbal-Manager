import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {readArchive,record,refs}=await import(new URL('observe.mjs',root))
const {select,counts}=await import(new URL('selection.mjs',root))
const {reacted}=await import(new URL('response.mjs',root))
const archive=readArchive(process.env.O+'/original.json.gz'), data=[]
for (const {seed} of refs) {
 const t=await record(seed,'base',34,34,archive)
 const queries=select(t).filter(e=>e.q).map(e=>e.q)
 const {rows,attempts}=reacted(t,queries)
 const cases=rows.map(r=>({...r,opportunities:attempts.filter(a=>a.player===r.stock && a.k/120>=r.release && a.k/120<r.stockTime)}))
 data.push({seed,cases,attempts})
 console.log(seed,counts(rows,r=>r.outcome),attempts.length,cases.filter(c=>c.opportunities.some(a=>a.foot!==null)).length)
 if(seed===2201) console.log(JSON.stringify(cases.slice(1,3).map(c=>[c.opportunities,c.atStock.gap])))
}
const all=data.flatMap(x=>x.cases)
console.log('total',counts(all,r=>r.outcome),'requests',all.filter(c=>c.opportunities.length).length,'launched',all.filter(c=>c.opportunities.some(a=>a.foot!==null)).length,'active',all.filter(c=>c.opportunities.some(a=>a.foot!==null && c.stockTime-a.k/120>.30 && c.stockTime-a.k/120<.80)).length)
console.log('non-misses',all.filter(c=>c.first).map(r=>[r.seed,r.release,r.outcome,r.deltaMs,r.first?.player]))
writeFileSync(process.env.O+'/trial8.json',JSON.stringify(data)+'\n',{flag:'wx'})
