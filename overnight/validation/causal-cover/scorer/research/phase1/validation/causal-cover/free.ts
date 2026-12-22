import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual as equal } from 'node:util'
import { cover, timeline, type Loss } from '../danger.ts'
import { gap } from '../motion.ts'
import { digest, movement, record, type Fork, type Tape } from './game.ts'
import type { Belief, MatchEvent } from '../../../../src/small-match/model.ts'

// Hash complete observable histories once per opening. Decision t has yet
// to be issued. Include all incoming states and touch flags on this tick.
export function prefixes(tape: Tape, ticks: Set<number>) {
  const prefix = createHash('sha256'), keys = new Map<number, string>()
  const last = Math.max(-1, ...ticks)
  for (let t = 0; t <= last; t++) {
    const { intents, ...world } = tape.frames[t]
    prefix.update(JSON.stringify([world, tape.inputs[t], tape.batches[t], tape.changes[t]]))
    if (ticks.has(t)) keys.set(t, prefix.copy().digest('hex'))
    prefix.update(JSON.stringify(intents))
  }
  return keys
}

const contact = (e: MatchEvent) => e.kind === 'strike' || e.kind === 'touch'
const interruption = (e: MatchEvent) => !contact(e) && e.kind !== 'control'

// A turnover can occur between two decisions. Acquire proof of follow-up
// through the boundary, but never score the next position or event past it.
export function followUp(lossTime: number, finalTick: number) {
  const end = Math.min(lossTime + 3, finalTick / 20)
  const near = Math.round(end * 20)
  return { end, last: near / 20 < end ? near + 1 : near, sample: near / 20 > end ? near - 1 : near }
}

function effects(tape: Tape, index: number, start: number, clock: ReturnType<typeof followUp>, loss: Loss) {
  const { frames, events, fixture } = tape
  const focal = frames[start].players[index]
  const follow = events.filter(e => e.time > start / 20 && e.time <= clock.end)
  const stop = follow.find(e => interruption(e) || (e.kind === 'control' && e.team === focal.team))
  const live = follow.filter(e => !stop || e.time < stop.time)
  const carrier = frames[start].players.findIndex(p => p.id === loss.gain.player)
  const lastLive = stop ? Math.ceil(stop.time * 20 - 1e-8) - 1 : clock.sample
  const attack = focal.team === 0 ? -fixture.homeDirection : fixture.homeDirection
  const through = frames.slice(start, lastLive + 1)
  const release = live.find(e => (e.kind === 'strike' && e.action !== 'carry') ||
    (contact(e) && e.player !== loss.gain.player))
  const carrierFrames = through.filter(f => !release || f.tick / 20 < release.time)
  const change = timeline(events, clock.last).losses.find(l => l.gain.time === loss.gain.time &&
    l.gain.player === loss.gain.player && l.previous.player === loss.previous.player)
  assert(change, 'Different incoming turnover')
  return {
    entry: cover(frames, change),
    nextContact: live.find(contact) ?? null,
    pass: live.find(e => e.kind === 'strike' && e.action === 'pass') ?? null,
    runnerTouch: live.find(e => contact(e) && e.player === focal.id) ?? null,
    control: follow.find(e => e.kind === 'control' && e.time <= (stop?.time ?? Infinity)) ?? null,
    stop: stop ?? null, lastLive,
    minBallGap: Math.min(...through.map(f => gap(f.players[index], f.ball))),
    maxCarrierAdvance: Math.max(...carrierFrames.map(f => (f.players[carrier].x - frames[start].players[carrier].x) * attack)),
    lastBall: frames[lastLive].ball
  }
}

// Kickoff replay is intentional. A frame on its own has no private memory,
// offside history, ankle state or coach state from which to fork the match.
export function branch(stock: Tape, loss: Loss, index: number, view: Belief, arm: Fork['arm']) {
  const tick = view.tick, id = view.self.id
  const clock = followUp(loss.gain.time, stock.frames.length - 1)
  const { last } = clock
  assert(tick >= Math.ceil(loss.gain.time * 20 - 1e-8) && tick < clock.sample && tick / 20 < loss.stop)
  const other = record(stock.fixture, last, { id, tick, arm })
  const prefix = (t: Tape) => prefixes(t, new Set([tick])).get(tick)!
  const key = prefix(stock)
  assert.equal(prefix(other), key)
  const except = (t: Tape) => t.frames[tick].intents.filter((_, i) => i !== index)
  assert.deepEqual(except(other), except(stock))
  const rest = (v: Belief) => arm === 'miss' ? { ...v, ball: null } : v
  assert.deepEqual(rest(other.view!), rest(view))
  if (arm === 'miss') assert(view.ball?.age === 0 && other.view?.ball?.age !== 0)
  else assert.equal(digest(other.first), digest(stock.frames[tick].intents[index]))
  const actual = effects(stock, index, tick, clock, loss)
  const alternative = effects(other, index, tick, clock, loss)
  const commonEnd = Math.min(actual.lastLive, alternative.lastLive)
  const first: Record<string, number> = {}
  for (let t = tick; t <= commonEnd; t++) {
    const a = stock.frames[t], b = other.frames[t]
    if (movement(a.intents[index], b.intents[index]).changed) first.request ??= t
    if (!equal(a.players[index], b.players[index])) first.body ??= t
    if (!equal(a.ball, b.ball)) first.ball ??= t
    if (!equal(stock.batches[t], other.batches[t])) first.events ??= t
  }
  const a = actual.entry.seconds, b = alternative.entry.seconds
  const delay = a !== null && b !== null ? b - a : null
  return { arm, tick, id, last, commonEnd, prefix: key, view: digest(view), otherView: digest(other.view),
    ballAge: other.view?.ball?.age ?? null, first, computed: other.first,
    delivered: other.frames[tick].intents[index], actual, alternative, delay,
    withinTime: delay === null ? null : delay <= .2 + 1e-9 }
}
