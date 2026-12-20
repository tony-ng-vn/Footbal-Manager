import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Mind, Track } from '../perception.ts'
import { anticipate } from './receive.ts'

function request(y: number, gain: number, delayed = true) {
  const self = { x: .61, y, facing: Math.PI, vx: -.3, vy: 0 }
  const ball: Track = { x: -.9, y: 0, vx: 9, vy: 0, age: .1, uncertainty: .08,
    seen: { x: -1.8, y: 0, zone: 'focus', grain: .02 } }
  const before: Mind = { self, gaze: Math.PI, ball }
  const plan = anticipate({ rebound: gain }), home = { x: 3, y: 0 }
  const intent = plan(before, home, false, {})
  const after = delayed ? before : { ...before, ball: { ...ball, vx: -1, age: 0 } }
  return { intent, target: plan(after, home, true, {}).target }
}

test('with stale vision, predict opposite deflections on either side of the incoming line', () => {
  for (const y of [-.04, .04]) {
    const a = request(y, 0), b = request(y, .7)
    assert.deepEqual(a.intent, b.intent)
    assert.ok(y * (b.target.y - a.target.y) < 0)
    assert.deepEqual(request(y, 0, false), request(y, .7, false))
  }
})
