import { TICK_HZ } from '../../../../src/types.ts'
import type { MatchEvent, MatchFrame } from '../../../../src/small-match/model.ts'

// Use the same tick indices as a replay. A strike in the preceding interval
// needs the decision at its tick and the next two ball positions. A contact
// exactly on the boundary uses the current tick as its decision.
export function departureFrames() {
  const frames: MatchFrame[] = []
  let previous: MatchFrame | undefined
  let through = 0, count = 0
  return {
    frames,
    get count() { return count },
    observe(frame: MatchFrame, events: readonly MatchEvent[]) {
      for (const e of events) {
        if (e.kind !== 'strike' || (e.action !== 'shoot' && e.action !== 'pass')) continue
        const tick = Math.floor(e.time * TICK_HZ + 1e-9)
        if (previous && previous.tick === tick) frames[count - 1] = previous
        through = Math.max(through, tick + 2)
      }
      if (frame.tick <= through) frames[count] = frame
      previous = frame
      count++
    },
  }
}
