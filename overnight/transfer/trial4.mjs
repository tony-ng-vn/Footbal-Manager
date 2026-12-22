import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {readArchive,record}=await import(new URL('observe.mjs',root))
const {examples,blend}=await import(new URL('challenges.mjs',root))
const {envelope}=await import(new URL('bound.mjs',root))
const t=await record(2201,'base',15,15,readArchive(process.env.O+'/original.json.gz'))
const data=blend(t)
for(const row of data){
 const {options}=row
 if (options.lock!==false) row.bounds=examples(t).slice(0,2).map(q=>envelope(t,q,options))
 console.log(options,row.rows.map(r=>r.stockMarker[2]),row.rows.map(r=>r.outcome),row.bounds?.map(v=>v.minimum.locked))
}
writeFileSync(process.env.O+'/trial4.json',JSON.stringify(data,null,2)+'\n',{flag:'wx'})
