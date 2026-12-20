// Evaluate once after both selection and validation have closed. Retain
// matched deltas per opening. Three fits are never three independent samples.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fixed, full, random, track } from '../attention.ts'
import type { Outcome } from '../drill.ts'
import { learned } from '../frozen.ts'
import { interval, paired, summary } from '../stats.ts'
import { candidate, selected } from './frozen.ts'
import { matched, type Arm } from './matched.ts'
import { compare, save, seeds, type Condition } from './scenarios.ts'

const validation = JSON.parse(readFileSync(new URL('results/validation.json', import.meta.url), 'utf8'))
assert.equal(validation.pass, true)
assert.equal(validation.selected, selected)

const stress = ['cut', 'follow', 'fast', 'sprint', 'slowGaze', 'oblique', 'concealed', 'rotated'] as const
const kept = (o: Outcome) => Number(o.retained)

function run(condition: Condition, first: number, n: number, retainFor = .6) {
  const arms = {
    old: { gaze: () => learned(), original: true }, oldTrack: { gaze: () => track, original: true },
    gazeOnly: { gaze: () => candidate(), original: true }, previous: { gaze: () => learned() },
    track: { gaze: () => track }, fixed: { gaze: () => fixed }, random: { gaze: i => random(173_000_000 + first + i) },
    full: { gaze: () => full }, centred: { gaze: () => candidate(), centred: true },
    centredTrack: { gaze: () => track, centred: true },
  } satisfies Record<string, Arm>
  const trials: Record<string, Arm> = { ...arms }
  for (const seed of seeds) trials['fit' + seed] = { gaze: () => candidate(seed) }
  const a = matched(first, n, condition, trials, retainFor)
  const chosen = a['fit' + selected]
  const oldLoss = n - a.old.filter(kept).length, newLoss = n - chosen.filter(kept).length
  const oldGaze = compare(a.old, a.oldTrack), vsTrack = compare(chosen, a.track)
  const lossTest = interval(chosen.map((o, i) => (1 - kept(a.old[i])) - 10 * (1 - kept(o))))
  const gazeTest = interval(chosen.map((o, i) =>
    (kept(o) - kept(a.track[i])) - 10 * (kept(a.old[i]) - kept(a.oldTrack[i]))))
  const total = compare(chosen, a.old)
  const perFit = seeds.map(seed => {
    const arm = a['fit' + seed]
    return { seed, vsTrack: compare(arm, a.track), vsPrevious: compare(arm, a.previous) }
  })
  const stats = Object.fromEntries(Object.entries(a).map(([key, obs]) => [key, summary(obs)]))
  const tenfold = {
    oldLoss, newLoss, factor: newLoss ? oldLoss / newLoss : null, lossTest, supported: lossTest.lower > 0,
    gazeTest, gazeSupported: oldGaze.pp > 0 && gazeTest.lower > 0,
  }
  const name = retainFor === .6 ? condition : 'longer'
  const contrasts = { total, oldGaze, vsTrack, vsPrevious: compare(chosen, a.previous),
    vsFixed: compare(chosen, a.fixed), vsRandom: compare(chosen, a.random), vsFull: compare(chosen, a.full),
    fullVsTrack: compare(a.full, a.track), movementOnly: compare(a.previous, a.old),
    movementTracking: compare(a.track, a.oldTrack), gazeOnly: compare(a.gazeOnly, a.old),
    gazeWhenCentred: compare(a.centred, a.centredTrack), pressureResponse: compare(chosen, a.centred),
    receive: paired(chosen, a.old, 'received'), clean: paired(chosen, a.old, 'clean'),
    intercept: paired(chosen, a.old, 'intercepted') }
  save(name, { condition, first, n, retainFor, selected, tenfold, contrasts, perFit, arms: stats })
  console.log(name, { n, oldLoss, newLoss, tenfold: tenfold.supported, gaze: vsTrack.pp,
    previous: contrasts.vsPrevious.pp, saved: vsTrack.saved, lost: vsTrack.lost })
}

run('standard', 55_600_000, 12_000)
run('combined', 55_700_000, 12_000)
stress.forEach((condition, i) => run(condition, 55_800_000 + 10_000 * i, 4000))
run('standard', 55_900_000, 4000, 1.2)
