import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const {negative} = JSON.parse(readFileSync(new URL('../../intent/run-review/audit.json',import.meta.url)))
const {normal,blind} = negative
const fake=structuredClone(blind)
for(const row of fake.data) if(row.tick>=fake.cue) row.action='press'
const report={}
for(const [key,arm] of Object.entries({normal,blind,fake})){
 const e=arm.entry
 const hit=arm.data.find(r=>r.tick>=arm.cue&&r.tick<=arm.cue+2&&['press','cover','chase'].includes(r.action))
 const revised=arm.data.find(r=>r.tick>=arm.cue&&r.tick<=arm.cue+2&&
   Math.hypot(r.target.x-blind.data[1].target.x,r.target.y-blind.data[1].target.y)>.1)
 const assisted=e.entered!==null&&e.gainMetres>0&&e.seconds-normal.entry.seconds<=.2+1e-9
 report[key]={assisted,label:hit?.tick??null,retarget:revised?.tick??null,passed:assisted&&!!hit}
}
console.log(JSON.stringify(report,null,2))
assert.equal(report.normal.passed,true)
assert.equal(report.blind.passed,false)
assert.equal(report.fake.passed,false,'A new label on the old support request fooled the test')
