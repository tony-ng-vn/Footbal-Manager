import assert from 'node:assert/strict'
import type { Belief, Sight } from '../../../../../src/small-match/model.ts'
import { attribute, mix } from './tracks.ts'

type Checks = {
  direction: 1 | -1
  eligible(view: Belief): string[]
  distance(view: Belief): string[]
  line(view: Belief): number | undefined
}

// No estimate means the chooser skips this filter entirely.
function checkLine(before: string[], after: string[], from = Infinity, to = Infinity) {
  if (from <= to) assert(before.every(id => after.includes(id)))
  if (from >= to) assert(after.every(id => before.includes(id)))
}

export function probe(a: Belief, b: Belief, input: Sight, saved: { parent: string[], glance: string[] },
    { eligible, distance, line, direction }: Checks) {
  const teammates = mix(a, b, 'teammate'), defenders = mix(a, b, 'defender')
  const both = { ...a, others: b.others }
  const parent = eligible(a), mates = eligible(teammates), rivals = eligible(defenders), glance = eligible(both)
  assert.deepEqual({ parent, glance }, saved)
  assert.deepEqual(glance, eligible(b))
  assert.deepEqual(distance(a), distance(defenders))
  assert.deepEqual(distance(teammates), distance(both))
  const from = line(a), to = line(both)
  assert.equal(from, line(teammates))
  assert.equal(to, line(defenders))
  checkLine(parent, rivals, from, to)
  checkLine(mates, glance, from, to)
  const changes = attribute(parent, mates, rivals, glance)

  // Read the physical positions only after the four private comparisons.
  assert.equal(input.tick, a.tick)
  assert.deepEqual(input.self, a.self)
  assert(a.ball?.x === input.ball.x && a.ball.y === input.ball.y)
  const world = { ...a, others: input.others.map(p => ({ ...p, age: 0 })) }
  const now = eligible(world), far = distance(world), actual = line(world)
  assert(actual !== undefined && now.every(id => far.includes(id)))
  function describe(groups: typeof changes.gained, included: Belief, other: Belief) {
    return Object.entries(groups).flatMap(([update, ids]) => ids.map(id => {
      const track = included.others.find(p => p.id === id)
      const runner = input.others.find(p => p.team === a.self.team && p.id === id)
      assert(track && runner)
      const common = other.others.some(p => p.id === id && p.age === 0)
      const sighting = track.age > 0 ? 'memory' : common ? 'both' : 'exclusive'
      const position = now.includes(id) ? 'eligible' : far.includes(id) ? 'beyond' : 'close'
      // Keep the evidence for the label even when both private views
      // lack the teammate's current location.
      const metres = Math.hypot(runner.x - input.ball.x, runner.y - input.ball.y)
      return { id, update, sighting, position, metres, forward: direction * runner.x }
    }))
  }
  return { gained: describe(changes.gained, b, a), lost: describe(changes.lost, a, b), offset: changes.offset,
    line: { parent: from ?? null, glance: to ?? null, actual } }
}
