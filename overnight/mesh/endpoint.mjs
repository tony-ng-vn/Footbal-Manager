// Check exact membership in a saved sampled step, without changing its mesh test.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const base=pathToFileURL(process.cwd()+'/'+process.env.T+'/')
const read=s=>JSON.parse(readFileSync(process.env.M+'/'+s+'.json'))
const {record,hash}=await import(new URL('../transfer/observe.mjs',base))
const {unpack}=await import(new URL('../transfer/receipt.mjs',base))
const {select}=await import(new URL('../transfer/selection.mjs',base))
const {examples}=await import(new URL('../transfer/challenges.mjs',base))
const {reactive}=await import(new URL('../later/branch.mjs',base))
const {redact}=await import(new URL('../later/cuts.mjs',base))
const {sampler}=await import(new URL('skin.mjs',base))
const {support}=await import(new URL('../later/markers.mjs',base))
const rows=[]
for(const name of ['plans','pressure']) {
  const r=read(name),diag=read(name+'-diagnostic')
  const {risk,otherRisksInSegment}=r.strict
  const {k,f,time,ids,hit}=diag.first
  const c=r.coverage
  assert.equal(f,1)
  assert.equal(time,(k+f)/120)
  assert.equal(r.input.parts,1)
  assert.equal(r.input.pad,0)
  assert(!risk.join && !otherRisksInSegment.length && c.leastRoot.excess>0)
  assert.deepEqual(ids,risk.ids)
  const slot=c.timeline.findIndex(v=>v[0]===k && v[1]===0 && v[2]===1 && !v[3])
  assert(slot>=risk.segment)
  // For a later segment the aggregate table must independently show
  // that only this one pair ever failed a whole-body box in this case.
  if(slot>risk.segment) {
    assert.equal(c.near.length,1)
    assert.deepEqual(c.near[0].ids,ids)
  }
  const range=c.timeline.slice(risk.segment,slot+1)
  assert(range.every(v=>v[4]===231))
  assert(time<=r.conditional.end.at && time<=diag.until)
  const t=r.seed===2201?unpack(readFileSync(process.env.MESH_RECEIPT)):await record(r.seed,r.variant,34)
  const q=t.seed===2201?examples(t)[2]:select(t).find(e=>['open','middle','closing'].includes(e.r.label)).q
  const x=redact(t,q)
  assert.equal(hash(x),r.hash)
  assert.equal(diag.hash,r.hash)
  const skin=sampler({verify:true})
  let direct
  const {audit}=await reactive(x,{read(s,a,b) {
    if(s.k<k)return false
    assert.equal(s.k,k)
    assert.equal(s.lo,0)
    assert.equal(s.hi,1)
    const faces=ids.map((_,j)=>j===hit.from?hit.edgeFace:hit.intoFace)
    const pair=ids.map((id,j)=>{
      const i=x.ids.indexOf(id)
      const ref=j===hit.from?diag.first.edge:diag.first.target
      const state=skin.pose(a[i],b[i],s.hi)
      const face=skin.triangle(state,faces[j])
      assert.deepEqual(face.indices,ref.ids)
      assert.deepEqual(face.joints,ref.joints)
      const {striking:left,other:right}=support(a[i],b[i],0)
      assert.deepEqual({id,left,right},diag.first.support[j])
      return face
    })
    const edge=pair[hit.from].points
    assert.deepEqual([edge[hit.edge],edge[(hit.edge+1)%3]],hit.segment)
    assert.deepEqual(pair[1-hit.from].points,hit.triangle)
    assert.deepEqual(s.end,diag.first.ball)
    direct={k,fraction:f,time,ids,faces,pair,ball:s.end}
    return true
  },result(){}})
  assert.deepEqual(audit,diag.audit)
  assert.equal(skin.stats.checked,2*c.vertices)
  assert.equal(skin.stats.maxDifference,0)
  const measure={name,hash:r.hash,from:risk.from,to:time,widthMs:1000*(time-risk.from),direct,audit,
    segment:slot,intervals:range,interveningOtherPairs:0,leastRootExcess:c.leastRoot.excess,
    support:diag.first.support,vertexCheck:skin.stats}
  rows.push(measure)
  console.log(name,risk.from,time,measure.widthMs,range,skin.stats)
}
writeFileSync(process.env.M+'/endpoints.json',JSON.stringify(rows,null,2)+'\n',{flag:'wx'})
