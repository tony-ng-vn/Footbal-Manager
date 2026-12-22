// Supplemental warm timing after the predeclared cold-prefix comparison.
// Run from the assigned checkout, reading the archived fa0d8af source only.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const group = process.argv[2]
assert(['validate', 'final'].includes(group))
const base = await import(new URL('./stock/src/eleven/match.ts', import.meta.url))
const candidate = await import(pathToFileURL(resolve('src/eleven/match.ts')))
const evidence = version => JSON.parse(readFileSync(new URL('./' + version + '-' + group + '.json', import.meta.url)))
const saved = { base: evidence('base'), candidate: evidence('candidate') }
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
function play(version, index) {
  const impl = version === 'base' ? base : candidate
  const result = saved[version][index]
  assert.equal(saved.base[index].initialHash, saved.candidate[index].initialHash)
  const fixture = impl.reference(result.seed)
  fixture.homeDirection = result.homeDirection
  fixture.teams[1].plan.press = result.press
  const events=[], changes=[]
  let final, frames=0
  const cpu = process.cpuUsage(), start = performance.now()
  for (const sample of impl.match(fixture, { seconds: 15 })) {
    final = sample.frame
    frames++
    events.push(...sample.events)
    changes.push(...sample.changes)
  }
  const wall = performance.now() - start, used = process.cpuUsage(cpu)
  assert.equal(frames, result.frames)
  assert.equal(hash(events), result.eventHash)
  assert.equal(hash(changes), result.changeHash)
  assert.equal(hash(final), result.finalHash)
  return { seed:result.seed, cpu:(used.user+used.system)/1000, wall }
}
const warmup = [play('base', 0), play('candidate', 0), play('candidate', 3), play('base', 3)]
const rows = []
for(let pass=0;pass<4;pass++) for(let i=0;i<4;i++){
  const order = pass === 0 || pass === 3 ? i % 2 : 1 - i % 2
  const pair = order ? { candidate:play('candidate', i), base:play('base', i) }
    : { base:play('base', i), candidate:play('candidate', i) }
  rows.push({ pass, order, ...pair })
}
const sum = key => rows.reduce((n,p) => n+p[key].cpu, 0)
const ratios = rows.map(p=>p.candidate.cpu/p.base.cpu).sort((a,b)=>a-b)
console.log(JSON.stringify({ group, baseCpuMs:sum('base'), candidateCpuMs:sum('candidate'), ratio:sum('candidate')/sum('base'),
  medianPairRatio:(ratios[7]+ratios[8])/2, warmup, rows }, null, 2))
