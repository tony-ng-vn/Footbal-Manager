import assert from 'node:assert/strict'
import test from 'node:test'
import { gauge, measure, type Batch } from '../measure.ts'
import { record } from './record.ts'

test('a pass struck as the request begins is distinct from a missing strike', () => {
  const self = { id: 'a', number: 3, team: 0 as const, x: 0, y: 0, vx: 0, vy: 0, facing: 0, keeper: false }
  const ball = { x: 0, y: 0, vx: 0, vy: 0, age: 0 }
  const rival = { ...self, id: 'b', team: 1 as const, x: 2, y: 1, age: 0 }
  const pass = { action: 'pass' as const, facing: 0, swing: 8, target: ball, aim: { x: 6, y: 0 }, reason: '' }
  const view = (tick: number) => ({ self, tick, justTouched: false, ball, others: [rival] })
  const batches: Batch[] = Array.from({ length: 22 }, (_, tick) =>
    ({ tick, events: [], active: new Map(), strokes: [] }))
  const request = gauge()(view(20), pass, 0, batches[20].active)!
  const { observer, finish } = record()
  for (let t = 16; t <= 20; t++) observer.decision(view(t), t === 20 ? pass : undefined)
  const row = () => measure(request, batches, { releaseTime: () => .2, windup: () => .1 })
  assert.equal(finish([row()])[0].score, null)
  batches[21].events.push({ kind: 'strike', player: 'a', team: 0, position: ball, time: 1, action: 'pass', speed: 4 })
  batches[21].strokes.push({ player: 'a', end: 121, inspected: true, swing: 4, plant: 1 })
  assert.throws(() => finish([row()]))
  observer.step(121, [rival, self, ...Array.from({ length: 20 }, (_, i) => ({ ...self, id: String(i) }))])
  const [observed] = finish([row()])
  assert.equal(observed.delay, 0)
  assert.equal(observed.score?.hindsight.actual, 1)
  assert.equal(observed.score?.hindsight.combined, 1)
})
