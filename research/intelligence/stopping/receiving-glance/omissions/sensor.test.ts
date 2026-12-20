import assert from 'node:assert/strict'
import test from 'node:test'
import { makeSensor } from '../../../../../src/small-match/perception/sight.ts'
import { filter, residue, witness } from './sensor.ts'

const self = { id: 'us', team: 0 as const, number: 4, keeper: false, x: 0, y: 0, vx: 0, vy: 0, facing: 0 }
const blocker = (x: number) => ({ ...self, team: 1 as const, id: 'rival', x })
const behind = { ...self, id: 'mate', number: 8, x: 9 }
const other = { ...blocker(4), id: 'other', y: 6 }
const scene = (tick: number, x: number, y = 0) => ({
  tick, self, justTouched: false, ball: { x: 8, y: 0, vx: 0, vy: 0 },
  others: [{ ...blocker(x), y }, behind, other],
})

test('a missing update keeps its occluder, ages existing memory and measures the next genuine update', () => {
  const cuts = [{ id: 'rival', group: 'earlier' as const, through: 2 }]
  const masked = filter(5, cuts)
  const read = makeSensor({ runners: masked.runners }, 0, { direction: 0 })
  const check = witness(5, cuts, 0)
  const views = [scene(4, 2), scene(5, 2.25), scene(6, 3), scene(7, 4), scene(8, 3)].map(input => {
    const view = read(input)
    check(input, view, masked.dropped)
    assert(!view.ball && !view.others.some(p => p.id === 'mate'))
    assert.equal(view.others.find(p => p.id === 'other')!.age, 0)
    return view.others.find(p => p.id === 'rival')!
  })
  assert.deepEqual(views.map(v => v.age), [0, 0, .05, .1, 0])
  assert.equal(views[3].x, 2.75)
  assert.equal(views[4].vx, 5)
  assert.deepEqual(masked.dropped, [{ tick: 6, id: 'rival' }, { tick: 7, id: 'rival' }])
})

test('expired memory can disappear and the release tick need not reveal the opponent', () => {
  const cuts = [{ id: 'rival', group: 'exclusive' as const, through: 31 }]
  const masked = filter(0, cuts)
  const read = makeSensor({ runners: masked.runners })
  read(scene(0, 3))
  const age = (tick: number, x: number) => read(scene(tick, x)).others.find(p => p.id === 'rival')?.age
  assert.equal(age(30, 3), 1.5)
  assert.equal(age(31, 3), undefined)
  assert.equal(age(32, -4), undefined)
  assert.equal(age(33, 4), 0)
  assert.equal(masked.dropped.length, 2)
})

test('the independent view rejects a missing occluder or missing drop', () => {
  const cuts = [{ id: 'rival', group: 'earlier' as const, through: 1 }]
  const input = scene(1, 3)
  const broken = makeSensor(undefined, 0, { direction: 0 })({ ...input, others: [behind, other] })
  assert.throws(() => witness(0, cuts, 0)(input, broken, [{ tick: 1, id: 'rival' }]))
  assert.throws(() => witness(0, cuts, 0)(input, broken, []))
})

test('measure what survives up to the first movement change or the last shared live view', () => {
  const earlier = { ...blocker(2), age: 0, vx: 2 }
  const original = [[earlier], [earlier], [earlier], [earlier]]
  const removed = [[earlier], [], [{ ...earlier, vx: 0 }], [earlier]]
  assert.deepEqual(residue(original, removed, 0, 2), { offset: 2, sight: [], motion: ['rival'] })
  assert.deepEqual(residue(original.slice(0, 2), removed, 0, 3), { offset: 1, sight: ['rival'], motion: [] })
  assert.deepEqual(residue(original, removed, 0, null), { offset: 3, sight: [], motion: [] })
})
