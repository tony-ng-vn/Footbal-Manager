import assert from 'node:assert/strict'
import test from 'node:test'
import { DT, RADIUS } from '../src/physics/types.ts'
import { yieldToBall } from '../src/small-match/ankle.ts'
import { drill, request, rolling, runner } from '../research/contact/drills.ts'
import { spinDecay } from '../src/physics/motion.ts'
import { simulate } from '../src/small-match/engine.ts'
import { field, type Boot, type Brain, type Intent, type Motor, type Runner } from '../src/small-match/model.ts'
import { firstExit } from '../src/small-match/rules/boundary.ts'
import { stepBall } from '../src/small-match/rules/contact.ts'
import { TICK_HZ } from '../src/types.ts'

test('the whole ball must cross between the posts and under the bar at the first exit', () => {
  const line = field.length / 2 + RADIUS
  const inside = { x: line - .06, y: 0, z: 0 }
  const through = { ...inside, x: line + .06 }
  assert.equal(firstExit(inside, { ...inside, x: line - .01 }, 0), undefined)
  // The centre is outside the mouth at the end of the step, inside at the crossing.
  const goal = firstExit({ ...inside, y: 1.72 }, { ...through, y: 2.02 }, 1)!
  assert.equal(goal.kind, 'goal')
  assert.equal(goal.team, 0) // Own goal.
  assert.equal(goal.position.x, line)
  assert(Math.abs(goal.position.y - 1.87) < 1e-9)
  assert.deepEqual(goal.next, { kind: 'kickoff', team: 1, spot: { x: 0, y: 0 } })
  for (const miss of [{ y: field.goalWidth / 2 - RADIUS / 2 }, { z: field.goalHeight - RADIUS }]) {
    const out = firstExit({ ...inside, ...miss }, { ...through, ...miss }, 0)!
    assert.equal(out.kind, 'out')
    assert.equal(out.next.kind, 'goal-kick')
    assert.equal(out.next.team, 1)
  }
})

test('a diagonal exit at a corner uses the first line crossed and the last touching team', () => {
  const x = -field.length / 2, y = -field.width / 2
  const start = { x, y, z: 0 }
  const side = firstExit(start, { x: x - .12, y: y - .16, z: 0 }, 1)!
  assert.deepEqual(side.next, { kind: 'kick-in', team: 0, spot: { x, y } })
  const end = firstExit(start, { x: x - .16, y: y - .12, z: 0 }, 0)!
  assert.deepEqual(end.next, { kind: 'corner', team: 1, spot: { x, y } })
})

test('a boot one centimetre before the goal line saves the shot, one centimetre after is too late', () => {
  const line = field.length / 2 + RADIUS
  function block(offset: number, facing = Math.PI) {
    const ball = { position: { x: line - .04, y: 0, z: 0 }, velocity: { x: 12, y: 0, z: 0 },
      spin: { x: 0, y: 0, z: 0 } }
    const boot: Boot = { x: line + RADIUS + .1 + offset, y: 0, swing: 6, phase: 0, plant: 1 }
    const runner: Runner = { x: boot.x + .4, y: 0, vx: 0, vy: 0, facing: Math.PI,
      id: 'away-7', team: 1, number: 7, keeper: false }
    const intent: Intent = { action: 'pass', target: runner, facing, swing: 6, reason: 'Clear the line.' }
    return stepBall(ball, [runner], [intent], { start: [boot], end: [boot], spent: new Set() }, 0)
  }
  const save = block(-.01)
  assert.equal(save.contacts[0].kind, 'strike')
  assert(save.ball.velocity.x < 0 && !save.exit)
  assert.equal(block(-.01, 0).contacts[0].kind, 'touch')
  const late = block(.01)
  assert.equal(late.exit?.kind, 'goal')
  assert.equal(late.contacts.length, 0)
  assert.equal(late.ball.position.x, line)
})

test('a squeeze yields both feet and only an off-centre ball escapes, independent of roster order', () => {
  function squeeze(y: number, order: number[]) {
    const zero = { x: 0, y: 0, z: 0 }
    const players = order.map((sign): Runner => ({ id: String(sign), x: .566 * sign, y, vx: -6 * sign, vy: 0,
      team: sign < 0 ? 0 : 1, number: 8, keeper: false, facing: sign < 0 ? 0 : Math.PI }))
    const intents = players.map((p): Intent => ({ action: 'press', target: zero, facing: p.facing,
      swing: 0, reason: 'Close down.' }))
    const start = order.map((sign): Boot => ({ x: .216 * sign, y, swing: 0, phase: 0, plant: 1 }))
    const end = start.map((b, i) => ({ ...b, x: b.x + players[i].vx * DT }))
    const { ball, contacts } = stepBall({ position: zero, velocity: zero, spin: zero },
      players, intents, { start, end, spent: new Set() }, 0)
    yieldToBall(new Map(), end, ball)
    assert.equal(contacts.length, 2)
    for (const b of end) assert(Math.hypot(b.x - ball.position.x, b.y - ball.position.y) > .20)
    return ball.velocity
  }
  assert.equal(squeeze(0, [1, -1]).x, 0)
  const glancing = squeeze(.06, [1, -1])
  assert(glancing.y < 0)
  assert.deepEqual(squeeze(.06, [-1, 1]), glancing)
})

