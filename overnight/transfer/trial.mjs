import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {readArchive,record}=await import(new URL('observe.mjs',root))
const {query,evaluate}=await import(new URL('probe.mjs',root))
const t=await record(2201,'base',15,15,readArchive(process.env.O+'/original.json.gz'))
const q=query(t,t.hits[4],t.hits[5])
const doc={audit:t.audit,offer:q.cmd,a:q.a,b:q.b,rows:evaluate(t,[q])}
writeFileSync(process.env.O+'/trial1.json',JSON.stringify(doc,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify(doc.rows,null,1))
