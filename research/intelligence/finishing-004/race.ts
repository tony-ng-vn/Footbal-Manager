// Offline ranking check. The frozen shot and its outcome do not use any of these scores.
import { fileURLToPath } from 'node:url'
import type { Point } from '../../../src/small-match/model.ts'
import { attempt } from './approach.ts'
import { loadActor } from './individual.ts'
import { moments } from './transfer.ts'

type Row = {
  seed: number, hit: boolean, powered: boolean, first: boolean, direct: boolean,
  contacts: number, shortestRepeat: number,
  mine: number, theirs: number | null,
  trueMine: number, trueTheirs: number
}

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

function openings(start: number, games: number) {
  const { actor } = loadActor(fileURLToPath(new URL('open-play.json', import.meta.url)), 'match')
  const rows: Row[] = []
  for (let seed = start; seed < start + games; seed++) {
    for (const shot of moments(seed)) {
      const { self, others, ball } = shot.first
      if (!ball) throw Error('Missing ball observation')
      const rivals = others.filter(p => p.team !== self.team)
      const mine = gap(self, ball)
      const theirs = rivals.length ? Math.min(...rivals.map(p => gap(p, ball))) : null
      const { players, ball: physical } = shot.cp.state
      const trueMine = gap(players[shot.point.index], physical.position)
      const trueTheirs = Math.min(...players.filter(p => p.team !== self.team).map(p => gap(p, physical.position)))
      let contacts = 0, last = -Infinity, shortestRepeat = Infinity
      const { hit, powered, first, direct } = attempt(shot, actor, false, replay => {
        for (const e of replay.events) {
          if (e.kind === 'goal' || e.kind === 'out' || e.kind === 'restart') break
          if (e.kind === 'touch' || e.kind === 'strike') contacts++
          if (e.kind === 'strike') {
            shortestRepeat = Math.min(shortestRepeat, e.time - last)
            last = e.time
          }
        }
      })
      rows.push({ seed, mine, theirs, trueMine, trueTheirs, hit, powered, first, direct, contacts, shortestRepeat })
    }
  }
  return rows
}

// For each positive/negative pair from different games, score a tie as half.
// Removing a game drops every pair touching either end of that game.
export function assess(rows: Row[], start: number, games: number) {
  const known = rows.flatMap(r => r.theirs === null ? [] : [{
    ...r, lead: r.theirs - r.mine, actual: r.trueTheirs - r.trueMine,
  }])
  const outcomes = (closer: boolean) => {
    const group = known.filter(r => (r.lead > 0) === closer)
    return { n: group.length, hits: group.filter(r => r.hit).length, goals: group.filter(r => r.direct).length }
  }
  function rank(label: 'hit' | 'first' | 'direct') {
    let pairs = 0, self = 0, both = 0, truth = 0
    const dropped = Array.from({ length: games }, () => ({ pairs: 0, diff: 0 }))
    const credit = (x: number) => (1 + Math.sign(x)) / 2
    const wins = known.filter(r => r[label])
    const misses = known.filter(r => !r[label])
    for (const a of wins) for (const b of misses) {
      if (a.seed === b.seed) continue
      const before = credit(b.mine - a.mine), after = credit(a.lead - b.lead)
      pairs++
      self += before
      both += after
      truth += credit(a.actual - b.actual)
      for (const r of [a, b]) {
        dropped[r.seed - start].pairs++
        dropped[r.seed - start].diff += after - before
      }
    }
    if (dropped.some(d => d.pairs === pairs)) throw Error('Need independent games with both outcomes')
    const jack = dropped.map(d => (both - self - d.diff) / (pairs - d.pairs))
    const mean = jack.reduce((s, x) => s + x, 0) / games
    const half = 1.96 * Math.hypot(...jack.map(x => x - mean)) * Math.sqrt((games - 1) / games)
    const delta = (both - self) / pairs
    return { pairs, self: self / pairs, both: both / pairs, truth: truth / pairs,
      delta, interval: [delta - half, delta + half] }
  }
  // A goal may follow a second touch or a later handoff. Count only the
  // timing of the first physical contact, including rows with no rival track.
  const goals = rows.filter(r => r.direct)
  const goalStarts = {
    powered: goals.filter(r => r.powered).length,
    passive: goals.filter(r => r.hit && !r.powered).length,
    afterPlan: goals.filter(r => !r.hit).length,
  }
  // Direct goals exclude every other runner's touch. The contact record
  // starts at the shot decision and stops at the first exit or goal.
  const shortest = Math.min(...goals.map(r => r.shortestRepeat))
  const goalContacts = {
    single: goals.filter(r => r.contacts === 1).length,
    singlePoweredDuringPlan: goals.filter(r => r.contacts === 1 && r.powered).length,
    most: Math.max(0, ...goals.map(r => r.contacts)),
    shortestRepeatSeconds: Number.isFinite(shortest) ? shortest : null,
  }
  return { start, games, n: rows.length, unknown: rows.length - known.length, goalStarts, goalContacts,
    closer: outcomes(true), levelOrBehind: outcomes(false), hit: rank('hit'), first: rank('first'), direct: rank('direct') }
}

if (import.meta.main) {
  const panels = new Map<string, [number, number]>([
    ['b029c82a1bc9d2193959f70e5de95588d8360aa8', [6045000, 64]],
    ['5eaa8dd248a6cc3ec783e3d6083de517d840c8ab', [6044000, 128]],
  ])
  const panel = panels.get(process.env.FINISHING_REV ?? '')
  if (!panel) throw Error('Use one of the two recorded builds in practice.md')
  console.log(JSON.stringify(assess(openings(...panel), ...panel)))
}
