import { DT } from '../../../../src/physics/types.ts'
import type { Intent, MatchEvent, Point } from '../../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { epsilon } from '../../../small-match/evaluation/events.ts'

// The full-pitch archive reports these additional referee calls.
export type Event = Omit<MatchEvent, 'kind'> & { kind: MatchEvent['kind'] | 'offside' | 'second-touch' }

// In the reviewed controller, approach returns the original aim object from
// the current kick. A new choice always creates a new point, even for a tie.
export function intentions<T extends object | number>() {
  const active = new WeakMap<Point, T>()
  return ({ aim }: Intent, reading: T) => {
    if (!aim) return
    if (!active.has(aim)) active.set(aim, reading)
    return active.get(aim)
  }
}

export type Stroke = { player: string, end: number, swing: number, plant: number, inspected: boolean }

// Match the engine clock. Multiplication by rounded DT can place a plant
// just before the decision at the start of the same observation interval.
const rate = TICK_HZ * Math.round(1 / (TICK_HZ * DT))
export const secondsAt = (step: number) => step / rate

// A contact exactly on the substep boundary could come from either sweep.
// Check the actual transition to a spent swing and the actor in this batch.
export function loadAt(event: Event, spent: Stroke[]) {
  if (event.kind !== 'strike') return null
  const matches = spent.filter(s => s.player === event.player &&
    event.time >= secondsAt(s.end - 1) - epsilon && event.time <= secondsAt(s.end) + epsilon)
  return matches.length === 1 ? matches[0] : null
}

const stops = new Set(['goal', 'out', 'restart', 'offside', 'second-touch'])
export const stopped = (event: Event) => stops.has(event.kind)
type Batch = { tick: number, events: Event[] }
type Result = { first: Event | null, pass: Event | null, batch: number | null, stop: string, until: number }

export function classify(tick: number, player: string, batches: Batch[]): Result {
  let first: Event | null = null
  const deadline = tick / TICK_HZ + 1
  for (const batch of batches) {
    // Contacts delivered with the request frame precede this decision.
    if (batch.tick <= tick) continue
    if (batch.tick > tick + TICK_HZ + 1) break
    for (const event of batch.events) {
      if (event.time > deadline + epsilon) break
      const { kind } = event
      if (kind === 'touch' || kind === 'strike') first ??= event
      if (kind === 'strike') {
        // A coupled solve reports several impulses in strength order. Keep
        // the passer in the coverage count even if another strike is first.
        const own = batch.events.find(e => e.kind === 'strike' && e.player === player &&
          Math.abs(e.time - event.time) <= epsilon && e.time <= deadline + epsilon)
        const pass = own?.action === 'pass' ? own : null
        return { first, pass, batch: batch.tick, until: event.time,
          stop: pass ? 'pass' : own ? 'differentKick' : 'otherStrike' }
      }
      if (stopped(event) || (kind === 'control' && event.player !== player))
        return { first, pass: null, batch: batch.tick, stop: kind, until: event.time }
    }
  }
  return { first, pass: null, batch: null, stop: 'timeout', until: deadline }
}
