import {traceData,variant,hashes,plain,tapped,trace,D} from './trace.mjs'
import {sha,DT,rng,length,sub} from '../lab.mjs'
import assert from 'node:assert/strict'
const fixture=traceData('burst-starts').saved.find(s=>s.source==='stock'&&s.step===1160)
const first=+process.argv[3],n=+process.argv[4]
assert(first===9866550&&n<=32)
const cases=[]
let detail
const json=x=>JSON.parse(JSON.stringify(x,(_,v)=>v instanceof Set||v instanceof Map?[...v]:v))
for(let seed=first;seed<first+n;seed++){
  const R=rng(seed),S=()=>R()*2-1
  const args=structuredClone(fixture.inputs)
  args[3].spent=new Set(args[3].spent)
  args[3].ankles=new Map(args[3].ankles)
  for(let i=5;i<8;i++)if(args[i]===null)args[i]=undefined
  assert.equal(sha(args),fixture.inputHash)
  const b=args[0],feet=args[3],players=args[1]
  b.position.x+=.0016*S();b.position.y+=.0016*S()
  b.velocity.x+=.3*S();b.velocity.y+=.3*S()
  b.spin.z+=3*S()
  const nearest=Math.min(...feet.start.map(f=>Math.hypot(b.position.x-f.x,b.position.y-f.y)-D))
  for(let i=0;i<players.length;i++)if(['home-10','away-8'].includes(players[i].id)) {
    feet.end[i].x+=DT*.3*S();feet.end[i].y+=DT*.3*S()
  }
  let result,err,observed,readError
  try {result=plain(...structuredClone(args))} catch(e) {err=e.message}
  const record=trace(1160,{subdivisions:8})
  try {observed=record.trace.run(1160,tapped,...structuredClone(args))}catch(e){readError=e.message}
  assert.equal(err,readError)
  if(err)assert.equal(err,'Boot contact did not converge within the physics step')
  else assert.deepEqual(result,observed)
  const summary=record.summary()
  const row={seed,entry:sha(args),nearest,err,raw:summary.all.raw,groups:summary.groups,afterGap:summary.support.sameStepAfterGap,open:summary.support.open,
    noRoot:summary.support.noPhysicalRoot,dupes:summary.support.duplicates,errors:summary.errors,
    hash:result&&sha(result)}
  cases.push(row)
  if(!detail||(!detail.err&&err)||(!detail.err&&row.groups>detail.groups))detail={...row,inputs:json(args),trace:record.groups}
}
const result={variant,hashes,first,n,failures:cases.filter(x=>x.err).map(d=>d.seed),max:Math.max(...cases.map(c=>c.groups)),
  minGap:Math.min(...cases.map(c=>c.nearest)),open:cases.reduce((s,c)=>s+c.open,0),unreached:cases.reduce((s,c)=>s+c.noRoot,0)}
console.error(JSON.stringify(result))
console.log(JSON.stringify({...result,cases,detail}))
if(result.failures.length)process.exitCode=1
