import assert from 'node:assert/strict'
import test from 'node:test'
import { common, earlier, sightings } from './clock.ts'

test('include the last shared observation and keep an empty window at an immediate closure', () => {
  const arm = { last: 130, choices: [{ tick: 108 }] }
  const open = { arm, split: null }
  assert.deepEqual(common(100, 119, open, { arm, split: 4 }), { ticks: 4, stops: ['fullSplit'] })
  assert.deepEqual(common(100, 108, open, open),
    { ticks: 8, stops: ['usualEnd', 'restrictedChoice', 'fullChoice'] })
  assert.deepEqual(common(100, 119, { arm: { last: 100, choices: [] }, split: null }, open),
    { ticks: 0, stops: ['restrictedEnd'] })
  assert.throws(() => common(100, 99, open, open))
})

const self = { id: 'passer', team: 0 as const, keeper: false, number: 8, x: 2, y: 0, vx: 0, vy: 0, facing: 0 }
const player = (id: string, age = 0, vx = 0) =>
  ({ ...self, id, team: id === 'mate' ? 0 as const : 1 as const, age, vx })
const roster = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'mate'].map(id => player(id))
const view = (tick: number, ...others: ReturnType<typeof player>[]) => ({ tick, self, others })
const initial = view(72, player('a', .45), player('b'))

test('compare identities, separating gains, losses and repeat looks from a first earlier update', () => {
  const waiting = [initial, view(73, player('d'), player('f'), player('g')),
    view(74, player('a'), player('b'), player('mate'))]
  const immediate = [initial, view(73, player('a'), player('b'), player('c'), player('f'), player('mate')),
    view(74, player('a', 0, 1), player('b'), player('g'))]
  const tracks = sightings(roster, waiting, immediate)
  assert.deepEqual(tracks.map(r => r.order),
    ['earlier', 'earlier', 'fullOnly', 'restrictedOnly', 'neither', 'tie', 'later', 'earlier'])
  assert.deepEqual(tracks.filter(earlier).map(r => r.id), ['a'])
  assert.deepEqual(tracks.map(r => r.initial), [.45, 0, null, null, null, null, null, null])
  assert.deepEqual(tracks[0].full, [1, 2])
  assert.equal(tracks[0].difference, 'motion')
  assert.equal(tracks[1].difference, 'same')
  assert.equal(tracks[6].difference, 'sight')
  assert(sightings(roster, [initial], [initial]).every(r => r.order === 'neither'))
  assert.throws(() => sightings(roster, waiting, [initial, view(74), view(75)]))
  assert.throws(() => sightings(roster, waiting, [view(72), ...immediate.slice(1)]))
  assert.throws(() => sightings(roster, waiting, immediate.slice(0, 2)))
})
