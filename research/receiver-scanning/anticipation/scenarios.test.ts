import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TICK_HZ } from '../../../src/types.ts'
import { play } from '../drill.ts'
import { candidate } from './frozen.ts'
import { anticipate } from './receive.ts'
import { scenario } from './scenarios.ts'

test('different strikes can follow identical initial images and decisions', () => {
  const a = scenario(55_000_157, 'concealed')
  assert.equal(a.passer.y, a.ball.position.y)
  assert.ok(a.approach && Math.abs(a.direction) > .01)
  const b = structuredClone(a)
  b.passer.facing = b.direction = -a.direction
  b.approach = -a.approach
  const run = (s: typeof a) => play(s, candidate(), { record: true, plan: anticipate() })
  const x = run(a), y = run(b)
  assert.deepEqual(x.frames[0].mind, y.frames[0].mind)
  assert.deepEqual(x.frames[0].intent, y.frames[0].intent)
  assert.equal(x.frames[0].look, y.frames[0].look)
  assert.ok(x.outcome.kick && y.outcome.kick)
  const index = Math.ceil((x.outcome.kick + .2) * TICK_HZ)
  const line = a.ball.position.y
  assert.ok((x.frames[index].ball.y - line) * (y.frames[index].ball.y - line) < 0)
})

test('a longer retention test extends the contest without moving the first touch', () => {
  const s = scenario(55_000_416, 'standard')
  const run = (retainFor: number) => play(s, candidate(), { plan: anticipate(), retainFor }).outcome
  const short = run(.6), long = run(1.2)
  assert.ok(short.retained)
  assert.equal(long.touch, short.touch)
  assert.equal(long.control, short.control)
  assert.ok(long.end > short.end)
  assert.ok(!long.retained || long.end + 1e-8 >= long.control! + 1.2)
})
