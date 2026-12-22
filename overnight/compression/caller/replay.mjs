// Independent of the match observer. Read only the saved 72 inputs and call the public stepBall.
import {pathToFileURL} from 'node:url'
import {hash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const {stepBall}=await import(pathToFileURL('src/small-match/rules/contact.ts'))
const digest=v=>hash('sha256',typeof v==='string'?v:JSON.stringify(v,(_,x)=>x instanceof Map||x instanceof Set?[...x]:x))
for(const name of process.argv.slice(2)){
 const p=new URL('./paths/'+name,import.meta.url)
 const raw=gunzipSync(readFileSync(p.pathname+'.json.gz')).toString()
 const {report,archive,frames,groups}=JSON.parse(raw)
 const meta=JSON.parse(readFileSync(p.pathname+'.meta'))
 assert.equal(digest(raw),meta.archiveSHA256)
 assert.equal(digest(archive),meta.pathHash)
 assert.equal(digest(groups),meta.groupHash)
 const trials=[]
 for(const row of archive) {
   const args=row.inputs,q=args[3]
   q.spent=new Set(q.spent);q.ankles=new Map(q.ankles)
   for(let i=5;i<args.length;i++)if(args[i]===null)args[i]=undefined
   assert.equal(digest(args),row.inputHash)
   const out=stepBall(...args)
   assert.equal(digest(out),row.outputHash,name+' '+row.step)
   assert.equal(digest(out),digest(row.result))
   trials.push({k:row.step,n:out.contacts.length})
 }
 const hits=trials.reduce((sum,t)=>sum+t.n,0)
 assert.equal(hits,report.summary.all.raw)
 assert.equal(trials.length,72)
 console.log(JSON.stringify({name,substeps:trials.length,first:trials[0].k,last:trials.at(-1).k,frames:frames.length,raw:hits,allInputsAndOutputsMatched:true}))
}
