import assert from 'node:assert/strict'
import type { Belief, Team } from '../../../../../src/small-match/model.ts'
import { changes } from '../windows/history.ts'

type Bounds = { arm: { last: number, choices: { tick: number }[] }, split: number | null }
type Snapshot = Pick<Belief, 'tick' | 'self' | 'others'>
type Roster = { id: string, team: Team }[]

// Times in a saved arm are absolute. A split counts ticks since the
// trigger. Its command changes the next view, so include this one.
export function common(start: number, last: number, restricted: Bounds, full: Bounds) {
  const bounds = {
    usualEnd: last - start,
    restrictedEnd: restricted.arm.last - start,
    fullEnd: full.arm.last - start,
    restrictedChoice: (restricted.arm.choices[0]?.tick ?? Infinity) - start,
    fullChoice: (full.arm.choices[0]?.tick ?? Infinity) - start,
    restrictedSplit: restricted.split ?? Infinity,
    fullSplit: full.split ?? Infinity,
  }
  const ticks = Math.min(...Object.values(bounds))
  assert(Number.isInteger(ticks) && ticks >= 0)
  const stops = Object.entries(bounds).filter(([, n]) => n === ticks).map(([name]) => name)
  return { ticks, stops }
}

function order(waiting: number[], immediate: number[]) {
  if (!immediate.length) return waiting.length ? 'restrictedOnly' : 'neither'
  if (!waiting.length) return 'fullOnly'
  if (immediate[0] < waiting[0]) return 'earlier'
  if (immediate[0] > waiting[0]) return 'later'
  return 'tie'
}

export function sightings(roster: Roster, waiting: Snapshot[], immediate: Snapshot[]) {
  assert(waiting.length && waiting.length === immediate.length)
  const start = waiting[0]
  assert.deepEqual(start, immediate[0])
  const initial = new Map(start.others.map(p => [p.id, p.age]))
  const ids = new Map(roster.map(p => [p.id, p.team]))
  assert(ids.size === roster.length && !ids.has(start.self.id))
  function times(views: Snapshot[]) {
    const seen = new Map(roster.map(({ id }) => [id, [] as number[]]))
    for (const [offset, { tick, self, others }] of views.entries()) {
      assert.equal(tick, start.tick + offset)
      assert.deepEqual(self, waiting[offset].self)
      for (const p of others) {
        assert.equal(p.team, ids.get(p.id))
        if (offset && p.age === 0) seen.get(p.id)!.push(offset)
      }
    }
    return seen
  }
  const a = times(waiting), b = times(immediate)
  const atEnd = (team: Team) => changes(waiting.at(-1)!.others, immediate.at(-1)!.others, team)
  const rivals = atEnd(start.self.team), mates = atEnd(start.self.team === 0 ? 1 : 0)
  return roster.map(({ id, team }) => {
    const mate = team === start.self.team
    const restricted = a.get(id)!, full = b.get(id)!
    const delta = mate ? mates : rivals
    const difference = delta.sight.includes(id) ? 'sight' : delta.motion.includes(id) ? 'motion' : 'same'
    return { id, mate, initial: initial.get(id) ?? null, restricted, full,
      order: order(restricted, full), difference } as const
  })
}

export type Track = ReturnType<typeof sightings>[number]

export function earlier(track: Track) {
  return !track.mate && track.initial !== 0 && track.order === 'earlier'
}
