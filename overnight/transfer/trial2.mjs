import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {readArchive,record}=await import(new URL('observe.mjs',root))
const {offsets}=await import(new URL('challenges.mjs',root))
const t=await record(2201,'base',15,15,readArchive(process.env.O+'/original.json.gz'))
const rows=offsets(t)
writeFileSync(process.env.O+'/trial2.json',JSON.stringify(rows)+'\n',{flag:'wx'})
for (const clock of ['motor','native']) for (let j=0;j<3;j++) {
 const sample=rows.filter(r=>r.clock===clock).map(r=>r.rows[j])
 const gaps=sample.map(r=>r.stockMarker[2])
 console.log(clock,j,Object.fromEntries(Object.entries(Object.groupBy(sample,r=>r.outcome)).map(([k,v])=>[k,v.length])),Math.min(...gaps),Math.max(...gaps),sample[0])
}
