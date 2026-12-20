import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import type { Row } from '../delay/audit.ts'
import { reference, remove } from '../omissions/audit.ts'
import { verify } from '../pair.ts'
import type { Case } from '../sightings/examine.ts'
import { fixed } from './fixed.ts'
import { cuts, plan, type Plan } from './schedule.ts'

type Replay = ReturnType<typeof remove>

function split(start: number, a: Replay, b: Replay) {
  const last = Math.min(a.trial.arm.last, b.trial.arm.last)
  for (let i = start; i <= last; i++) {
    const left = a.history.frames[i], right = b.history.frames[i]
    verify(left.proof, right.proof, i > start)
    if (!isDeepStrictEqual(left.movement, right.movement)) return i - start
  }
  return null
}

// Actual gaze may have changed, or the opportunity may have closed.
// Do not infer the number of observations from our schedule.
function report({ history, trial }: Replay) {
  const reads = trial.reads.map(r => {
    const received: number[] = []
    for (let i = 1; i <= r.through; i++) {
      if (history.views[i].some(p => p.id === r.id && !p.age)) received.push(i)
    }
    const keep = r.keep!
    assert(received.every(i => keep.includes(i)) && r.skipped.every(i => !keep.includes(i)))
    return { ...r, keep, received }
  })
  return { ...trial, reads }
}

export function compare(row: Case, prior: Row) {
  const { seed, press, team, player, tick, tracks, window } = row
  const original = reference(row, prior)
  const { fixture, clip, control } = original
  function replay(job: Plan) {
    const { group, count } = job
    const early = cuts(job, 'early'), late = cuts(job, 'late')
    const first = fixed(clip, early), last = fixed(clip, late)
    assert.equal(!!first.pick, !!last.pick)
    const scene = clip.samples.at(-1)!.input
    const rivals = job.tracks.map(({ id, initial, full }, i) => {
      const actual = scene.others.find(p => p.id === id)
      assert(actual && actual.team !== team)
      return { id, initial, full, actual, early: first.estimates[i], late: last.estimates[i] }
    })
    const a = remove(fixture, row, early, original)
    const b = remove(fixture, row, late, original)
    return { group, count, rivals, fixed: { early: first.pick, late: last.pick },
      split: split(tick, a, b), early: report(a), late: report(b) }
  }
  const pairs = plan(tracks, window.ticks).map(replay)
  return { seed, press, team, player, tick, limit: window.ticks, control, pairs }
}

export type Comparison = ReturnType<typeof compare>
export type Pair = Comparison['pairs'][number]
