import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../../../src/types.ts'
import type { Event } from '../../release-time/timing.ts'
import { limit, response } from '../outcome.ts'

// Never replace an unfavourable first choice with a later opportunity.
export function firstChoice(player: string, start: number) {
  let through = start, closed = false, agreedBefore = true
  return (tick: number, events: Event[], selected: boolean, sameIntent: boolean) => {
    if (closed || tick > start + limit * TICK_HZ) return
    assert.equal(tick, ++through)
    // Reuse the original pilot's order of events. An empty batch stays
    // open. A timeout on a prefix just means no terminal event yet.
    if (events.length && response(player, start, [{ tick, events, request: false }]).stop !== 'timeout') {
      closed = true
      return
    }
    if (selected) {
      closed = true
      return { delay: tick - start, agreedBefore }
    }
    agreedBefore &&= sameIntent
  }
}
