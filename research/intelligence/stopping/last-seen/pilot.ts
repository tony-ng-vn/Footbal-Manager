// Extra work on pilot seeds only. Verify every eligible saved decision against
// a separate uninterrupted game with both teams' original private observations.
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { simulate } from '../../../../src/small-match/engine.ts'
import type { Belief, Team } from '../../../../src/small-match/model.ts'
import { motor } from '../../../../src/small-match/movement.ts'
import { makeBrain } from '../../../../src/small-match/player.ts'
import { makeSupport } from '../../../../src/small-match/team.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { checkpoints, continueMatch, horizon, result, type Opportunity } from '../../../small-match/release/trials.ts'
import { matchup, opening, screens, sides } from './pairs.ts'

function verify(seed: number, team: Team, depth: number, rows: ReturnType<typeof opening>['higher'][number]) {
  const { profiles } = matchup(team, depth)
  const views: Belief[] = [], points: Opportunity[] = [], counts: number[] = []
  const brain = (side: Team) => makeBrain(makeSupport(profiles[side]), {
    observe: view => views.push(view),
    release(view, plan) {
      if (side === team && plan.action === 'pass' && view.tick <= (60 - horizon) * TICK_HZ) points.push({ view, plan })
      return 'go'
    },
  })
  const original = simulate({ seed, brains: [brain(0), brain(1)], motor }, {
    // A restart can be emitted at the very last observation.
    before: state => counts.push(state.eventCount + Number(!!state.pending)),
  })
  assert.equal(rows.length, points.length)
  const saved = checkpoints(seed, new Set(rows.map(r => r.tick)), profiles)
  for (const [i, row] of rows.entries()) {
    const { tick, player } = row, end = tick + horizon * TICK_HZ
    const point = points[i], at = saved.get(tick)!
    assert.equal(point.view.self.id, player)
    assert.equal(point.view.tick, tick)
    const pristine = structuredClone(at)
    const seen: Belief[] = []
    const same = continueMatch(at, () => 'go', view => seen.push(view))
    assert.ok(isDeepStrictEqual(same.frames, original.frames.slice(tick, end + 1)), 'Body or intention changed')
    assert.deepEqual(same.events, original.events.slice(at.state.eventCount, counts[end]))
    assert.deepEqual(seen, views.filter(v => v.tick >= tick && v.tick <= end))
    assert.equal(result(original.events, point), row.go)
    let calls = 0
    const changed = continueMatch(at, (view, plan) => {
      if (view.tick !== tick || view.self.id !== player) return 'go'
      assert.deepEqual({ view, plan }, point)
      calls++
      return 'delay'
    })
    assert.equal(calls, 1)
    assert.equal(result([...original.events.slice(0, at.state.eventCount), ...changed.events], point), row.delay)
    assert.deepEqual(at, pristine)
  }
}

for (let seed = 78400000; seed < 78400008; seed++) {
  const data = opening(seed)
  for (const screen of ['higher', 'deeper'] as const) {
    for (const team of sides) verify(seed, team, screens[screen], data[screen][team])
  }
  console.log(JSON.stringify(data))
}
