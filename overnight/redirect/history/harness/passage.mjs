import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { makeBrain, match, measure, reference, stream, substeps } from './tap.mjs'
import { motor } from '../../../src/small-match/movement.ts'
import { copyIntent } from '../../../src/small-match/model.ts'
import { makeSupport, support } from '../../../src/small-match/team.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { DT } from '../../../src/physics/types.ts'
import { prepare } from './prepare.ts'

export const hz = TICK_HZ
export const stepRate = substeps * hz
assert.equal(stepRate, 1 / DT)
export const digest = v => createHash('sha256').update(JSON.stringify(v)).digest('hex')
export const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const norm = v => Math.hypot(v.x, v.y)
export const delta = (a, b) => ({ x: b.x - a.x, y: b.y - a.y })
export const degrees = (a, b) => Math.atan2(Math.abs(a.x * b.y - a.y * b.x), a.x * b.x + a.y * b.y) * 180 / Math.PI
export const stop = e => ['out', 'goal', 'offside', 'second-touch', 'restart'].includes(e.kind)
export const hit = e => e.kind === 'strike' || e.kind === 'touch'
export const named = i => i.reason.match(/^(?:Lead |Play first time to )([a-z]+-\d+)/)?.[1]
export const onBall = e => e.kind === 'strike' && e.commanded
export const options = game => ({ home: game.home ?? 1, offside: game.size === 11 })
export const playerIntent = (frame, id) => frame.intents[frame.players.findIndex(p => p.id === id)]

function fixture(game) {
  const setup = reference(game.seed)
  setup.homeDirection = game.home ?? 1
  if (game.low) Object.assign(setup.teams[1].plan, { press: .35, line: -3 })
  return setup
}

export function schedule(game) {
  if (game.size === 11) return match(fixture(game), { seconds: game.seconds })
  const away = game.low ? makeSupport({ range: 5, depth: .7 }) : support
  return stream({ seed: game.seed, seconds: game.seconds, brains: [makeBrain(support), makeBrain(away)], motor })
}

// The trace never enters the decision. Keep only the request and private
// observation needed for a possible fork. Capture a full witness on demand.
export function play(game, intervention, watch, generator = schedule) {
  const frames = [], events = [], impacts = [], receives = new Map(), watches = [], changes = [], posts = []
  const decisions = (view, intent, swing) => {
    if (intent.action === 'receive') receives.set(view.tick + '/' + view.self.id, { view, intent, swing })
    if (watch === view.self.id) watches[view.tick] = { view, intent, swing }
    return intervention?.(view, intent, swing)
  }
  function record(step, result, before, boots, players, intents) {
    for (const c of result.contacts) {
      const { index: i, fraction: f } = c
      const boot = boots[i], p = players[i], intent = intents[i]
      const x = before[i].x * (1 - f) + boot.x * f, y = before[i].y * (1 - f) + boot.y * f
      const normal = delta({ x, y }, c.position)
      const facing = { x: Math.cos(p.facing), y: Math.sin(p.facing) }
      const point = { x: p.x - (1 - f) * DT * p.vx, y: p.y - (1 - f) * DT * p.vy }
      impacts.push({
        id: p.id, kind: c.kind, step, substep: step % substeps, fraction: f,
        tick: Math.floor(step / substeps), incident: c.incident.velocity, afterStep: result.ball.velocity,
        prepared: c.prepared, plant: boot.plant, swing: boot.swing, facing: p.facing,
        cone: degrees(normal, facing), foot: { x, y }, root: point, request: intent,
        single: result.contacts.length === 1 && !result.frameHits?.length
      })
    }
  }
  const roles = game.size === 11 ? fixture(game).teams.map(t => t.plan.roles) : null
  measure(decisions, record, () => {
    let n = 0
    for (const sample of generator(game)) {
      const { frame } = sample
      assert.equal(frame.tick, frames.length)
      frames.push(frame)
      if (sample.changes?.length) changes.push(...sample.changes)
      if (sample.frameHits) posts.push(...sample.frameHits)
      for (const event of sample.events) {
        if (!hit(event)) { events.push(event); continue }
        const c = impacts[n++]
        assert.equal(event.player, c.id)
        assert.equal(event.kind, c.kind)
        assert.equal(event.time, (c.step + c.fraction) / stepRate)
        assert.equal(event.action, c.request.action)
        assert.equal(event.decisionTick ?? c.tick, c.tick)
        const commanded = c.kind === 'strike' && c.request.swing > 0 && !!c.request.aim &&
          ['shoot', 'pass', 'carry'].includes(c.request.action)
        events.push({ ...event, c, commanded })
      }
    }
    assert.equal(n, impacts.length)
  })
  return { game, frames, events, receives, watches, changes, posts, roles }
}

