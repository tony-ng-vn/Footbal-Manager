// Exploratory follow-up after observing the slow-gaze and direction results.
// Same fresh openings across variants. No change to the frozen actor.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { publish } from '../../simulation-engine/batch.ts'
import { TICK_HZ } from '../../src/types.ts'
import { track } from './attention.ts'
import { decisionTicks, observeOpening, opening, play, type Outcome, type Scan } from './drill.ts'
import { learned } from './frozen.ts'
import { bearing } from './perception.ts'
import { interval, paired, summary } from './stats.ts'

const first = 47_900_000, n = 4000
const before = performance.now()
const opposite: number[] = [], found: number[] = []
const standard: Outcome[] = []
let ineligible = 0
const windowSeconds = .8
const opposed = (onsets: Pick<Scan, 'at' | 'side'>[], side: number) =>
  Number(onsets.some(t => t.side === -side && t.at <= windowSeconds))
for (let i = 0; i < n; i++) {
  const a = opening(first + i)
  const { frames, outcome } = play(a, learned(), { record: { throughTick: decisionTicks } })
  // Every opening belongs to the unmasked standard arm, even if the pair is ineligible.
  standard.push(outcome)
  if (frames[0].mind.defender) continue
  const side = frames[0].look
  const b = structuredClone(a)
  b.defender.y = 2 * b.receiver.y - a.defender.y
  b.defender.facing = bearing(b.defender, b.ball.position)
  const y = observeOpening(b, learned(), side ? Math.floor(windowSeconds * TICK_HZ) : 0)
  if (y.frames[0].mind.defender) continue
  assert.deepEqual(frames[0].mind, y.frames[0].mind)
  assert.equal(side, y.frames[0].look)
  if (!side) continue
  const saw = !!frames[decisionTicks].mind.defender
  if (saw === !!y.frames[decisionTicks].mind.defender) { ineligible++; continue }
  found.push(opposed(saw ? outcome.scans : y.onsets, side))
  opposite.push(opposed(saw ? y.onsets : outcome.scans, side))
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
  const normal = slow ? run(true, false) : standard, masked = run(true, true)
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
