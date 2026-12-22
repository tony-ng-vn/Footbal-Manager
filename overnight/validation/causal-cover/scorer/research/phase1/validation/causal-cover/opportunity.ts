import assert from 'node:assert/strict'
import type { Belief, MatchEvent, Point, Runner } from '../../../../src/small-match/model.ts'
import { cover, timeline } from '../danger.ts'
import { gap } from '../motion.ts'
import { read, type Tape } from './game.ts'

export function joint(view: Belief, winner: string) {
  const { self, others, ball } = view
  if (!ball || ball.age !== 0 || view.restart) return false
  const rival = others.find(p => p.id === winner && p.team !== self.team && p.age === 0)
  if (!rival) return false
  const d = gap(rival, ball)
  if (d >= .9 || gap(self, ball) <= d + .1) return false
  return !others.some(p => p.team === self.team
    ? gap(p, ball) + 2 * p.age <= d + .1
    : p.age === 0 && p.id !== winner && gap(p, ball) <= d)
}

// Distances to an infinite ray would reward running behind the passer.
// Projection must be inside the pass, away from both duelling endpoints.
export function laneGap(p: Point, ball: Point, receiver: Point) {
  const dx = receiver.x - ball.x, dy = receiver.y - ball.y, length = Math.hypot(dx, dy)
  if (length < 2) return null
  const along = ((p.x - ball.x) * dx + (p.y - ball.y) * dy) / length
  if (along < 1 || along > length - 1) return null
  return Math.abs((p.x - ball.x) * dy - (p.y - ball.y) * dx) / length
}

// Commit to an outlet using only this player's tracks before seeing the
// requested target, the later trajectory, or the eventual recipient.
export function outlet(v: Belief, carrier: string, sign: number) {
  const { self, ball, others } = v
  if (!ball || ball.age !== 0) return null
  return others.flatMap(p => {
    if (p.team === self.team || p.id === carrier || p.keeper || p.age > .25 ||
        (p.x - ball.x) * sign >= 0) return []
    const length = gap(p, ball), distance = laneGap(self, ball, p)
    if (length < 4 || length > 23 || distance === null || distance > 9) return []
    return [{ id: p.id, age: p.age, distance, length, x: p.x, y: p.y }]
  }).sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id))[0] ?? null
}

const contact = (e: MatchEvent) => e.kind === 'touch' || e.kind === 'strike'
const before = (seconds: number) => Math.ceil(seconds * 20 - 1e-8) - 1
const first = (start: number, end: number, condition: (tick: number) => boolean) => {
  for (let t = start; t <= end; t++) if (condition(t)) return t
  return null
}

export function opportunities(tape: Tape) {
  const { frames, events, fixture } = tape, last = frames.length - 1
  const readings = new Map<number, ReturnType<typeof read>>()
  return timeline(events, last).losses.flatMap(loss => {
    const old = cover(frames, loss), { previous, gain, stop } = loss
    const winner = gain.player!, pre = frames[old.tick - 1]
    const order = pre.players.map((p, index) => ({ p, index }))
      .filter(({ p }) => !p.keeper && p.team === previous.team && p.id !== previous.player)
      .sort((a, b) => gap(a.p, pre.ball) - gap(b.p, pre.ball) || a.p.id.localeCompare(b.p.id))
    assert.equal(order[0].p.id, old.runner)
    const horizon = Math.min(last, Math.floor((gain.time + 3) * 20 + 1e-8), before(stop))
    const follow = events.filter(e => e.time > gain.time && e.time < stop && e.time <= gain.time + 3)
    const change = follow.find(e => e.kind === 'strike' || (contact(e) && e.player !== winner))
    const end = Math.min(horizon, change ? before(change.time) : Infinity)
    const reason = change ? (change.kind === 'strike' ? 'strike' : 'other touch') :
      stop <= gain.time + 3 ? 'regain or whistle' : last / 20 < gain.time + 3 ? 'clip' : 'horizon'
    const prior = events.findLast(e => e.time < gain.time && e.team === previous.team && contact(e))
    const earliest = Math.max(1, old.tick - 15, Math.floor(Math.max(previous.time, prior?.time ?? 0) * 20) + 1)
    const pass = follow.find(e => e.team === gain.team && e.kind === 'strike' && e.action === 'pass')
    const next = pass && follow.find(e => e.time > pass.time && contact(e))
    const passEnd = Math.min(horizon, next ? before(next.time) : Infinity)
    const sign = previous.team === 0 ? fixture.homeDirection : -fixture.homeDirection
    return order.slice(0, 2).map(({ p, index }, n) => {
      if (!readings.has(index)) readings.set(index, read(tape, index, last))
      const reading = readings.get(index)!
      const at = (t: number) => joint(reading.beliefs[t], winner)
      const early = first(earliest, old.tick - 1, at)
      const ongoing = early !== null && early === earliest && at(early - 1)
      const cue = first(old.tick, end, at)
      const roll = pass ? first(Math.floor(pass.time * 20) + 1,
        Math.min(passEnd, Math.floor((pass.time + .75) * 20)), t => {
          const b = reading.beliefs[t].ball
          return b?.age === 0 && Math.hypot(b.vx, b.vy) >= 3 && gap(b, pass.position) >= 1
        }) : null
      const scene = (t: number) => frames[t].players[index]
      const missing = cue !== null ? null : end < old.tick ? 'cut before first sample' :
        first(old.tick, end, t => reading.beliefs[t].ball?.age === 0) === null ? 'no fresh ball' :
        first(old.tick, end, t => reading.beliefs[t].others.some(q => q.id === winner && !q.age)) === null
          ? 'no fresh carrier' : 'no clear joint sight'
      return { loss, old, index, rank: n + 1, id: p.id, winner, sign, reading, early, ongoing, cue, missing, end, reason,
        initial: gap(p, pre.ball), atLoss: gap(scene(old.tick), frames[old.tick].ball), change: change ?? null,
        pass: pass ?? null, roll, passEnd, next: next ?? null,
        runnerTouch: follow.find(e => contact(e) && e.player === p.id)?.time ?? null,
        stop: events.find(e => e.time === stop && !contact(e)) ?? null }
    })
  })
}
export type Opportunity = ReturnType<typeof opportunities>[number]

export function heading(p: Runner, threat: Point) {
  const bearing = Math.atan2(threat.y - p.y, threat.x - p.x)
  const travel = Math.hypot(p.vx, p.vy) < .1 ? null : Math.atan2(p.vy, p.vx)
  const toward = (a: number) => Math.cos(a - bearing) >= Math.cos(Math.PI / 6)
  return { bearing, travel, facing: p.facing, facingThreat: toward(p.facing),
    travellingToward: travel === null ? null : toward(travel) }
}
