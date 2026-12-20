import assert from 'node:assert/strict'
import test from 'node:test'
import type { Runner, Sight } from '../../../src/small-match/model.ts'
import { observer } from './sightings.ts'

function player(id: string, x: number, y: number): Runner {
  return { id, x, y, team: 0, number: 7, keeper: false, facing: 0, vx: 0, vy: 0 }
}

const frame = (tick: number, blocked: boolean): Sight => ({
  tick, self: player('me', 0, 0), justTouched: false,
  others: [player('outlet', 5 + tick / 10, 0), player('screen', 3, blocked ? .17 : .32)],
  ball: { x: 4, y: -2, vx: 0, vy: 0 },
})

test('missing one update preserves the occluder, the ball and earlier velocity evidence', () => {
  const read = observer(0)
  read(frame(0, false))
  read(frame(1, false))
  read(frame(2, false))
  const { view, gaps } = read(frame(3, true))
  assert.ok(view.others.find(p => p.id === 'screen' && !p.age))
  assert.equal(view.ball?.age, 0)
  assert.equal(gaps.length, 1)
  const { kept, missed } = gaps[0]
  assert.equal(kept.id, 'outlet')
  assert.equal(kept.age, .05)
  assert.equal(missed?.age, .1)
  assert.ok(Math.abs(missed!.vx - 2) < 1e-9)
  assert.ok(Math.abs(missed!.x - kept.x) < 1e-9)
  assert.equal(read(frame(4, false)).gaps.length, 0)
})

test('a first sighting can be lost completely and a restart ends the comparison', () => {
  const read = observer(0)
  read(frame(0, false))
  const next = frame(1, true)
  next.others[0].vx = 1000
  assert.equal(read(next).gaps[0].missed, undefined)
  const restart = { kind: 'kick-in', team: 0, spot: { x: 1, y: 0 }, taker: 'me' } as const
  assert.equal(read({ ...frame(2, true), restart }).gaps.length, 0)
  assert.equal(read(frame(3, true)).gaps.length, 0)
})

test('a screened change in true motion cannot refresh either track or delay expiry', () => {
  function run(change: boolean) {
    const read = observer(0)
    read(frame(0, false))
    read(frame(1, false))
    return Array.from({ length: 31 }, (_, i) => {
      const scene = frame(i + 2, true)
      if (change) {
        scene.others[0].x -= i / 10
        scene.others[0].vx = 0
      }
      return read(scene)
    })
  }
  const a = run(false)
  assert.deepEqual(a, run(true))
  assert.equal(a[28].gaps[0].missed?.age, 1.5)
  assert.equal(a[29].gaps[0].kept.age, 1.5)
  assert.equal(a[29].gaps[0].missed, undefined)
  assert.equal(a[30].gaps.length, 0)
})
