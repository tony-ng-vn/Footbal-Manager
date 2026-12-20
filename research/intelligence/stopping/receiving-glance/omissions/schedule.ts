import assert from 'node:assert/strict'
import { earlier, type Track } from '../sightings/clock.ts'

export type Cut = { id: string, group: 'earlier' | 'exclusive', through: number, keep?: number[] }
export type Removal = Cut['group'] | 'both'

// Offsets are relative to the initial receive decision. The schedule
// fixes the last denied tick. Only the actual view can end a blind spell.
export function schedule(tracks: Track[], ticks: number) {
  assert.equal(new Set(tracks.map(t => t.id)).size, tracks.length)
  const cuts: Cut[] = []
  for (const track of tracks) {
    const { id, full, restricted } = track
    if (track.mate || track.initial === 0) continue
    if (earlier(track)) {
      assert(full[0] > 0 && full[0] < restricted[0] && restricted[0] <= ticks)
      cuts.push({ id, group: 'earlier', through: restricted[0] - 1 })
    } else if (track.order === 'fullOnly') {
      assert(full[0] > 0 && full[0] <= ticks && !restricted.length)
      cuts.push({ id, group: 'exclusive', through: ticks })
    }
  }
  return cuts
}

export function unique(cuts: Cut[]) {
  const jobs: Partial<Record<Removal, Cut[]>> = {}
  for (const group of ['earlier', 'exclusive'] as const) {
    const subset = cuts.filter(c => c.group === group)
    if (subset.length) jobs[group] = subset
  }
  if (jobs.earlier && jobs.exclusive) jobs.both = cuts
  return jobs
}
