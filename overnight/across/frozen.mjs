import {source,dir,verify,proof,store} from './record.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const {panel}=await source('starts')
const {variants}=await source('policy')
const {evaluate,save}=await source('study')
const {files,evidence,groups}=JSON.parse(readFileSync(dir+'/freeze.json'))
for(const [base,dict] of [['',files],[dir+'/',evidence]])for(const [file,hash] of Object.entries(dict))
 assert.equal(createHash('sha256').update(readFileSync(base+file)).digest('hex'),hash,file)
const names=process.argv.slice(2).filter(x=>x!=='--verify')
assert.ok(names.length)
for(const name of names){
 assert.ok(groups.includes(name))
 const inputs=panel(name)
 const details=[]
 let steps=0,applied=0,rejected=0,overlap=0
 const result=evaluate(inputs,variants('selected'),(row,records)=>{
  for(const [arm,rec] of Object.entries(records)){
   const r=proof(rec,row.results[arm])
   steps+=r.steps
   applied+=r.events.length
   rejected+=r.rejected.length
   overlap+=Number(r.startGapMm<0)
   details.push({key:row.key,side:row.side,arm,...r})
  }
 })
 save(dir+'/'+name,result,verify)
 store(name+'-events.jsonl.gz',details)
 console.log(name,'verified',details.length,'paths',steps,'steps',applied,'impulses',rejected,'rejected',overlap,'initial overlaps')
}
