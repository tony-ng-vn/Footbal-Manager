import assert from 'node:assert/strict'
import test from 'node:test'
import { passTrial } from '../src/pass-policy.ts'
import { passStart, passOptions } from '../src/pass-scenarios.ts'
import { decisionTicks, finishPossession, recordPossession, startingWorld, type Observation } from '../src/possession.ts'
import { TICK_HZ } from '../src/types.ts'

test('identical kick, different cover yields control by either team or a loose deflection', () => {
  const outcomes = [8, 5, 7].map(y => recordPossession(startingWorld(482917, y)).at(-1)!)
  const [received, intercepted, loose] = outcomes
  for (const result of outcomes) {
    assert.deepEqual(result.touches[0], received.touches[0])
    assert.equal(result.touches[0].action, 'pass')
    const touch = result.touches[1]
    assert(touch.time > result.touches[0].time && touch.before > 0)
    assert(Math.abs(Math.hypot(touch.foot.x - touch.position.x, touch.foot.y - touch.position.y) - .21) < .001)
    if (result.control) {
      assert.equal(result.control, touch.player)
      assert(result.frame.tick / TICK_HZ >= touch.time + .2)
    }
  }
  assert.equal(received.control, 'home-7')
  assert.equal(intercepted.control, 'away-3')
  assert.equal(loose.touches[1].player, 'away-3')
  assert.equal(loose.control, undefined)
})

test('decisions alone cannot move the ball and replay is independent of roster order', () => {
  const start = startingWorld(42)
  const samples = recordPossession(start)
  assert.deepEqual(recordPossession({ ...start, players: [...start.players].reverse() }), samples)
  assert(samples[0].decisions.some(d => d.intent.action === 'pass'))
  for (const s of samples.filter(s => !s.touches.length)) {
    assert.deepEqual(s.ball, start.ball)
    assert.equal(s.control, undefined)
  }
  // With no receiver or defender the same free ball must be able to roll past.
  const during = samples.find(s => s.touches.length === 1)!
  const free = recordPossession({ players: [], ball: during.ball }).at(-1)!
  assert.equal(free.touches.length, 0)
  assert.equal(free.control, undefined)
  assert(free.ball.position.x > start.players[1].x)
})

test('a falling ball keeps independent vectors and a strike replaces them for later frames', () => {
  const start = startingWorld(42)
  start.ball.position.z = .17
  const zero = { x: 0, y: 0, z: 0, data: new Float32Array([7]) }
  start.ball.velocity = start.ball.spin = zero
  const original = structuredClone(start)
  const samples = recordPossession(start)
  assert.deepEqual(start, original)
  assert.deepEqual(samples[0].ball, original.ball)
  assert(samples[1].ball.velocity.z < 0)
  assert.deepEqual(samples[1].ball.spin, zero)
  assert(samples.some(s => s.ball.velocity.z > 0))
  const struck = samples.filter(s => s.touches.length)
  assert(struck.length > 0)
  assert(struck.every(s => !('data' in s.ball.velocity) && !('data' in s.ball.spin)))
})

test('headless labels match replay when a later approach saves or costs a pass', () => {
  for (const seed of [12690, 12387]) {
    const start = passStart(seed)
    const now = passTrial(seed, 'Rule').samples.at(-1)!
    const later = passTrial(seed, 'Best').samples.at(-1)!
    assert.deepEqual(now, finishPossession(start, passOptions(0)))
    assert.deepEqual(later, finishPossession(start, passOptions(7)))
    assert(Math.abs(later.touches[0].time - now.touches[0].time - .35) < 1e-8)
    assert.deepEqual([now.control, later.control],
      seed === 12690 ? ['away-3', 'home-7'] : ['home-7', 'away-3'])
  }
})

test('a headless policy can keep and edit sightings without changing later decisions', () => {
  const start = passStart(83167, true, true)
  start.players.reverse()
  const initial = structuredClone(start)
  const replay = recordPossession(start, passOptions(4))
  const held: Observation[] = []
  const end = finishPossession(start, { ...passOptions(0), shouldStart(seen) {
    held.push(seen)
    assert(!seen.others.some(p => p.id === seen.self.id))
    if (held.length === 2) {
      seen.self.x = Infinity
      seen.others[0].y = Infinity
      seen.others.length = 0
      seen.position.x = Infinity
    }
    return held.length === 3
  } })
  assert.equal(held.length, 3)
  for (const i of [0, 2]) {
    assert.deepEqual(held[i], replay[decisionTicks[i]].decisions.find(d => d.seen.self.id === 'home-8')!.seen)
  }
  assert.deepEqual(end, replay.at(-1))
  assert.deepEqual(start, initial)
})

test('recording through a tick includes its live decision and stops before the next one', () => {
  const start = passStart(74000088)
  for (const tick of [0, 4]) {
    let calls = 0
    const prefix = recordPossession(start, { ...passOptions(0, 2), shouldStart() {
      return ++calls === 3
    } }, tick)
    assert.equal(calls, tick / 2 + 1)
    assert.deepEqual(prefix, recordPossession(start, passOptions(4, 2)).slice(0, tick + 1))
  }
  for (const invalid of [-1, 1.5, NaN, Infinity]) {
    assert.throws(() => recordPossession(start, undefined, invalid), RangeError)
  }
})

test('a recording limit cannot extend play beyond early control', () => {
  const start = startingWorld(1, 0)
  start.players[2].x = -5.8
  const options = passOptions(20, 0)
  const full = recordPossession(start, options)
  assert.equal(full.at(-1)!.control, 'away-3')
  assert.ok(full.at(-1)!.frame.tick < 20)
  assert.deepEqual(recordPossession(start, options, 20), full)
})

test('reconsideration sees only live snapshots, commits once, and can miss the opportunity', () => {
  const start = passStart(501)
  const fixed = recordPossession(start, passOptions(8))
  let calls = 0
  const replay = recordPossession(start, { ...passOptions(0), shouldStart(seen) {
    const tick = decisionTicks[calls++]
    assert.deepEqual(seen, fixed[tick].decisions.find(d => d.seen.self.id === 'home-8')!.seen)
    seen.self.x = Infinity // A policy cannot rewrite the replay or alter its own approach.
    return tick === 8
  } })
  assert.equal(calls, 5)
  assert.deepEqual(replay, fixed)

  for (const close of [false, true]) {
    const world = startingWorld(1, 0)
    if (close) world.players[2].x = -5.8
    calls = 0
    const end = finishPossession(world, { ...passOptions(0, 0), shouldStart() { calls++; return false } })
    assert.equal(calls, decisionTicks.filter(tick => tick < end.frame.tick).length)
    assert.equal(end.control, close ? 'away-3' : undefined)
    assert(!end.touches.some(t => t.action === 'pass'))
  }
})
