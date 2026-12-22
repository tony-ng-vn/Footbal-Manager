import assert from 'node:assert/strict'
import test from 'node:test'
import { DT, GRAVITY, type Ball } from '../src/physics/types.ts'
import { bootHeight, yieldToBall } from '../src/small-match/ankle.ts'
import { type Boot, type Runner, type Intent } from '../src/small-match/model.ts'
import { stepBall } from '../src/small-match/rules/contact.ts'

const v = (x = 0, y = 0, z = 0) => ({ x, y, z })
const player: Runner = { id: 'block', team: 0, number: 6, keeper: false, x: -.4, y: 0, vx: 0, vy: 0, facing: 0 }
const hold: Intent = { action: 'hold', target: player, facing: 0, swing: 0, reason: 'Wait.' }
const boot: Boot = { x: 0, y: 0, phase: 0, swing: 0, plant: -1 }

test('the top reacts vertically to a descending ball and supports it until release', () => {
  for (const x of [0, -.08, .08]) {
    let ball: Ball = { position: v(x, 0, .124), velocity: v(0, 0, -1), spin: v() }
    const spent = new Set<number>(), ankles = new Map()
    let impacts = 0
    for (let i = 0; i < 24; i++) {
      const end = [boot]
      const result = stepBall(ball, [player], [hold], { start: [boot], end, spent, ankles }, 0)
      ball = result.ball
      if (i === 0) {
        assert.deepEqual(result.contacts.map(c => c.kind), ['touch'])
        assert(ball.velocity.z > 0)
      }
      assert.equal(ball.velocity.x, 0)
      assert(ball.position.z >= bootHeight - 1e-9)
      yieldToBall(ankles, end, ball)
      assert.equal(ankles.size, 0)
      impacts += result.contacts.length
    }
    assert.equal(impacts, 2)
    assert.equal(ball.position.z, bootHeight)
    assert.equal(ball.velocity.z, 0)
    const end = [{ ...boot, x: x > 0 ? -.12 : .12 }]
    const release = stepBall(ball, [player], [hold], { start: [boot], end, spent }, 0)
    assert.deepEqual(release.contacts, [])
    assert(release.ball.position.z < bootHeight && release.ball.velocity.z < 0)
  }
})

test('a diagonal drop onto the top cannot become a lateral strike', () => {
  const ball = { position: v(.08, 0, .124), velocity: v(-1, 0, -1), spin: v() }
  const spent = new Set<number>()
  const result = stepBall(ball, [player], [{ ...hold, swing: 5 }],
    { start: [boot], end: [{ ...boot, swing: 5 }], spent }, 0)
  assert.deepEqual(result.contacts.map(c => c.kind), ['touch'])
  assert(result.ball.velocity.z > 0 && result.ball.velocity.x < 0)
  assert.equal(spent.size, 0)
})

test('gravity takes over at the instant the supporting foot leaves', () => {
  for (const side of [-1, 1]) {
    const ball = { position: v(.08 * side, 0, bootHeight), velocity: v(), spin: v() }
    const end = [{ ...boot, x: -.04 * side }]
    const result = stepBall(ball, [player], [hold], { start: [boot], end, spent: new Set() }, 0)
    assert.deepEqual(result.contacts, [])
    const falling = DT / 2
    assert(Math.abs(result.ball.velocity.z + GRAVITY * falling) < 1e-9)
    assert(Math.abs(result.ball.position.z - (bootHeight - GRAVITY * falling ** 2 / 2)) < 1e-10)
  }
})

test('a second foot meeting a supported ball cannot turn the top into a lateral wall', () => {
  for (const order of [[0, 1], [1, 0]]) {
    const ball = { position: v(0, 0, bootHeight), velocity: v(), spin: v() }
    const start = order.map(i => ({ ...boot, x: i ? .22 : -.08 }))
    const end = order.map(i => ({ ...boot, x: i ? .22 - 3 * DT : -.08 }))
    const players = order.map(i => ({ ...player, id: String(i) }))
    const result = stepBall(ball, players, [hold, hold], { start, end, spent: new Set() }, 0)
    assert.deepEqual(result.contacts.map(c => players[c.index].id), ['1'])
    assert.equal(result.contacts[0].incident.position.z, bootHeight)
    assert.equal(result.contacts[0].incident.velocity.z, 0)
    assert(result.ball.velocity.x < -3)
    assert.equal(result.ball.position.z, bootHeight)
  }
})
