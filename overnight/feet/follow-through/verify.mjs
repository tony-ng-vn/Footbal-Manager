import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const here = name=>new URL(name,import.meta.url)
const root = pathToFileURL(process.cwd()+'/')
const source = name=>new URL('research/phase1/feet/'+name+'.mjs',root)
const read = name=>readFileSync(here(name),'utf8')
const hash = bytes=>createHash('sha256').update(bytes).digest('hex')
const same = (a,b)=>assert.equal(hash(JSON.stringify(a)),hash(JSON.stringify(b)))
console.log(process.version, process.platform, process.arch)
const originals=read('frozen.sha256').trim().split('\n')
for(const line of originals){
  const [expected,name]=line.split('  ')
  assert.equal(hash(readFileSync(name)),expected,name)
}
console.log(originals.length,'frozen file digests match')
const {stock}=await import(source('baseline'))
same({stationary:stock(false),moving:stock(true)},JSON.parse(read('../baseline.json')))
console.log('Stock baseline unchanged')
const {pairs,selected}=await import(source('run'))
const {capture,inspection}=await import(source('export'))
const archive = JSON.parse(gunzipSync(readFileSync(here('traces.json.gz'))))
same(capture(),archive)
assert.equal(hash(inspection(archive)),hash(read('inspection.html')))
for(const side of ['Right','Left']){
  const [head,...rows]=read(side+'.csv').trim().split('\n')
  assert.equal(rows.length,242)
  assert.ok(rows.every(r=>r.split(',').length===head.split(',').length))
  const events=rows.filter(r=>r.endsWith('toe'))
  assert.equal(events.length,1)
  const fields=events[0].split(','), m=archive.sides[side].cases.reference.metrics
  assert.equal(+fields[1],m.time)
  assert.ok(Math.abs(+fields[3]-m.rootSpeed)<.000051)
}
console.log('All full traces, regenerated HTML, side CSVs and actual root velocity agree')
const diagnostics=JSON.parse(read('diagnostics.json'))
let trials=0,checks=0
for(const group of ['dev','challenge','validation','fresh']){
  const cpu=process.cpuUsage(), wall=performance.now()
  const saved=JSON.parse(read(group+'.json')), rerun=pairs(group,selected,true)
  same(rerun,saved)
  const elapsed=process.cpuUsage(cpu)
  const {n,repeats,sameMetrics,checked,mismatches}=rerun
  assert.equal(repeats,checked)
  assert.equal(sameMetrics,checked)
  assert.equal(mismatches.length,0)
  trials+=n; checks+=checked
  const {rows}=diagnostics[group]
  const delivered=rows.filter(r=>r.qualifies&&r.launched)
  const stable=delivered.filter(r=>r.rig.through&&r.rig.sustained)
  const identical=stable.filter(r=>r.nominalResidualMm===0&&r.plantLagMs===0&&r.plantShiftMm===0)
  const underWarnings=identical.filter(r=>!r.overSpeed&&r.peakBrake<=130)
  console.log(group,JSON.stringify({n,repeats,sameMetrics,wall_s:(performance.now()-wall)/1000,cpu_s:(elapsed.user+elapsed.system)/1e6,
    delivered:delivered.length,sustained:stable.length,sameReplantAndReturn:identical.length,alsoUnderWarnings:underWarnings.length}))
}
console.log(trials,'side-specific runs,',checks,'replayed arm traces, scores, controls and summaries identical')
