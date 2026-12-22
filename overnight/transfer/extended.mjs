import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {record,refs,readArchive,hash}=await import(new URL('observe.mjs',root))
const {select,score}=await import(new URL('selection.mjs',root))
const archive=readArchive(process.env.O+'/original.json.gz')
const first=JSON.parse(readFileSync(process.env.O+'/trial5.json'))
for(const seed of process.argv.slice(2).map(Number)){
 assert(refs.some(r=>r.seed===seed))
 const t=await record(seed,'base',300,34,archive)
 const rows=score(t,select(t))
 assert.equal(hash(rows),hash(first.rows.filter(r=>r.seed===seed)))
 const data={...t.audit,openingResults:hash(rows)}
 writeFileSync((process.env.TRANSFER_PREFIX_OUTPUT??process.env.O+'/checks')+'/original-'+seed+'.json',JSON.stringify(data,null,2)+'\n',{flag:'wx'})
 console.log(seed,t.audit.samples,t.audit.turns,t.events.length,rows.length,data.hash300)
}
