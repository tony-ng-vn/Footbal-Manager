import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const archive=[]
import assert from 'node:assert/strict'
import {version,model,sha,DT,length} from '../lab.mjs'
import {trace,traceData,variant,hashes,natural,watched,impulses} from './trace.mjs'
const [,,,mode,tag,parts='32']=process.argv
const history=mode==='history'
assert(history||mode==='live'||mode==='plain')
const seed=history?83167:+tag,cut=history?1158:0
const seconds=history?10.25:12
if(!history)assert([9866400,9866401,9866900,9866901,9866950,9866951].includes(seed))
const config=()=>{
  const f=natural.reference(seed)
  if(!history){
    f.homeDirection=seed>=9866900||seed%2?-1:1
    if(seed%2===1)f.teams.reverse()
    if(seed>=9866900) {
      // Exchange two outfield ability profiles without changing role requirements.
      const players=f.teams[0].roster
      for(const key of ['peripheral','lead']) [players[2][key],players[9][key]]=[players[9][key],players[2][key]]
    }
  }
  return f
}
const fixture=config()
const info={variant,hashes,version,mode,tag,seed,cut,seconds,direction:fixture.homeDirection,
  teams:fixture.teams.map(t=>t.short),swapProfiles:seed>=9866900,config:sha(fixture)}
function finite(x) {
  if(typeof x==='number')return Number.isFinite(x)
  return !x||typeof x!=='object'||Object.values(x).every(finite)
}
if(mode==='plain'){
  const samples=[...natural.match(fixture,{seconds})]
  assert(finite(samples))
  console.log(JSON.stringify({...info,sampleHash:sha(samples),events:sha(samples.flatMap(s=>s.events))}))
  process.exit(0)
}
const tape=new Map()
if(history&&tag==='r9') {
  const groups=traceData('height-free-r9-83167').groups.filter(g=>g.step<cut)
  for(const g of groups)tape.set(g.step,g)
  assert.equal(tape.size,11)
  info.recordingHash=sha(groups)
}
const meter=trace(cut,{tape,inspect:history?[1152,1158,1160,1161]:[0],subdivisions:+parts})
const originalRun=meter.trace.run
let nextInput
meter.trace.run=(k,solve,...args)=>{
  if(k===1176&&history)nextInput=sha(args.slice(0,8))
  if(k<cut)return originalRun(k,solve,...args)
  const before=structuredClone(args.slice(0,8))
  const result=originalRun(k,solve,...args)
  archive.push({step:k,inputHash:sha(before),inputs:before,outputHash:sha(result),result:structuredClone(result)})
  return result
}
const samples=[...watched.match(fixture,{seconds})]
info.input1176=nextInput
assert(samples.every(s=>s.frame.players.length===22))
assert(finite(samples))
const events=samples.flatMap(s=>s.events)
const hits=events.filter(e=>impulses(e)&&e.time>=cut*DT-1e-12)
const summary=meter.summary()
const report={...info,subdivisions:+parts,samples:samples.length,preHash:sha(samples.filter(s=>s.frame.tick*6<=cut)),
  sampleHash:sha(samples),events:sha(events),totalEvents:events.length,matchHits:hits.length,summary}
assert.equal(hits.length,meter.contacts.length)
assert(finite(meter.groups))
if(history){
  const expected=traceData('height-'+tag+'-stock')
  const earlier=traceData('burst-starts').saved.filter(s=>s.source===tag)
  console.error('prefix',report.preHash,'entry',summary.starts[cut],'matched',report.preHash===expected.preHash,summary.starts[cut]===expected.input)
  assert.equal(report.preHash,expected.preHash)
  assert.equal(summary.starts[cut],expected.input)
  report.entryMatches=earlier.map(s=>[s.step,summary.starts[s.step]===s.inputHash])
  if(variant==='reference'){
    assert.equal(expected.groups.length,meter.groups.length)
    for(const [i,row] of meter.groups.entries()){
      const g=expected.groups[i]
      assert.equal(row.step,g.step)
      assert.equal(row.u,g.u)
      assert.equal(sha(row.incident.velocity),sha(g.incoming))
      assert.equal(sha(Object.values(row.b.velocity).map(Math.fround)),sha(Object.values(g.outgoing)))
      assert.equal(sha(Object.values(row.b.spin).map(Math.fround)),sha(Object.values(g.spinOut)))
      assert.deepEqual(row.loads.map(x=>x.id).sort(),g.loads.map(x=>x.id).sort())
    }
    report.matchedLedger=expected.groups.length
  }
}

assert(history)
const name=tag+'-'+variant
const old=JSON.parse(readFileSync(new URL('./dev-'+name+'.json',import.meta.url)))
for(const key of ['sampleHash','events','preHash','config','input1176'])assert.equal(report[key],old[key],key)
for(const key of ['starts','all','peak','stepHash','groupHash','support','finiteSteps'])assert.deepEqual(summary[key],old.summary[key],key)
assert.equal(archive.length,72)
assert.equal(archive[0].step,1158)
assert.equal(archive.at(-1).step,1229)
for(const row of archive)assert.equal(sha(row.result.ball),meter.steps[row.step-cut].hash)
const frames=samples.filter(s=>s.frame.tick*6>=cut)
assert.equal(frames.length,13)
const content={description:'Stock sweep and full 600 ms of inputs and outputs. Revive inputs[3].spent as Set and inputs[3].ankles as Map and null optional trailing args as undefined. Referee callback is external to the input. No intervening contact transformations.',report,frames,archive,groups:meter.groups}
const text=JSON.stringify(content,(_,v)=>v instanceof Map||v instanceof Set?[...v]:v)
writeFileSync(new URL('./paths/'+name+'.json.gz',import.meta.url),gzipSync(text,{level:4}))
console.log(JSON.stringify({name,steps:archive.length,frames:frames.length,summaryHash:sha(summary),pathHash:sha(archive),archiveSHA256:sha(text),sampleHash:report.sampleHash,groupHash:summary.groupHash,raw:summary.all.raw,peak:summary.peak.raw,matched32:true}))
