// Do not search for new opportunities. Recreate each already selected opening
// from kickoff up through the proof-of-follow-up frame, including both arms.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const C=fileURLToPath(new URL('.',import.meta.url)), P=C+'scorer/research/phase1/validation', K=P+'/causal-cover'
const {record,read}=await import(K+'/game.ts')
const {fixtures,version}=await import(K+'/study.ts')
const {branch,followUp}=await import(K+'/free.ts')
const {timeline}=await import(P+'/danger.ts')
const load=name=>JSON.parse(readFileSync(C+name+'.json'))
const plain=x=>JSON.parse(JSON.stringify(x))
const save=(name,x)=>writeFileSync(C+'verified/'+name+'.json',JSON.stringify(x,null,2)+'\n',{flag:'wx'})
mkdirSync(C+'verified',{recursive:true})
const affected=load('timing-audit').out
const change=[],expected=[],evidence=[]
let pairs=0
for(const split of ['compact','advanced']){
 const games=load(split),frozen=load(split+'-free')
 const checked=[]
 for(const [n,{f,key,input}] of fixtures(split).entries()){
  const old=frozen[n],row=games.rows[n]
  assert.equal(key,old.key)
  assert.equal(input,old.input)
  assert.equal(row.digest,old.digest)
  const first=row.responses.find(i=>i.rank===1&&i.initial>5&&i.initial<=23&&i.confirmed?.start<i.end&&i.confirmed.incoming.swing===0)
  assert.equal(!!first,!!old.details)
  if(!first){checked.push({key,input,frozenDigest:old.digest,details:null});continue}
  const tick=first.confirmed.start,id=first.id
  const {last}=followUp(first.loss,1200),tape=record(f,last)
  const index=tape.frames[tick].players.findIndex(p=>p.id===id)
  const view=read(tape,index,tick).beliefs[tick]
  const loss=timeline(tape.events,last).losses.find(l=>l.gain.time===first.loss&&l.gain.player===first.winner)
  assert(loss)
  const details=[]
  for(const original of old.details){
   const arm=original.arm
   const current=plain(branch(tape,loss,index,view,arm))
   const a=original.alternative.entry,b=current.alternative.entry
   assert.equal(current.prefix,first.confirmed.prefix)
   assert.equal(current.view,first.confirmed.view)
   assert.equal(current.last,last)
   assert(current.last>=original.last&&current.last-original.last<=1)
   assert(current.actual.lastLive/20<=first.loss+3)
   assert(current.alternative.lastLive/20<=first.loss+3)
   assert(last/20>=first.loss+3||last===1200)
   const needed=affected.find(i=>i.key===key&&i.arm===arm&&i.runner===id)
   const corrected=structuredClone(original)
   corrected.last=last
   if(needed){
    expected.push({key,id,arm})
    assert.equal(a.status,'censored')
    corrected.alternative.entry.status='miss'
    assert.equal(b.status,'miss')
    change.push({key,id,arm,before:a.status,after:b.status,end:first.loss+3,oldLast:original.last,last})
   }
   assert.deepEqual(current,corrected)
   details.push(current)
   pairs++
  }
  evidence.push({key,id,tick,last})
  checked.push({key,input,frozenDigest:old.digest,clipDigest:tape.digest,details})
  console.error('verified',key,id,tick,last)
 }
 save(split+'-free',checked)
}
assert.equal(pairs,22)
assert.equal(change.length,affected.length)
assert.equal(change.length,7)
save('clock-audit',{version,checked:evidence,pairedAlternatives:pairs,changedLabels:change,otherChangesExcludingFinalFrame:0})
console.log(JSON.stringify({version,pairedAlternatives:pairs,changedLabels:change.length,otherChangesExcludingFinalFrame:0}))
