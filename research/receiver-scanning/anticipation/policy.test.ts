import assert from 'node:assert/strict'
import { test } from 'node:test'
import { play, opening } from '../drill.ts'
import { track } from '../attention.ts'
import { columns, evidence } from './policy.ts'

test('gaze features need no hidden side and retain a memory of a fruitless search', () => {
  const s = opening(55_000_923)
  s.defender.x = s.receiver.x + 3
  s.receiver.y = s.ball.position.y = 0
  const { mind } = play(s, track, { record: true }).frames[0]
  assert.equal(mind.defender, undefined)
  const observe = evidence()
  const [a, b] = observe(mind)
  assert.equal(a.length, columns.length)
  assert.ok(a.every((x, i) => Number.isFinite(x) && x === b[i]))
  observe({ ...mind, gaze: mind.gaze + 1 })
  const [left, right] = observe(mind)
  assert.ok(left.at(-2)! < right.at(-2)!)
  for (let i = 0; i < 7; i++) observe(mind)
  assert.deepEqual(observe(mind), [a, b])
})
