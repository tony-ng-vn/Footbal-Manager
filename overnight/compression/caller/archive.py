from pathlib import Path
p=Path(__file__).parent
s=(p/'live.mjs').read_text()
s="""import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const archive=[]
"""+s
s=s.replace('  return originalRun(k,solve,...args)','''  if(k<cut)return originalRun(k,solve,...args)
  const before=structuredClone(args.slice(0,8))
  const result=originalRun(k,solve,...args)
  archive.push({step:k,inputHash:sha(before),inputs:before,outputHash:sha(result),result:structuredClone(result)})
  return result''')
s=s[:s.index("console.error('summary'")]+"""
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
"""
(p/'archive.mjs').write_text(s)
