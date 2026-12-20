import assert from 'node:assert/strict'
import type { Intent } from '../../../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../../../src/types.ts'

export const wait = TICK_HZ / 4
type Offer = { tick: number, bearing: number, allowed: boolean }
export type Difference = { tick: number, turned: boolean, rivals: boolean, mates: boolean, ball: boolean }

// These are the three inputs read by the native motor. The event and
// physical input check still runs independently on the next observation.
export function command({ target, facing, swing }: Intent) {
  return { target, facing, swing }
}

// Only the receive branch calls this hook. An unavailable look leaves
// no queued bearing. The native policy decides afresh on the next tick.
export function access(start: number, delay: number) {
  const offers: Offer[] = []
  function ask(tick: number, bearing?: number) {
    if (tick < start || bearing === undefined) return bearing
    assert(Number.isFinite(bearing) && (!offers.length || offers.at(-1)!.tick < tick))
    const allowed = tick - start >= delay
    offers.push({ tick, bearing, allowed })
    return allowed ? bearing : undefined
  }
  return { ask, offers }
}

// last is the final live command, before the closing event is delivered.
// A sighting on the choice tick can inform that choice. A request cannot.
export function observations(start: number, last: number, choice: number | undefined,
  offers: Offer[], differences: Difference[]) {
  const live = offers.filter(o => o.tick >= start && o.tick <= last)
  const issued = live.filter(o => o.allowed)
  const request = issued[0]?.tick
  const seen = differences.filter(d => d.tick > start && d.tick <= last)
  const first = (key: Exclude<keyof Difference, 'tick'>) => {
    const entry = seen.find(d => d[key])
    if (!entry) return null
    assert(request !== undefined && entry.tick > request)
    return entry.tick - start
  }
  const turn = first('turned'), rivals = first('rivals'), mates = first('mates'), ball = first('ball')
  return {
    blocked: live.length - issued.length, allowed: issued.length,
    request: request === undefined ? null : request - start,
    beforeChoice: request !== undefined && choice !== undefined && request < choice,
    turn, rivals, mates, ball,
    rivalsByChoice: choice !== undefined && rivals !== null && start + rivals <= choice,
  }
}
