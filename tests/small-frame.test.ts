import assert from 'node:assert/strict'
import test from 'node:test'
import type { Ball } from '../src/physics/types.ts'
import type { Boot, Runner, Team } from '../src/small-match/model.ts'
import { stepBall } from '../src/small-match/rules/contact.ts'
import { frameImpact } from '../src/small-match/rules/frame.ts'

const v = (x = 0, y = 0, z = 0) => ({ x, y, z })
const free = (ball: Ball, last: Team = 0) =>
  stepBall(ball, [], [], { start: [], end: [], spent: new Set() }, last)

test('fast shots reflect off the front faces before the line, spin grips, tangents pass', () => {
  for (const side of [-1, 1]) {
    const ball = { position: v(side * 15.8, 2.05), velocity: v(side * 20), spin: v(0, 0, side * 40) }
    const hit = frameImpact(ball, { ...ball, position: v(side * 16.2, 2.05) }, .02, Infinity, b => structuredClone(b))!
    assert.equal(hit.frame.part, 'post')
    assert(Math.abs(hit.frame.fraction - .1) < 1e-12)
    assert(Math.abs(hit.ball.velocity.x + side * 14.4) < 1e-9)
    assert(hit.ball.velocity.y < 0 && Math.abs(hit.ball.spin.z) < 40)
    for (const [y, z, part] of [[2.05, 0, 'post'], [0, 1.95, 'bar']] as const) {
      const result = free({ position: v(side * 15.8, y, z), velocity: v(side * 40), spin: v() })
      assert(!result.exit && !result.contacts.length)
      assert.equal(result.frameHits?.[0].part, part)
      assert(result.ball.velocity.x * side < 0)
    }
    const tangent = free({ position: v(side * 15.8, 1.89), velocity: v(side * 40), spin: v() })
    assert(!tangent.frameHits)
    assert.equal(tangent.exit?.kind, 'goal')
  }
})

test('post rebounds can enter play, score or go out without changing who touched last', () => {
  for (const side of [-1, 1]) {
    for (const last of [0, 1] as const) {
      for (const y of [1.9, 2.2]) {
        const first = free({ position: v(15.8, side * y), velocity: v(35), spin: v() }, last)
        assert(first.frameHits?.length === 1 && !first.contacts.length)
        const exit = first.exit ?? free(first.ball, last).exit
        assert.equal(exit?.kind, y < 2 ? 'goal' : 'out')
        assert.equal(exit?.next.kind, y < 2 ? 'kickoff' : last ? 'corner' : 'goal-kick')
      }
    }
    const seam = free({ position: v(16, side * 1.89, 1.78), velocity: v(0, side * 10, 10), spin: v() })
    assert.deepEqual(seam.frameHits?.map(h => h.part).sort(), ['bar', 'post'])
    assert(seam.ball.velocity.y * side < 0 && seam.ball.velocity.z < 0)
    const graze = free({ position: v(15.95, side * 1.89, 1.78), velocity: v(15, side * 25, .01),
      spin: v(side * 100, 0, 0) })
    assert(graze.frameHits?.some(h => h.part === 'post'))
    assert(graze.ball.velocity.y * side < 0)
  }
  const resting = free({ position: v(16, 0, 2.11), velocity: v(), spin: v() })
  assert(!resting.frameHits && resting.ball.velocity.z === 0 && resting.ball.position.z === 2.11)
  // The ball can also touch the back edge *after* scoring. Stop at the line.
  const over = free({ position: v(16.105, 1.85), velocity: v(5, 35), spin: v() })
  assert.equal(over.exit?.kind, 'goal')
  assert(!over.frameHits)
})

test('a boot wins only before the frame, and one rebound can reach another boot', () => {
  const shot = { position: v(15.75, 2.05), velocity: v(32), spin: v() }
  function withBoot(x: number) {
    const boot: Boot = { x, y: 2.05, swing: 0, phase: 0, plant: 1 }
    const runner: Runner = { ...v(x, 2.05), vx: 0, vy: 0, facing: Math.PI, team: 1, number: 7,
      id: 'away-7', keeper: false }
    return stepBall(shot, [runner], [{ action: 'hold', target: runner, facing: Math.PI, swing: 0,
      reason: 'Block' }], { start: [boot], end: [boot], spent: new Set() }, 0)
  }
  const before = withBoot(15.84 + .21 - .01), after = withBoot(15.84 + .21 + .01)
  assert(before.contacts.length && !before.frameHits)
  assert(!after.contacts.length && after.frameHits?.length === 1)
  const back = withBoot(15.53)
  assert(back.frameHits && back.frameHits[0].fraction < back.contacts[0].fraction)
})

test('two pressing feet can pin the ball to a post without an endless series of rebounds', () => {
  const x = 15.8399, y = 2.05
  const players = [.7, -.7].map((a, i): Runner => ({ x: x - .616 * Math.cos(a), y: y - .616 * Math.sin(a),
    vx: 0, vy: 0, facing: a, id: 'press-' + i, team: i ? 1 : 0, number: 7, keeper: false }))
  const feet = (t: number) => players.map(({ facing }, i): Boot => {
    const gap = .216 - (i ? .75 : 3) * t
    return { x: x - gap * Math.cos(facing), y: y - gap * Math.sin(facing), swing: 0, phase: 0, plant: 1 }
  })
  const intents = players.map(p => ({ action: 'press' as const, target: { x, y }, facing: p.facing,
    swing: 0, reason: 'Close down.' }))
  const result = stepBall({ position: v(x, y), velocity: v(2.5), spin: v() }, players, intents,
    { start: feet(0), end: feet(1 / 120), spent: new Set() }, 0)
  assert(result.frameHits?.length && result.contacts.some(c => c.index === 0) && result.contacts.some(c => c.index === 1))
  assert(!result.exit && result.ball.position.x <= 15.84 && result.ball.velocity.y > 0)
})
