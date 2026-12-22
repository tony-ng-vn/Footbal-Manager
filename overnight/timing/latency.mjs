// Secondary analysis of already frozen starts. No sources, policies, or original results are replaced.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const dir = pathToFileURL(process.cwd()+'/research/phase1/timing/')
const { run } = await import(new URL('trial.mjs',dir))
const { timing } = await import(new URL('policy.mjs',dir))
const { starts } = await import(new URL('starts.mjs',dir))
const { score } = await import(new URL('score.mjs',dir))
const { readGroup } = await import(new URL('gate.mjs',dir))
const out = process.env.O, group=process.argv[2]
assert.ok(['final','broad'].includes(group))
const hash = a=>createHash('sha256').update(JSON.stringify(a)).digest('hex')
const saved=readGroup(out+'/frozen',group).rows
function earlyBlank(side) {
  const decide=timing(side)
  let count=0
  return ({self,sighting})=>decide({self,sighting:count++<4 ? null : sighting})
}
const rows=[]
let sameCurrent=0, requestChange=0, sameEvidence=0
for(const {key,start} of starts(group)) for(const side of ['Right','Left']){
  const input={...start,side}
  const record=saved[rows.length]
  const stride=run({...input,delay:0},'stride')
  const fixed=run({...input,delay:0},'fixed')
  const physical = {stride:hash(stride.trial),fixed:hash(fixed.trial)}
  const row={key,side}
  let normal
  for(const [label,delay] of [['clear',0],['delay2',2],['delay4',4],['delay6',6],['earlyBlank',0]]){
    const s={...input,delay}, blank=label==='earlyBlank'
    if (!blank && delay) for(const arm of ['stride','fixed']) {
      assert.equal(hash(run(s,arm).trial),physical[arm])
    }
    const r=run(s,'chosen',blank ? earlyBlank : timing), c=score(r,stride.trial)
    if (!blank && delay===start.delay){
      assert.equal(JSON.stringify(c),JSON.stringify(record.chosen))
      sameEvidence++
    }
    if (label==='clear') normal=r
    const first=Math.min(r.trial.hits[0]?.k??240,normal.trial.hits[0]?.k??240)
    for(let i=0;i<=first;i++) assert.deepEqual(r.trial.frames[i].ball,normal.trial.frames[i].ball)
    if(blank && normal.exit.tick>=4){
      assert.deepEqual(normal.observations[4],r.observations[4])
      assert.ok(r.observations[4].sighting)
      assert.equal(r.decisions[4].reason,'one position')
      sameCurrent++
      if(normal.decisions[4].choice==='go' && r.decisions[4].choice==='wait') requestChange++
    }
    row[label]={tick:c.exit.tick,reason:c.exit.reason,go:c.went,credit:c.credit,sustained:c.sustained,unsupported:!!(c.launched&&c.first&&!c.support.rig?.through)}
  }
  rows.push(row)
}
const table={}
for(const label of ['clear','delay2','delay4','delay6','earlyBlank']){
  const count=f=>rows.filter(r=>f(r[label],r.clear)).length
  table[label]={go:count(a=>a.go),decline:count(a=>!a.go),credit:count(a=>a.credit),sustained:count(a=>a.sustained),
   failed:count(a=>a.go&&!a.credit),unsupported:count(a=>a.unsupported),
   gains:count((a,b)=>a.credit&&!b.credit),losses:count((a,b)=>!a.credit&&b.credit),
   changedGoOrTime:count((a,b)=>a.go!==b.go||(a.go&&a.tick!==b.tick))}
}
const result={group,n:rows.length,sameCurrent,requestChange,sameEvidence,table}
writeFileSync(out+'/latency-'+group+'.jsonl.gz',gzipSync(rows.map(r=>JSON.stringify(r)).join('\n')+'\n'))
console.log(JSON.stringify(result,null,2))
