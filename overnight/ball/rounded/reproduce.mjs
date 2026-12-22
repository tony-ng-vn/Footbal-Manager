// Run from the worktree with one complete patch installed.
// The default is the combined research patch. No module hooks are needed.
import {readFileSync} from 'node:fs'
import {hash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {stepBall}=await import(pathToFileURL('src/small-match/rules/contact.ts').href)
const {yieldToBall}=await import(pathToFileURL('src/small-match/ankle.ts').href)
const model=process.argv[2]??'unified'
const digest=x=>hash('sha256',JSON.stringify(x,(_,v)=>v instanceof Set||v instanceof Map?[...v]:v))
const data=JSON.parse(readFileSync(new URL('witnesses.json',import.meta.url)))
for(const {key,step,inputs,inputHash,shots} of data){
 const f=inputs[3]
 f.spent=new Set(f.spent);f.ankles=new Map(f.ankles)
 for(let i=5;i<inputs.length;i++)if(inputs[i]===null)inputs[i]=undefined
 assert.equal(digest(inputs),inputHash)
 const r=stepBall(...inputs)
 const shot=shots.find(t=>t.name===model)
 assert.equal(digest(r),shot.outHash)
 yieldToBall(f.ankles,f.end,r.ball,inputs[6])
 assert.deepEqual(f.end,shot.steps[0].feet)
 assert.deepEqual([...f.ankles],shot.steps[0].ankles)
 console.log(key,step,'contacts',r.contacts.map(c=>[inputs[1][c.index].id,c.fraction,c.kind]),'stored gap and load',shot.open,'end gap mm',1000*shot.minRetained)
}