export function deliveries(base, until) {
  const out = []
  for (const [i, e] of base.events.entries()) {
    if (e.time >= until || e.kind !== 'strike' || e.action !== 'pass') continue
    const root = base.frames[e.c.tick]
    const mate = named(e.c.request)
    const first = !root.restart && !base.events.slice(0, i).reverse().find(x => hit(x) || stop(x))
    out.push({ i, tick: e.c.tick, from: e.player, team: e.team, mate, at: e.time,
      restart: !!root.restart, unlinked: !!first, powered: e.commanded })
  }
  return out
}

// The fixed assignment is made at release, before seeing who will receive.
// The shadow can only schedule a fork while this delivery is still live.
export function screen(base, feed, settings = {}, filter = v => v) {
  const reads = []
  if (!feed.powered || !feed.mate) return { reads }
  const arm = prepare({ ...options(base.game), ...settings, report: r => reads.push(r) })
  const next = base.events.slice(feed.i + 1).find(e => hit(e) || stop(e))
  const limit = Math.min(Math.floor((feed.at + 3) * hz), base.frames.length - 1,
    next?.c?.tick ?? (next ? Math.ceil(next.time * hz) - 1 : Infinity))
  for (let t = feed.tick + 1; t <= limit; t++) {
    const seen = base.receives.get(t + '/' + feed.mate)
    if (!seen) continue
    const { view, intent, swing } = seen
    const ask = arm(filter(view), intent, swing)
    if (ask) return { reads, tick: t, ask }
  }
  return { reads }
}

// Repeat from kickoff. Stop after one decision episode. Only the named
// receiver can change and natural reactions start on the next observation.
export function fork(base, feed, screened, settings = {}, filter = v => v, generator = schedule, witness = false) {
  const { tick, ask } = screened
  const reads = []
  const arm = prepare({ ...options(base.game), ...settings, report: r => reads.push(r) })
  const original = base.receives.get(tick + '/' + feed.mate)
  const invoke = (view, usual, swing) => {
    if (view.self.id !== feed.mate || view.tick < tick) return
    const intent = arm(filter(view), usual, swing)
    if (view.tick === tick) {
      assert.deepEqual({ view, intent: usual, swing }, original)
      assert.deepEqual(intent, ask)
    }
    return intent
  }
  const seconds = Math.min(base.game.seconds, Math.ceil((feed.at + 7) * hz) / hz)
  const alt = play({ ...base.game, seconds }, invoke, witness ? feed.mate : undefined, generator)
  assert.deepEqual(alt.events[feed.i], base.events[feed.i])
  const frame = alt.frames[tick]
  const i = frame.players.findIndex(p => p.id === feed.mate)
  assert.deepEqual(frame.intents[i], ask)
  assert.deepEqual({ ...frame, intents: frame.intents.map((x, j) => j === i ? copyIntent(original.intent) : x) }, base.frames[tick])
  // Include every emitted command and event, even if it never touched a ball.
  const prefix = run => digest([run.frames.slice(0, tick), run.events.filter(e => (e.c?.tick ?? e.time * hz) < tick),
    run.changes.filter(a => a.tick <= tick), run.posts.filter(e => e.time < tick / hz)])
  const hash = prefix(base)
  assert.equal(prefix(alt), hash)
  return { alt, reads, hash }
}
