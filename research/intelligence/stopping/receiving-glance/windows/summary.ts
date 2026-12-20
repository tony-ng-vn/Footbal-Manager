import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import type { Pick, Sample } from './timeline.ts'

export type Attempt = { player: string, tick: number, cuts: Sample[] | null }
export type Row = Attempt & { seed: number, press: number, team: number }
type Pair = { before: Pick, after: Pick, tracks: Sample['early']['fromUsual'] }
const same = (a: Pick, b: Pick) => a.action === b.action && a.receiver === b.receiver

export function effects(pairs: Pair[]) {
  const count = (test: (p: Pair) => boolean) => pairs.filter(test).length
  return {
    cases: pairs.length,
    sight: count(p => !!p.tracks.sight.length),
    motion: count(p => !!p.tracks.motion.length),
    motionAlone: count(p => !p.tracks.sight.length && !!p.tracks.motion.length),
    gained: count(p => p.before.action !== 'pass' && p.after.action === 'pass'),
    lost: count(p => p.before.action === 'pass' && p.after.action !== 'pass'),
    action: count(p => p.before.action !== p.after.action),
    changedReceiver: count(p => p.before.action === 'pass' && p.after.action === 'pass' && !same(p.before, p.after)),
    aim: count(p => !isDeepStrictEqual(p.before.aim, p.after.aim)),
    swing: count(p => p.before.swing !== p.after.swing),
  }
}

function at(cuts: Sample[], ms: number) {
  const first = cuts[0], last = cuts.at(-1)!
  const selected = last.ms < ms ? last : cuts.find(c => c.ms === ms)
  assert(selected)
  const usual = first.early.pick, full = first.late.pick
  const { early, late } = selected
  return { usual, full, early, late, hasLater: last.ms > ms }
}

export function reproduce(rows: ReturnType<typeof at>[]) {
  const matches = { earlyOnly: 0, lateOnly: 0, either: 0, together: 0, cancelled: 0 }
  for (const { usual, full, early, late } of rows) {
    if (same(usual, full)) {
      if (!same(usual, early.pick) || !same(usual, late.pick)) matches.cancelled++
    } else {
      const a = same(early.pick, full), b = same(late.pick, full)
      if (a && b) matches.either++
      else if (a) matches.earlyOnly++
      else if (b) matches.lateOnly++
      else matches.together++
    }
  }
  return matches
}

export function summarizeWindows(entries: Row[], seeds: number[]) {
  return [.64, .86].map(press => {
    const all = entries.filter(r => r.press === press)
    const matches = all.flatMap(r => r.cuts?.length ? [{ ...r, cuts: r.cuts }] : [])
    const noChoice = all.filter(r => r.cuts === null).length
    const byTime = [50, 250].map(ms => {
      const rows = matches.map(r => ({ seed: r.seed, ...at(r.cuts, ms) }))
      const withLater = rows.filter(r => r.hasLater)
      return { ms, noLater: rows.length - withLater.length,
        early: effects(withLater.map(r => ({ before: r.usual, after: r.early.pick, tracks: r.early.fromUsual }))),
        addEarly: effects(withLater.map(r => ({ before: r.late.pick, after: r.full, tracks: r.late.toFull }))),
        late: effects(withLater.map(r => ({ before: r.usual, after: r.late.pick, tracks: r.late.fromUsual }))),
        addLate: effects(withLater.map(r => ({ before: r.early.pick, after: r.full, tracks: r.early.toFull }))),
        agreement: reproduce(withLater),
        openings: seeds.map(seed => {
          const group = withLater.filter(r => r.seed === seed)
          return { seed, cases: group.length, ...reproduce(group) }
        }),
      }
    })
    return { press, total: all.length, noChoice, excluded: all.length - noChoice - matches.length,
      matched: matches.length, byTime }
  })
}