// A test double walks straight to a requested spot, then stays there.
// The engine still has to sweep the boot and resolve every impulse and restart.
const walk: Motor = () => (players, intents) => players.map((p, i) => {
  const { target, facing, swing } = intents[i]
  const dx = target.x - p.x, dy = target.y - p.y
  const rate = Math.min(1 / DT, 2 / (Math.hypot(dx, dy) || 1))
  p.vx = dx * rate
  p.vy = dy * rate
  p.x += DT * p.vx
  p.y += DT * p.vy
  p.facing = facing
  return { x: p.x + .4 * Math.cos(facing), y: p.y + .4 * Math.sin(facing), swing, phase: 0, plant: -1 }
})

const shoot: Brain = () => ({ self, ball, restart }) => {
  const { x, y, facing } = self
  if (self.id !== restart?.taker) return { target: { x, y }, facing, swing: 0, action: 'hold', reason: 'Wait.' }
  const sign = self.team ? -1 : 1
  return { target: { x: ball.x - sign * .5, y: ball.y }, facing: sign > 0 ? 0 : Math.PI,
    swing: 12, action: 'shoot', reason: 'Drive through the centre.' }
}

test('each end scores for its attacker, then the conceding team actually takes the next kickoff', () => {
  for (const seed of [2, 3]) {
    const { frames, events } = simulate({ seed, seconds: 5, brains: [shoot, shoot], motor: walk })
    const team = seed % 2
    const [opening, strike, goal, restart, reply] = events
    assert.equal(opening.kind, 'restart')
    assert.equal(strike.kind, 'strike')
    assert.equal(strike.player, opening.player)
    assert.equal(strike.decisionTick, Math.floor(strike.time * TICK_HZ))
    assert(strike.time > 0 && strike.speed! > 12)
    assert.equal(goal.kind, 'goal')
    assert.equal(goal.team, team)
    assert.equal(goal.position.x, (team ? -1 : 1) * (field.length / 2 + RADIUS))
    assert.equal(restart.restart, 'kickoff')
    assert.equal(restart.team, 1 - team)
    assert.equal(reply.kind, 'strike')
    assert.equal(reply.player, restart.player)
    assert(reply.time > restart.time)
    assert(events.every((e, i) => !i || e.time >= events[i - 1].time))
    const placed = frames[Math.round(restart.time * TICK_HZ)]
    assert.equal(placed.score[team], 1)
    assert.deepEqual(placed.ball, { x: 0, y: 0, z: 0 })
    assert.equal(placed.restart?.taker, restart.player)
    assert.equal(frames[0].score[team], 0)
  }
})

test('the referee waits for a player to return, even when the next taker tries to kick early', () => {
  const advance: Brain = () => {
    const decide = shoot()
    return sight => {
      const { self, restart, tick } = sight
      if (self.id !== 'home-8' || restart?.taker === self.id) return decide(sight)
      return { ...decide(sight), target: { x: tick < 4 * TICK_HZ ? 1 : -1, y: 2 } }
    }
  }
  const { frames, events } = simulate({ seed: 2, seconds: 6, brains: [advance, shoot], motor: walk })
  const waiting = frames[4 * TICK_HZ]
  assert.equal(waiting.restart?.waiting, true)
  assert.deepEqual(waiting.ball, { x: 0, y: 0, z: 0 })
  assert.ok(waiting.intents.some(i => i.swing > 0))
  const reply = events.find(e => e.kind === 'strike' && e.team === 1)!
  assert.ok(reply.time > 4)
  const f = frames[Math.floor(reply.time * TICK_HZ)]
  assert.ok(f.players.find(p => p.id === 'home-8')!.x <= 0)
})

test('the achieved swing decides speed and an independent ball can roll out of control', () => {
  const gentle: Motor = () => {
    const step = walk()
    return (players, intents) => step(players, intents).map(b => ({ ...b, swing: Math.min(.9, b.swing) }))
  }
  const run = () => simulate({ seed: 2, seconds: 2, brains: [shoot, shoot], motor: gentle })
  const replay = run()
  assert.deepEqual(run(), replay)
  const [, strike, control] = replay.events
  assert.equal(strike.kind, 'strike')
  assert(strike.speed! > 0 && strike.speed! < 1.6)
  assert.equal(control.kind, 'control')
  assert(control.time - strike.time >= .2)
  const held = replay.frames.find(f => f.control === strike.player)!
  const end = replay.frames.at(-1)!
  assert(end.ball.x > held.ball.x)
  assert.equal(end.control, undefined)
})

