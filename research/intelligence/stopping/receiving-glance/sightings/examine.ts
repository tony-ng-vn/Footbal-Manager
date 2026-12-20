import assert from 'node:assert/strict'
import type { Row, Views } from '../delay/audit.ts'
import { recipient } from '../delay/summary.ts'
import { common, earlier, sightings } from './clock.ts'
import { decision } from './decision.ts'

export function examine(row: Row, views: Views) {
  const { seed, press, team, player, tick, parent, restricted, full } = row
  const window = common(tick, parent.arm.last, restricted, full)
  const roster = views.roster.filter(p => p.id !== player)
  assert.equal(roster.filter(p => p.team !== team).length, 11)
  assert.equal(roster.filter(p => p.team === team).length, 10)

  function path(key: 'full' | 'restricted') {
    const arm = row[key].arm, records = views[key]
    assert.equal(records.length, arm.last - tick + 1)
    const shared = records.slice(0, window.ticks + 1)
    for (const [i, { view, entry }] of shared.entries()) {
      assert(view.tick === tick + i && view.self.id === player && view.self.team === team)
      assert(!view.restart)
      if (i) assert.equal(!!entry, arm.choices[0]?.tick === view.tick)
    }
    return shared
  }
  const a = path('restricted'), b = path('full')
  const tracks = sightings(roster, a.map(x => x.view), b.map(x => x.view))
  const ids = new Set(tracks.filter(earlier).map(t => t.id))
  const choices = window.ticks ? decision(a.at(-1)!, b.at(-1)!, ids) : null
  if (choices) {
    const at = tick + window.ticks
    assert.deepEqual({ tick: at, ...choices.waiting }, restricted.arm.choices[0])
    assert.deepEqual({ tick: at, ...choices.immediate }, full.arm.choices[0])
  }
  const outcome = (path: Row['full']) => {
    const { request, strike, direct } = path.observed
    return { request, strike, direct, receiver: recipient(path.arm) }
  }
  return { seed, press, team, player, tick, window, tracks, choices,
    restricted: outcome(restricted), full: outcome(full) }
}

export type Case = ReturnType<typeof examine>
