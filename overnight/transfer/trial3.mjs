import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {readArchive,record}=await import(new URL('observe.mjs',root))
const {examples}=await import(new URL('challenges.mjs',root))
const {envelope}=await import(new URL('bound.mjs',root))
const t=await record(2201,'base',15,15,readArchive(process.env.O+'/original.json.gz'))
const rows=[]
for (const clock of ['motor','native']) for (const q of examples(t)) {
 const row=envelope(t,q,{clock})
 rows.push(row)
 console.log(row.actor,clock,row.minimum,row.freeMinimum,row.inconclusive,row.shiftMax)
}
writeFileSync(process.env.O+'/trial3.json',JSON.stringify(rows,null,2)+'\n',{flag:'wx'})
