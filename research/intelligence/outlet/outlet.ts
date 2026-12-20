import type { Belief, Intent, MatchEvent } from '../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { distance, epsilon } from '../../small-match/evaluation/events.ts'
import { features } from '../../small-match/release/policy.ts'
import { horizon, result, type Opportunity } from '../../small-match/release/trials.ts'

export const range = 13

// Only the player's belief and the proposed action determine eligibility.
export function qualify(view: Belief, plan: Intent) {
  const { ball } = view
  if (view.restart || !ball || ball.age !== 0 || plan.action !== 'pass' || !plan.aim || !(plan.swing > 0)) return
  const metres = distance(ball, plan.aim)
  const [pressure] = features(view, plan).context
  if (metres > range && pressure > 0) return { metres, pressure }
}

// Measure the consequences separately. Keep the existing definition of a
// direct reception, including the first-strike deadline and deflections.
export function trace(point: Opportunity, events: MatchEvent[], end: number) {
  const { self, tick } = point.view
  const start = tick / TICK_HZ
  const window = events.filter(e => e.time >= start - epsilon && e.time <= end + epsilon &&
    (e.kind !== 'control' || e.time > start + epsilon))
  const baseline = result(window, point)
  const i = window.findIndex(e => e.kind !== 'touch' && !(e.kind === 'control' && e.player === self.id))
  const first = window[i]
  const strike = first?.kind === 'strike' && first.player === self.id && first.action === 'pass' &&
    first.time <= start + 1 + epsilon ? first : null
  const after = strike ? window.slice(i + 1) : []
  const stop = after.find(e => e.kind !== 'touch')
  const touch = after[0]?.kind === 'touch' ? after[0] : null
  const control = stop?.kind === 'control' ? stop : null
  const travelMetres = strike && touch ? distance(strike.position, touch.position) : null
  const longDirect = baseline === 'direct' && travelMetres !== null && travelMetres > range
  const late = !!(control && strike && touch && control.time > strike.time + 2 + epsilon &&
    control.team === self.team && control.player !== self.id && control.player === touch.player &&
    after.slice(0, after.indexOf(control)).every(e => e.player === control.player))
  const incomplete = strike ? !stop && end < strike.time + 2 - epsilon : !first && end < start + 1 - epsilon
  return {
    fullWindow: end >= start + horizon - epsilon,
    outcome: incomplete ? 'incomplete' : baseline,
    first: first && first.time <= start + 1 + epsilon ? first : null,
    strike, touch, travelMetres, control, longDirect, late,
  }
}
