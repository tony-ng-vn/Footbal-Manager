import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const file=n=>join(process.env.K,n+'.json')
const load=n=>JSON.parse(readFileSync(file(n)))
const fs=['incident','sight','earlier','validation']
const rows=()=>fs.map(n=>[n,load(n)])
const before=file('before-temporary')
if(process.argv[2]==='before')writeFileSync(before,JSON.stringify(rows()))
else{
  const original=load('before-temporary')
  const now=rows()
  const notes=[]
  for(let i=0;i<original.length;i++){
    const [name,A]=original[i],B=now[i][1]
    if(name==='earlier')for(const [j,row] of A.standalone.entries()){
      if(row.kind!=='horizon')continue
      const aft=B.standalone[j]
      assert.ok(aft.t-aft.start<=2&&aft.t-aft.start>1.9916)
      notes.push({start:row.start,before:row.t,after:aft.t})
      A.standalone[j]=aft
    }
    if(name==='validation'){
      const row=A.previous.free,aft=B.previous.free
      const start=A.previous.actor.event.time
      assert.equal(row.event.kind,'horizon')
      assert.equal(aft.event.kind,'horizon')
      assert.ok(aft.time-start<=2&&aft.time-start>1.9916)
      notes.push({start,before:row.time,after:aft.time})
      A.previous.free=aft
    }
    assert.deepEqual(A,B)
  }
  assert.equal(notes.length,3)
  writeFileSync(file('horizon'),JSON.stringify({notes,otherwiseIdentical:true})+'\n')
  console.log(notes)
}
