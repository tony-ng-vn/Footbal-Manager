import { TICK_HZ } from '../../../../src/types.ts'
import { atan2 } from '../../../../src/small-match/angles.ts'
import type { FrameImpact, MatchEvent, MatchFrame } from '../../../../src/small-match/model.ts'

// Time determines the trajectory samples. Only decisionTick identifies the command.
function impactTick(time: number) {
  const nearest = Math.round(time * TICK_HZ)
  return nearest / TICK_HZ <= time ? nearest : nearest - 1
}

export function isAimStrike(e: MatchEvent) {
  return e.kind === 'strike' && (e.action === 'shoot' || e.action === 'pass')
}

export function departureFrames() {
  const frames: MatchFrame[] = []
  let hits: FrameImpact[] | undefined = []
  let previous: MatchFrame | undefined
  let through = 0, count = 0
  return {
    frames,
    get hits() { return hits },
    get count() { return count },
    observe(frame: MatchFrame, events: readonly MatchEvent[], frameHits?: readonly FrameImpact[]) {
      if (!frameHits) hits = undefined // an old two-argument observer has unknown coverage
      else if (frameHits.length) hits?.push(...frameHits)
      for (const e of events) {
        if (!isAimStrike(e)) continue
        const tick = impactTick(e.time)
        if (previous && (previous.tick === e.decisionTick || previous.tick === tick)) frames[count - 1] = previous
        through = Math.max(through, tick + 2)
      }
      if (!count || frame.tick <= through) frames[count] = frame
      previous = frame
      count++
    },
  }
}

// Keep the historical shot-line projection separate from eligibility for open-play aim error.
// A chord between two later positions is an estimate, even when uninterrupted.
export function departure(frames: readonly MatchFrame[], events: readonly MatchEvent[],
  hits: readonly FrameImpact[] | undefined, e: MatchEvent) {
  if (!isAimStrike(e)) return { excluded: 'not a pass or shot strike' }
  const first = frames[0]?.tick, tick = impactTick(e.time)
  const a = frames[tick + 1 - first], b = frames[tick + 2 - first]
  if (tick < first || a?.tick !== tick + 1 || b?.tick !== tick + 2) return { excluded: 'missing samples' }
  const dx = b.ball.x - a.ball.x, dy = b.ball.y - a.ball.y
  if (Math.hypot(dx, dy) < .05) return { excluded: 'short displacement' }
  const between = (x: { time: number }) => x.time >= e.time - 1e-9 && x.time <= b.tick / TICK_HZ + 1e-9
  if (events.some(o => o !== e && (o.kind === 'touch' || o.kind === 'strike') && between(o)))
    return { excluded: 'another contact' }
  const line = { from: a.ball, direction: atan2(dy, dx) }
  const t = e.decisionTick
  const owner = t === undefined ? undefined : frames[t - first]
  if (!owner || owner.tick !== t || e.time < t / TICK_HZ - 1e-9 || e.time > (t + 1) / TICK_HZ + 1e-9)
    return { line, excluded: 'unknown decision' }
  if (owner.restart || e.restart) return { line, excluded: 'restart' }
  const slot = owner.players.findIndex(p => p.id === e.player && p.team === e.team)
  const request = owner.intents[slot]
  if (!request || request.action !== e.action || e.handling) return { line, excluded: 'unmatched request' }
  if (!(request.swing > 0)) return { line, excluded: 'residual' }
  if (!request.aim) return { line, excluded: 'unknown aim' }
  if (!hits) return { line, excluded: 'unknown frame hits' }
  if (hits.some(between)) return { line, excluded: 'frame hit' }
  if (a.restart || b.restart || events.some(o => between(o) &&
    (o.kind === 'restart' || o.kind === 'out' || o.kind === 'goal' || o.kind === 'offside' || o.kind === 'second-touch')))
    return { line, excluded: 'stoppage' }
  return { line, aim: request.aim }
}
