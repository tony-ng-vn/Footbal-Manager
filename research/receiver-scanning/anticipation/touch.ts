// Read touch.md before interpreting this separate, post-contact intervention.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as ankle from '../../../src/small-match/ankle.ts'
import { track } from '../attention.ts'
import { play } from '../drill.ts'
import { interval, mean, paired } from '../stats.ts'
import { candidate } from './frozen.ts'
import { anticipate } from './receive.ts'
import { combined, save, scenario, type Condition } from './scenarios.ts'

type Case = 'combinedCut' | 'combinedFast' | Condition
const contact = { ...ankle, beforeKick: true }
function run(first: number, n: number, panel: Case, rebound: number, active = true) {
  return Array.from({ length: n }, (_, i) => {
    const condition = panel === 'combinedCut' ? 'cut' : panel === 'combinedFast' ? 'fast' : panel
    const s = scenario(first + i, condition)
    if (panel === 'combinedCut' || panel === 'combinedFast') s.lens = combined
    const actor = active ? candidate() : track
    const gaze: number[] = []
    const { outcome: o, events } = play(s, { decide(mind, j) {
      const decision = actor.decide(mind, j)
      gaze.push(decision)
      return decision
    } }, { plan: anticipate({ rebound }), contact })
    const { touch, control } = o
    const quick = touch !== null && control !== null && control - touch <= .35
    const challenge = touch !== null && events.some(e => e.who === 3 && e.kind === 'touch' &&
      e.time > touch && e.time <= touch + .6)
    return { ...o, gaze, quick, challenge }
  })
}
type Results = ReturnType<typeof run>
function summary(a: Results) {
  const times = a.filter(o => o.received).map(o => o.control! - o.touch!).sort((x, y) => x - y)
  return { quick: a.filter(o => o.quick).length, received: times.length, kept: a.filter(o => o.retained).length,
    challenged: a.filter(o => o.challenge).length, touches: a.filter(o => o.touch !== null).length,
    mean: mean(times), median: times[Math.ceil(.5 * times.length) - 1], p90: times[Math.ceil(.9 * times.length) - 1] }
}
function contrast(a: Results, b: Results) {
  const quick = a.map((o, i) => Number(o.quick) - Number(b[i].quick))
  return {
    quick: { ...interval(quick), saved: quick.filter(y => y > 0).length, lost: quick.filter(y => y < 0).length },
    retained: paired(a, b),
    challenged: interval(a.map((o, i) => Number(o.challenge) - Number(b[i].challenge))),
  }
}
function check(a: Results, b: Results) {
  for (const [i, o] of a.entries()) {
    const p = b[i]
    assert.equal(o.kick, p.kick)
    assert.equal(o.touch, p.touch)
    assert.equal(o.firstSpeed, p.firstSpeed)
    assert.deepEqual(o.gaze, p.gaze)
    assert.deepEqual(o.scans, p.scans)
  }
  return contrast(a, b)
}

function develop() {
  const gains = [.4, .7, 1], n = 1000
  const panels = (['combined', 'combinedCut'] as const).map((panel, j) => {
    const first = 56_100_000 + j * 2000
    const base = run(first, n, panel, 0)
    const variants = gains.map(gain => {
      const obs = run(first, n, panel, gain)
      return { gain, ...summary(obs), vsBase: check(obs, base) }
    })
    return { first, panel, n, base: summary(base), variants }
  })
  const ranked = gains.map((gain, i) => ({
    gain, quick: panels.reduce((sum, p) => sum + p.variants[i].quick, 0),
    eligible: panels.every(p => p.variants[i].vsBase.retained.pp >= -.5),
  })).filter(x => x.eligible).sort((a, b) => b.quick - a.quick || a.gain - b.gain)
  const selected = ranked[0]?.gain ?? null
  save('touch-selection', { panels, selected })
  console.log('Selected', selected, ranked)
}

function validate(gain: number) {
  const n = 2000
  const panels = (['combined', 'standard'] as const).map((panel, j) => {
    const first = 56_110_000 + j * 3000
    const base = run(first, n, panel, 0), revised = run(first, n, panel, gain)
    return { first, panel, n, base: summary(base), revised: summary(revised), effect: check(revised, base) }
  })
  const primary = panels[0].effect
  const pass = primary.quick.pp >= 15 && primary.quick.lower > 0 && panels.every(p => p.effect.retained.pp >= -.5)
  save('touch-validation', { gain, panels, pass })
  console.log('Validated', pass, primary)
}

function evaluate(gain: number) {
  const n = 4000
  const panels = (['combined', 'combinedCut', 'combinedFast', 'standard', 'oblique', 'concealed'] as const)
    .map((panel, j) => {
      const first = 56_120_000 + j * 10_000
      const base = run(first, n, panel, 0), revised = run(first, n, panel, gain)
      const tracking = run(first, n, panel, 0, false), both = run(first, n, panel, gain, false)
      const effect = check(revised, base)
      console.log(panel, effect.quick.pp, effect.retained.pp)
      return {
        first, panel, n, base: summary(base), revised: summary(revised), tracking: summary(tracking),
        trackingRevised: summary(both), effect, effectTracking: check(both, tracking),
        originalGazeGain: contrast(base, tracking), revisedGazeGain: contrast(revised, both),
      }
    })
  const primary = panels[0].effect
  const pass = primary.quick.lower > 0 && primary.retained.lower > -1
  save('touch', { gain, panels, pass })
}

function frozen(name: string) {
  return JSON.parse(readFileSync(new URL('results/touch-' + name + '.json', import.meta.url), 'utf8'))
}
switch (process.argv[2]) {
  case 'develop': develop(); break
  case 'validate': {
    const { selected } = frozen('selection')
    assert.ok(selected)
    validate(selected)
    break
  }
  case 'test': {
    const { gain, pass } = frozen('validation')
    assert.equal(pass, true)
    assert.equal(gain, frozen('selection').selected)
    evaluate(gain)
    break
  }
  default: throw new Error('Expected develop, validate or test')
}
