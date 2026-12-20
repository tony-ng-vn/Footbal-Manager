import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, mkdirSync, openSync, renameSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { physicsFingerprint, publish } from '../../../../simulation-engine/batch.ts'
import { passStart } from '../../../../src/pass-scenarios.ts'
import { decisionTicks } from '../../../../src/possession.ts'
import { trainingRuns } from '../../../../src/stopping.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { bounds, separation, trace } from './cadence.ts'

const first = 110000, count = 800
const groups = {
  original: trainingRuns,
  intermediate: [2, 6, 10, 14],
  odd: [1, 3, 5, 7, 9, 11, 13, 15],
}

type Path = ReturnType<typeof trace>
type Result = ReturnType<typeof bounds>
type Cell = Exclude<keyof Result, 'immediate'>

export function assess(paths: Path[]) {
  const earlier = separation(paths)
  function measure(metric: 'received' | 'clean') {
    const score = bounds(paths.map(r => ({ x: r.x, y: r[metric] })))
    if (!earlier.at100) assert.deepEqual(score.sights, score.neither)
    if (!earlier.at50) assert.deepEqual(score.both, score.starts)
    return score
  }
  return { earlier, received: measure('received'), clean: measure('clean') }
}

function summarize(rows: Result[]) {
  const sum = (f: (row: Result) => number) => rows.reduce((n, r) => n + f(r), 0)
  const totals = (key: Cell) => ({
    observable: sum(r => r[key].observable), rescued: sum(r => r[key].rescued), lost: sum(r => r[key].lost),
  })
  function gain(key: Cell, reference: Cell = 'neither') {
    const delta = rows.map(r => r[key].observable - r[reference].observable)
    const index = delta.findIndex(n => n > 0)
    return { extra: delta.reduce((a, b) => a + b, 0), openings: delta.filter(n => n > 0).length,
      first: index < 0 ? null : first + index }
  }
  return {
    immediate: sum(r => r.immediate),
    opening100: sum(r => r.neither.opening), opening50: sum(r => r.starts.opening),
    omniscient100: sum(r => r.neither.omniscient), omniscient50: sum(r => r.starts.omniscient),
    neither: totals('neither'), sights: totals('sights'), starts: totals('starts'), both: totals('both'),
    gain: { sights: gain('sights'), starts: gain('starts'), both: gain('both'), sightsAt50: gain('both', 'starts') },
  }
}

function sweep() {
  assert.equal(TICK_HZ, 20)
  assert.deepEqual(decisionTicks, Array.from({ length: 11 }, (_, i) => i * 2))
  const panels = Object.entries(groups).map(([name, runs]) => ({
    name, runs, scores: [] as ReturnType<typeof assess>[],
  }))
  const runs = panels.flatMap(p => p.runs).sort((a, b) => a - b)
  assert.deepEqual(runs, Array.from({ length: 17 }, (_, i) => i))
  const folder = new URL('../../../../artifacts/stopping/cadence/', import.meta.url)
  mkdirSync(folder, { recursive: true })
  const pending = new URL('traces.' + process.pid + '.tmp', folder)
  const file = openSync(pending, 'w')
  const digest = createHash('sha256')
  const physics = physicsFingerprint()
  const start = performance.now(), cpu = process.cpuUsage()
  let starts = 0, kicks = 0, comparisons = 0
  try {
    for (let seed = first; seed < first + count; seed++) {
      const world = passStart(seed)
      const paths = runs.map(run => trace(world, run))
      for (const [run, path] of paths.entries()) {
        // The sighting at tick r precedes any change in intent at tick r.
        assert.deepEqual(path.x.slice(0, run + 1), paths.at(-1)!.x.slice(0, run + 1))
        starts += path.received.length
        kicks += path.kicks
        comparisons++
      }
      const line = JSON.stringify({ seed, paths }) + '\n'
      writeFileSync(file, line)
      digest.update(line)
      for (const panel of panels) panel.scores.push(assess(panel.runs.map(r => paths[r])))
    }
  } finally {
    closeSync(file)
  }
  assert.equal(physicsFingerprint(), physics)
  assert.equal(starts, count * 17 * 21)
  const results = Object.fromEntries(panels.map(({ name, runs, scores }) => [name, {
    runs, plays: runs.length * scores.length,
    earlierAt100: scores.filter(s => s.earlier.at100).length,
    earlierAt50: scores.filter(s => s.earlier.at50).length,
    received: summarize(scores.map(s => s.received)), clean: summarize(scores.map(s => s.clean)),
  }]))
  const summary = { first, count, comparisons, starts, kicks, physics, tracesSHA256: digest.digest('hex'), results }
  renameSync(pending, new URL('traces.jsonl', folder))
  publish(fileURLToPath(new URL('summary.json', folder)), JSON.stringify(summary, null, 2) + '\n')
  const usage = process.cpuUsage(cpu)
  console.log({ node: process.version, starts, kicks, seconds: (performance.now() - start) / 1000,
    cpuSeconds: (usage.user + usage.system) / 1e6, peakMiB: process.resourceUsage().maxRSS / 1024,
    tracesSHA256: summary.tracesSHA256 })
}

if (import.meta.main) sweep()
