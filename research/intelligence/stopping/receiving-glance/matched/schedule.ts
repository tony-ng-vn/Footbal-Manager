import assert from 'node:assert/strict'
import { schedule, type Cut } from '../omissions/schedule.ts'
import type { Track } from '../sightings/clock.ts'

export type Plan = { group: Cut['group'], count: 1 | 2, through: number, tracks: Track[] }

export function plan(tracks: Track[], through: number) {
  const groups = new Map(schedule(tracks, through).map(c => [c.id, c.group]))
  const jobs: Plan[] = []
  for (const group of ['earlier', 'exclusive'] as const) {
    const eligible = tracks.filter(t => groups.get(t.id) === group && t.full.length >= 2)
    for (const { full } of eligible)
      assert(full.every((tick, i) => Number.isInteger(tick) && tick > (full[i - 1] ?? 0) && tick <= through))
    if (eligible.length) jobs.push({ group, count: 1, through, tracks: eligible })
    const pairs = eligible.filter(({ full: a }) => a.length >= 4 && a[1] - a[0] <= 5 &&
      a[1] - a[0] === a.at(-1)! - a.at(-2)!)
    if (pairs.length) jobs.push({ group, count: 2, through, tracks: pairs })
  }
  return jobs
}

export function cuts({ group, count, through, tracks }: Plan, side: 'early' | 'late') {
  return tracks.map(({ id, full }) => ({ id, group, through,
    keep: side === 'early' ? full.slice(0, count) : full.slice(-count) }))
}
