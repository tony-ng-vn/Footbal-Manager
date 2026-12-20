// Exploratory follow-up after observing the slow-gaze and direction results.
// Same fresh openings across variants. No change to the frozen actor.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { publish } from '../../simulation-engine/batch.ts'
import { track } from './attention.ts'
import { opening, play } from './drill.ts'
import { learned } from './frozen.ts'
import { bearing } from './perception.ts'
import { interval, paired, summary } from './stats.ts'

const first = 47_900_000, n = 4000
const before = performance.now()
const opposite: number[] = [], found: number[] = []
let ineligible = 0
const opposed = (s: ReturnType<typeof play>, side: number) =>
  Number(s.outcome.scans.some(t => t.side === -side && t.at <= .8))
for (let i = 0; i < n; i++) {
  const a = opening(first + i)
  const b = structuredClone(a)
  b.defender.y = 2 * b.receiver.y - a.defender.y
  b.defender.facing = bearing(b.defender, b.ball.position)
  const x = play(a, learned(), { record: true }), y = play(b, learned(), { record: true })
  if (x.frames[0].mind.defender || y.frames[0].mind.defender) continue
  assert.deepEqual(x.frames[0].mind, y.frames[0].mind)
  const side = x.frames[0].look
  assert.equal(side, y.frames[0].look)
  if (!side) continue
  const hit = x.frames[4].mind.defender ? x : y, miss = hit === x ? y : x
  if (!hit.frames[4].mind.defender || miss.frames[4].mind.defender) { ineligible++; continue }
  found.push(opposed(hit, side))
  opposite.push(opposed(miss, side))
}
const direction = {
  pairs: found.length, ineligible, empty: opposite.filter(Boolean).length, seen: found.filter(Boolean).length,
  difference: interval(opposite.map((v, i) => v - found[i])),
}

function vision(slow: boolean) {
  const run = (useModel: boolean, centralRival: boolean) => Array.from({ length: n }, (_, i) => {
    const s = opening(first + i, slow ? 'slowGaze' : 'standard')
    return play(s, useModel ? learned() : track, { centralRival }).outcome
  })
  const normal = run(true, false), masked = run(true, true)
  const baseline = run(false, false), maskedBaseline = run(false, true)
  const interaction = interval(normal.map((o, i) => Number(o.retained) - Number(baseline[i].retained)
    - Number(masked[i].retained) + Number(maskedBaseline[i].retained)))
  return {
    normal: summary(normal), centralRival: summary(masked), baseline: summary(baseline),
    centralBaseline: summary(maskedBaseline), gain: paired(normal, baseline),
    centralGain: paired(masked, maskedBaseline), interaction,
  }
}
const report = { first, n, direction, standard: vision(false), slow: vision(true) }
mkdirSync('artifacts/scanning', { recursive: true })
publish('artifacts/scanning/probe.json', JSON.stringify(report, null, 2) + '\n')
console.log('Probe seconds', (performance.now() - before) / 1000)
