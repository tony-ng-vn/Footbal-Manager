import assert from 'node:assert/strict'
import type { Belief } from '../../../../src/small-match/model.ts'
import type { Fixture } from '../release-time/fixtures.ts'

type Conditions = Pick<Fixture, 'pitch' | 'homeDirection' | 'offside'>
type Seen = Belief['others'][number]
type Facts = { receiver?: Seen, base: number }
export type Chooser = (view: Belief, ball: NonNullable<Belief['ball']>, options: Conditions & {
  value(view: Belief, option: unknown, facts: Facts): number
}) => unknown

// Enumerate the stock chooser's recipients without using its ranking or
// selected kick. Lead affects the target point but not the candidate set.
export function optionsFor(choose: Chooser, { pitch, homeDirection, offside }: Conditions) {
  return (view: Belief) => {
    const ids: string[] = []
    if (view.ball) choose(view, view.ball, { pitch, homeDirection, offside, value(_, __, { receiver, base }) {
      if (receiver) ids.push(receiver.id)
      return base
    } })
    assert.equal(new Set(ids).size, ids.length)
    return ids
  }
}

const difference = (a: string[], b: string[]) => ({
  gained: b.filter(id => !a.includes(id)), lost: a.filter(id => !b.includes(id)),
})

function sightings(a: Seen[], b: Seen[]) {
  const fresh = (players: Seen[]) => players.filter(p => p.age === 0).map(p => p.id)
  const { gained, lost } = difference(fresh(a), fresh(b))
  return { gained, lost, refreshed: gained.filter(id => a.some(p => p.id === id)),
    remembered: lost.filter(id => b.some(p => p.id === id)) }
}

export function changes(a: Belief, b: Belief, options: ReturnType<typeof optionsFor>) {
  assert.equal(a.tick, b.tick)
  assert.deepEqual(a.self, b.self)
  assert(!a.restart && !b.restart)
  const compare = (mate: boolean) => {
    const keep = (p: Seen) => (p.team === a.self.team) === mate
    return sightings(a.others.filter(keep), b.others.filter(keep))
  }
  const parent = options(a), glance = options(b)
  return { mates: compare(true), rivals: compare(false), candidates: { parent, glance },
    ball: Number(b.ball?.age === 0) - Number(a.ball?.age === 0),
    options: difference(parent, glance) }
}
