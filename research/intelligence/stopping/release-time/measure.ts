import assert from 'node:assert/strict'
import { DT } from '../../../../src/physics/types.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import type { Belief, FrameImpact, Intent, Point, Runner } from '../../../../src/small-match/model.ts'
import { epsilon } from '../../../small-match/evaluation/events.ts'
import { eligible } from '../motion-window/observe.ts'
import { outlet } from './choices.ts'
import type { Plant } from './power.ts'
import { classify, intentions, loadAt, stopped, type Event, type Stroke } from './timing.ts'

type Request = { origin: Belief, view: Belief, plan: Intent, initial: boolean }
export type Batch = {
  tick: number, events: Event[], frameHits?: FrameImpact[], strokes: Stroke[], active: Map<string, Belief>
  plants?: Plant[]
}
export type Estimates = {
  releaseTime: (body: Runner, ball: Point, kick: Intent) => number
  windup: (power: number) => number
}

// Use one tracker per player. Only the actual decision preserves the aim
// identity. The observation hook and the match frame both copy the point.
export function gauge() {
  const choice = intentions<Belief>()
  const started = new WeakSet<Belief>()
  let previous = false
  return (view: Belief, plan: Intent, swing: number, active: Batch['active']): Request | undefined => {
    const origin = choice(plan, view)
    const candidate = eligible(view, plan, previous, swing)
    previous = plan.swing > 0
    if (!previous || plan.action !== 'pass') return
    assert(origin && origin.self.id === view.self.id)
    active.set(view.self.id, origin)
    const initial = !started.has(origin)
    started.add(origin)
    if (candidate) return { origin, view, plan, initial }
  }
}

export function measure(request: Request, batches: Batch[], estimates: Estimates) {
  const { origin, view, plan, initial } = request
  const { tick, self: { id: player } } = view
  assert(origin.ball && !origin.restart && view.ball?.age === 0 && plan.aim)
  // The eventual power and aim are already fixed by this very same choice.
  // Recomputing at the request is a diagnostic, never a controller input.
  const estimated = estimates.releaseTime(origin.self, origin.ball, plan)
  const revised = estimates.releaseTime(view.self, view.ball, plan)
  const windup = estimates.windup(plan.swing)
  assert([estimated, revised, windup].every(t => Number.isFinite(t) && t > 0))
  const { pass, first, stop, batch, until } = classify(tick, player, batches)
  let plant = null
  for (let t = tick; t < (batch ?? tick + TICK_HZ) && t + 1 < batches.length; t++) {
    if (batches[t].active.get(player) !== origin) break
    const seen = batches[t + 1].plants?.find(p => p.player === player)
    if (!seen) continue
    const start = (seen.end - 1) * DT
    if (start <= until + epsilon) plant = start
    break
  }
  // The request can follow the choice by several steps. Events delivered
  // with the request belong to the approach, and precede the swing.
  const interrupted = batches.slice(origin.tick + 1, tick + 1).some(b => b.frameHits?.length ||
    b.events.some(e => e.kind === 'touch' || e.kind === 'strike' || stopped(e) ||
      (e.kind === 'control' && e.player !== player)))
  let contact = null
  if (pass && batch !== null) {
    const delivered = batches[batch]
    assert(delivered.tick === batch && delivered.events.includes(pass))
    const stroke = loadAt(pass, delivered.strokes)
    const held = batches.slice(tick, batch).every(b => b.active.get(player) === origin)
    const whistle = delivered.events.some(e => stopped(e) && Math.abs(e.time - pass.time) <= epsilon)
    // Simultaneous impulses can appear on either side of the pass in the
    // event list. Their common exit velocity is not a solo strike.
    const joint = delivered.events.some(e => e !== pass && (e.kind === 'touch' || e.kind === 'strike') &&
      Math.abs(e.time - pass.time) <= epsilon)
    const frame = batches.slice(tick + 1, batch + 1).some(b => b.frameHits?.some(h => h.time <= pass.time + epsilon))
    assert(pass.speed !== undefined)
    contact = { time: pass.time, speed: pass.speed, held, whistle, joint, frame, stroke }
  }
  const requestClean = !!(initial && contact?.stroke && contact.held && !contact.whistle &&
    !contact.joint && !contact.frame && first === pass)
  return { player, choice: origin.tick, tick, initial, swing: plan.swing, estimated, revised, windup, plant,
    ...outlet(view, plan), interrupted, requestClean, clean: requestClean && !interrupted,
    age: origin.ball.age, stop, contact, first: first && { kind: first.kind, player: first.player, time: first.time } }
}
