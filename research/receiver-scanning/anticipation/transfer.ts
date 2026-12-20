// Load each release from a separate, temporary source tree so that its motor,
// contact solver and observation functions cannot be mixed with another's.
import assert from 'node:assert/strict'
import { basename, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Outcome } from '../drill.ts'
import { paired, interval } from '../stats.ts'
import { losses } from './loss.ts'
import { compact, compare, save, type Condition } from './scenarios.ts'

async function load(dir: string, index: number) {
  const url = (path: string) => pathToFileURL(resolve(dir, path)).href
  const { matched }: typeof import('./matched.ts') = await import(url('anticipation/matched.ts'))
  const { learned }: typeof import('../frozen.ts') = await import(url('frozen.ts'))
  const { candidate }: typeof import('./frozen.ts') = await import(url('anticipation/frozen.ts'))
  const { fixed, full, random, track }: typeof import('../attention.ts') = await import(url('attention.ts'))
  const contact = index === 0 ? undefined : {
    ...await import(url('../../src/small-match/ankle.ts')), beforeKick: index === 2,
  }
  const revision = basename(resolve(dir, '../..'))
  return {
    revision,
    run: (first: number, n: number, condition: Condition) => matched(first, n, condition, {
      old: { gaze: () => learned(), original: true }, previous: { gaze: () => learned() },
      track: { gaze: () => track }, fixed: { gaze: () => fixed }, random: { gaze: i => random(183_000_000 + first + i) },
      candidate: { gaze: () => candidate() }, full: { gaze: () => full },
    }, .6, contact),
  }
}

const paths = process.argv.slice(2, 5), pilot = process.argv[5] === 'pilot'
assert.equal(paths.length, 3, 'Run contact.sh to load all three solvers')
const engines = await Promise.all(paths.map(load))
assert.equal(new Set(engines.map(e => e.revision)).size, 3)
const n = pilot ? 24 : 4000
const delta = (a: Outcome[], b: Outcome[], i: number) => Number(a[i].retained) - Number(b[i].retained)

function panel(condition: Condition, index: number) {
  const first = pilot ? 55_000_500 + 100 * index : 56_000_000 + 10_000 * index
  const trials = engines.map(e => e.run(first, n, condition)), base = trials[0]
  const results = trials.map((a, i) => {
    const tenfold = losses(a.old, a.candidate)
    const vsTrack = compare(a.candidate, a.track)
    for (const arm of Object.values(a)) assert.ok(arm.every(o => o.kick !== null))
    const gazeChange = interval(a.candidate.map((_, j) =>
      delta(a.candidate, a.track, j) - delta(base.candidate, base.track, j)))
    console.log(condition, engines[i].revision.slice(0, 7), tenfold.oldLoss, tenfold.newLoss, vsTrack.pp)
    return {
      revision: engines[i].revision, tenfold, vsTrack, vsPrevious: compare(a.candidate, a.previous),
      vsOld: compare(a.candidate, a.old), vsStudy: paired(a.candidate, base.candidate), gazeChange,
      arms: Object.fromEntries(Object.entries(a).map(([k, obs]) => [k, compact(obs)])),
    }
  })
  return { condition, first, n, results }
}
const panels = (['standard', 'combined', 'cut', 'concealed'] as const).map(panel)
if (!pilot) save('contact', { panels })
