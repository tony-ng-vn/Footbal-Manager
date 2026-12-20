import assert from 'node:assert/strict'
import test from 'node:test'
import { makeSensor, type SensorMemory } from '../../../../../src/small-match/perception/sight.ts'
import type { Clip } from '../omissions/audit.ts'
import { fixed } from './fixed.ts'

function recording(): Clip {
  const self = { id: 'us', team: 1 as const, number: 2, keeper: false, x: 0, y: 0, vx: 0, vy: 0, facing: 0 }
  const memory: SensorMemory = { runners: new Map() }
  const see = makeSensor(memory, 0, { direction: 0 })
  function scene(tick: number) {
    const x = tick === 7 ? -1 : tick
    const other = { ...self, id: 'them', team: 0 as const, x, vx: 20 }
    return { tick, self, justTouched: false, ball: { x: 0, y: 3, vx: 0, vy: 0 }, others: [other] }
  }
  see(scene(6))
  see(scene(7))
  const initial = structuredClone(memory)
  const samples = [8, 9, 10, 11].map(tick => {
    const input = scene(tick)
    return { input, reading: { view: see(input), choose: () => { throw Error('No choice') } } }
  })
  return { initial, samples, peripheral: 0 }
}

test('a remembered opponent can supply velocity even with one new reading', () => {
  const clip = recording()
  const replay = (at: number) => fixed(clip, [{ id: 'them', group: 'earlier', through: 4, keep: [at] }])
  const first = replay(1), last = replay(4)
  assert.equal(first.pick, null)
  assert.equal(first.estimates[0]?.age, .15)
  assert.equal(last.estimates[0]?.age, 0)
  assert.equal(first.estimates[0]?.vx, 20)
  assert.equal(last.estimates[0]?.vx, 20)
  assert.equal(first.estimates[0]?.x, last.estimates[0]?.x)
  assert.deepEqual(first, replay(1))
  assert.equal(clip.initial.runners.get('them')?.tick, 6)
  assert.throws(() => replay(5))
})

test('a scheduled reading must be visible on the recorded path', () => {
  const clip = recording()
  clip.samples[0].input.others[0].x = -1
  assert.throws(() => fixed(clip, [{ id: 'them', group: 'earlier', through: 4, keep: [1] }]))
})
