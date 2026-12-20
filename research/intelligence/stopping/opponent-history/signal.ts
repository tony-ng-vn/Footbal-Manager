import { passOptions } from '../../../../src/pass-scenarios.ts'
import { recordPossession, type Sample, type World } from '../../../../src/possession.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../../src/types.ts'

function defender(sample: Sample | undefined, passerId: string) {
  // Each sample includes all touches through this sighting.
  if (!sample || sample.touches.length) return
  const seen = sample.decisions.find(d => d.seen.self.id === passerId)?.seen
  return seen?.others.find(p => p.team !== seen.self.team)
}

export function probe(world: World, runTicks: number): { motion: boolean | null, received: boolean } {
  const options = passOptions(0, runTicks)
  const samples = recordPossession(world, options)
  const first = defender(samples[0], options.passerId)
  const later = defender(samples[.4 * TICK_HZ], options.passerId)
  // World axes stay fixed even when the defender crosses the pass lane.
  const motion = first && later ? Math.hypot(later.vx - first.vx, later.vy - first.vy) > .1 : null
  return { motion, received: outcome(samples.at(-1)!).received }
}
