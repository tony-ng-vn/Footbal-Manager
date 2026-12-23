import { Session } from 'node:inspector/promises'
import { PerformanceObserver } from 'node:perf_hooks'
import { writeFileSync } from 'node:fs'
import { match, reference } from '../../../src/eleven/match.ts'
const dir = 'artifacts/foundation/'
const engine = new Session()
engine.connect()
let gc = []
const obs = new PerformanceObserver((list) => gc.push(...list.getEntries().map((x) => x.duration)))
obs.observe({ entryTypes: ['gc'] })
const run = (seconds) => {
  let touches = 0,
    frames = 0
  const start = performance.now()
  for (const row of match(reference(83167), { seconds })) {
    frames++
    touches += row.events.length
  }
  return { ms: performance.now() - start, touches, frames }
}
run(10)
const wait = () => new Promise((r) => setImmediate(r))
await wait()
await wait()
gc = []
let start = process.memoryUsage()
const result = run(300)
await wait()
await wait()
const end = process.memoryUsage()
console.log({
  result,
  start,
  end,
  collections: gc.length,
  gcMs: gc.reduce((a, b) => a + b, 0),
  maxMs: Math.max(...gc),
})
obs.disconnect()
await engine.post('Profiler.enable')
await engine.post('Profiler.setSamplingInterval', { interval: 500 })
await engine.post('Profiler.start')
run(180)
const { profile } = await engine.post('Profiler.stop')
writeFileSync(dir + 'simulation.cpuprofile', JSON.stringify(profile))
const parent = new Map(),
  frames = new Map(profile.nodes.map((n) => [n.id, n.callFrame]))
for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id)
const categories = {},
  leaves = {}
for (const id of profile.samples) {
  const top = frames.get(id)
  const key = top.url.split('/').pop() + ':' + top.functionName
  leaves[key] = (leaves[key] ?? 0) + 1
  let bucket = 'other'
  for (let k = id; k; k = parent.get(k)) {
    const { functionName: f, url } = frames.get(k)
    if (f === '(garbage collector)') {
      bucket = 'gc'
      break
    }
    if (f === 'collide') {
      bucket = 'body collisions'
      break
    }
    if (f === 'stepBall') {
      bucket = 'ball integration and contacts'
      break
    }
    if (url.endsWith('small-match/movement.ts')) {
      bucket = 'motor'
      break
    }
    if (url.endsWith('small-match/ankle.ts')) {
      bucket = 'ankle'
      break
    }
    if (/(player|decisions|coaching|offers|sight|gaze)\.ts$/.test(url)) {
      bucket = 'decision and observation'
      break
    }
  }
  categories[bucket] = (categories[bucket] ?? 0) + 1
}
console.log(
  profile.samples.length,
  categories,
  Object.entries(leaves)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12),
)
await engine.post('HeapProfiler.enable')
await engine.post('HeapProfiler.startSampling', {
  samplingInterval: 65536,
  includeObjectsCollectedByMajorGC: true,
  includeObjectsCollectedByMinorGC: true,
})
run(90)
const heap = (await engine.post('HeapProfiler.stopSampling')).profile
const alloc = {}
function visit(n) {
  const key = n.callFrame.url.split('/').pop() + ':' + n.callFrame.functionName
  alloc[key] = (alloc[key] ?? 0) + n.selfSize
  n.children.forEach(visit)
}
visit(heap.head)
console.log(
  'Sampled allocation estimates',
  Object.entries(alloc)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12),
)
engine.disconnect()
