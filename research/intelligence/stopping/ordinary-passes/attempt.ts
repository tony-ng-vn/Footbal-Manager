import { passOptions } from '../../../../src/pass-scenarios.ts'
import { decisionTicks, recordPossession, type Sample, type World } from '../../../../src/possession.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../../src/types.ts'

const { passerId, runnerId } = passOptions(0)
const secondTick = .4 * TICK_HZ

function defender(sample: Sample | undefined, tick: number) {
  if (sample?.frame.tick !== tick) return
  const seen = sample.decisions.find(d => d.seen.self.id === passerId)?.seen
  return seen?.others.find(p => p.id === runnerId)
}

export function readAttempt(samples: readonly Sample[], slot: number) {
  if (!Number.isInteger(slot) || decisionTicks[slot] === undefined) throw new RangeError('Invalid start slot')
  const first = defender(samples[0], 0)
  const later = defender(samples[secondTick], secondTick)
  const through = first && later ? Math.hypot(later.vx - first.vx, later.vy - first.vy) > .1 : null
  // Sightings carry the cumulative touch log only up to their own tick.
  const before = later && !samples[secondTick].touches.length ? through : null

  const end = samples.at(-1)
  if (!end) throw new RangeError('Expected a recorded possession')
  const { received, clean, kickTime } = outcome(end)
  const quick = received && kickTime !== null && end.frame.tick / TICK_HZ <= kickTime + 2
  return { before, through, result: [slot, received, clean, quick] as const }
}

export function attempt(world: World, ticks: number, slot: number) {
  return readAttempt(recordPossession(world, passOptions(decisionTicks[slot], ticks)), slot)
}