test('continuing to walk behind a soft tap records every follow-up impulse', () => {
  const push: Brain = () => {
    const decide = shoot()
    return sight => {
      const intent = decide(sight)
      if (sight.self.id === 'home-8') {
        intent.target.x = 2
        intent.swing = Math.min(.5, intent.swing)
      }
      return intent
    }
  }
  const { events } = simulate({ seed: 2, seconds: 1, brains: [push, push], motor: walk })
  const taps = events.filter(e => e.kind === 'touch')
  assert(taps.some((e, i) => i && e.time - taps[i - 1].time < .1))
  assert(taps.every(e => e.player === 'home-8' && e.speed! > 0))
})

test('a ball pinched between two planted feet cannot spend the same swing twice', () => {
  const contest: Brain = () => ({ self, tick, recovering }) => {
    const { x, y, facing } = self
    const near = self.number === 8
    const t = tick / TICK_HZ
    if (t === 3.05 || t === 3.15) assert.equal(recovering, near)
    if (t === 3.4) assert.equal(recovering, false)
    const ready = near && ((t >= 3 && t < 3.2) || t >= 3.45)
    return { target: near ? { x: self.team ? .6 : -.6, y: 0 } : { x, y },
      facing, swing: ready ? 10 : 0, action: 'shoot', reason: 'Contest a loose ball.' }
  }
  // A momentary loss of support during the first request cannot reload it.
  const interrupted: Motor = () => {
    const move = walk()
    let step = 0
    return (players, commands) => {
      const feet = move(players, commands)
      if (++step === Math.round(3.1 / DT)) for (const foot of feet) foot.swing = 0
      return feet
    }
  }
  const { events } = simulate({ seed: 2, seconds: 3.7, brains: [contest, contest], motor: interrupted })
  for (const id of ['home-8', 'away-8']) {
    const strikes = events.filter(e => e.kind === 'strike' && e.player === id)
    // Already in contact, the impulse belongs to the new decision, never before it.
    assert.deepEqual(strikes.map(e => e.time), [3, 3.45])
    assert(events.some(e => e.kind === 'touch' && e.player === id))
  }
})

test('a full minute with no plant cannot release a dead ball or leak state between sensors', () => {
  let count = 0
  const independent: Brain = () => {
    const decide = shoot()
    const id = ++count
    let tick = 0
    return sight => {
      assert.equal(sight.tick, tick++)
      assert.equal(sight.others.length, 5)
      assert.equal(sight.ball.x, 0)
      assert.equal(sight.restart?.spot.y, 0)
      const intent = decide(sight)
      sight.self.x = sight.others[0].x = sight.ball.x = sight.restart!.spot.y = Infinity
      return { ...intent, reason: String(id) }
    }
  }
  const noPlant: Motor = () => {
    const step = walk()
    return (players, intents) => step(players, intents).map(b => ({ ...b, plant: 0 }))
  }
  const { frames, events } = simulate({ seed: 10, brains: [independent, independent], motor: noPlant })
  assert.equal(count, 6)
  assert.equal(frames.length, 1201)
  assert(frames.every((f, i) => f.tick === i && f.ball.x === 0 && f.players.every(p => Number.isFinite(p.x))))
  assert.deepEqual(events.map(e => e.kind), ['restart'])
  assert.equal(frames[0].restart?.spot.y, 0)
})

test('the recorded turn uses the incoming spin until the ball actually hits the post', () => {
  const ball = rolling(15.71, 2.05, 20)
  ball.spin.z = 40
  const { options, from } = drill({ players: [runner(0, 0)], ball, seconds: 1 / TICK_HZ, command: p => request(p, 0) })
  let turn = 0, outgoing = 0
  const replay = simulate(options, { from, turn(step, x, y, z) { if (!step) turn = z },
    inspect(step, state) { if (step === 1) outgoing = state.spin.z } })
  const time = replay.frameHits![0].time
  assert(time > DT / 2 && time < DT && outgoing > 0 && outgoing < 25)
  const incoming = Math.fround(40 * spinDecay(2.4, time))
  assert(Math.abs(turn - (incoming * time + outgoing * (DT - time))) < 1e-8)
})

test('a spent swing can recover while the referee waits for a player to return', () => {
  for (const held of [false, true]) {
    const players = [runner(-1, 0), runner(-3, 2, 0, 0, 1)]
    const { options, from } = drill({ players, ball: rolling(0, 0), seconds: 1 / TICK_HZ,
      command: p => request(p, 0, held ? 8 : 0) })
    from.restart = { kind: 'kickoff', team: 0, taker: players[0].id, spot: { x: 0, y: 0 } }
    from.spent.add(0)
    const replay = simulate(options, { from, before(state) {
      if (state.tick === 1) assert.equal(state.spent.has(0), held)
    } })
    assert(replay.frames.every(f => f.restart?.waiting))
  }
})
