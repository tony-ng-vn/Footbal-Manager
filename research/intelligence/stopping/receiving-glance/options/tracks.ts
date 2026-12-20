import assert from 'node:assert/strict'
import type { Belief } from '../../../../../src/small-match/model.ts'

// Account for joint and offsetting changes independent of swap order.
export function attribute(parent: string[], mates: string[], rivals: string[], glance: string[]) {
  function reasons(ids: string[], adding: boolean) {
    const result: Record<'teammate' | 'defender' | 'both' | 'either', string[]> = {
      teammate: [], defender: [], both: [], either: [],
    }
    for (const id of ids) {
      const mate = mates.includes(id) === adding
      const rival = rivals.includes(id) === adding
      if (mate && rival) result.either.push(id)
      else if (mate) result.teammate.push(id)
      else if (rival) result.defender.push(id)
      else result.both.push(id)
    }
    return result
  }
  const offset = [...new Set([...parent, ...mates, ...rivals, ...glance])].filter(id => {
    const included = parent.includes(id)
    return included === glance.includes(id) && (mates.includes(id) !== included || rivals.includes(id) !== included)
  })
  return {
    gained: reasons(glance.filter(id => !parent.includes(id)), true),
    lost: reasons(parent.filter(id => !glance.includes(id)), false),
    offset,
  }
}

export function mix(a: Belief, b: Belief, group: 'teammate' | 'defender') {
  assert.deepEqual(a.self, b.self)
  assert.equal(a.tick, b.tick)
  assert(!a.restart && !b.restart && a.ball?.age === 0 && b.ball?.age === 0)
  assert(a.ball.x === b.ball.x && a.ball.y === b.ball.y)
  const swap = (p: Belief['others'][number]) => (p.team === a.self.team) === (group === 'teammate')
  const others = [...a.others.filter(p => !swap(p)), ...b.others.filter(swap)]
  others.sort((x, y) => x.id < y.id ? -1 : x.id > y.id ? 1 : 0)
  assert.equal(others.length, new Set(others.map(p => p.id)).size)
  return { ...a, others }
}
