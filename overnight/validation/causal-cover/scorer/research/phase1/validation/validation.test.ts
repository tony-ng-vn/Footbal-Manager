import assert from 'node:assert/strict'
import test from 'node:test'
import { centred, measure, smooth, supported, type Sample } from './motion.ts'

test('a hole between valid endpoints masks both sources, including player substitutions', () => {
  const a = Array.from({ length: 11 }, (_, k) => frame(k / 5, k / 2))
  const b = structuredClone(a)
  assert.equal(supported(a, b, 5), true)
  b[3].ball = null
  assert.equal(supported(a, b, 5), false)
  assert.equal(supported(b, a, 5), false)
  b[3].ball = a[3].ball
  b[7].players = [null, { x: 5, y: 0 }]
  assert.equal(supported(a, b, 5), false)
  b[7].players = a[7].players
  b[8].time += .05
  assert.equal(supported(a, b, 5), false)
})

test('the same centred filter acts on the ball and runner without filling holes', () => {
  const raw = [frame(0, 0), frame(.2, 6), frame(.4, 0)]
  raw[1].ball!.x = 4
  const filtered = smooth(raw)
  assert.equal(filtered[1].players[0]?.x, 2)
  assert.ok(Math.abs(filtered[1].ball!.x - 1.6) < 1e-9)
  assert.equal(filtered[1].time, .2)
  assert.equal(filtered[0].live, false)
  raw[1].ball = null
  assert.equal(smooth(raw)[1].ball, null)
})

function frame(t: number, x: number): Sample {
  return { time: t, period: 1, live: true, ball: { x: t * 2, y: 8 }, players: [{ x, y: 0 }] }
}

test('the same pitch origin and thresholds apply to the ball and both teams', () => {
  assert.deepEqual(centred(.5, .5), { x: 0, y: 0 })
  assert.deepEqual(centred(1, 0), { x: 52.5, y: -34 })
  assert.equal(centred('', 0), null)
  assert.equal(centred('NaN', 1), null)
  const a = frame(0, 0), b = frame(1, 4), c = frame(2, 0)
  a.players.push({ x: -3, y: 0 })
  assert.equal(measure(a, b, c, 0, 1)?.angle, 180)
  assert.equal(measure(a, b, c, 0, 1)?.isolated, true)
  a.ball = centred(.5, .5)
  assert.equal(measure(a, b, c, 0, 1)?.isolated, false)
  a.ball = { x: 0, y: 5 }
  assert.equal(measure(a, b, c, 0, 1)?.isolated, false)
  a.ball = { x: 0, y: 8 }
  a.players[1] = { x: -2.99, y: 0 }
  assert.equal(measure(a, b, c, 0, 1)?.isolated, false)
})

test('elapsed time sets both speed and ball movement cutoffs, without bridging dropped samples', () => {
  const a = frame(0, 0), b = frame(.2, .6), c = frame(.4, 0)
  assert.equal(measure(a, b, c, 0, 1), null)
  assert.equal(measure(a, b, c, 0, .2)?.angle, 180)
  assert.equal(measure(a, frame(.2, 1), c, 0, .2), null)
  const slow = frame(.4, .2)
  assert.equal(measure(a, b, slow, 0, .2), null)
  assert.equal(measure(a, b, slow, 0, .2, 'incoming')?.angle, 180)
  assert.equal(measure(a, b, { ...c, period: 2 }, 0, .2), null)
  assert.equal(measure(a, { ...b, live: false }, c, 0, .2), null)
  assert.equal(measure(a, { ...b, ball: null }, c, 0, .2), null)
  assert.equal(measure(a, { ...b, players: [null] }, c, 0, .2), null)
})
