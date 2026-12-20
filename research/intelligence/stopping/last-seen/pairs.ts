import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Team } from '../../../../src/small-match/model.ts'
import { defaultProfile } from '../../../../src/small-match/team.ts'
import { trials, type Opportunity, type Profiles } from '../../../small-match/release/trials.ts'
import { atRelease, start } from './sight.ts'

export const screens = { higher: .25, deeper: .60 }
export const sides = [0, 1] as const

export function matchup(team: Team, depth: number) {
  const rival = { ...defaultProfile, depth }
  const profiles: Profiles = team === 0 ? [defaultProfile, rival] : [rival, defaultProfile]
  return { team, profiles }
}

function predict({ view, plan }: Opportunity) {
  const { remember, current, stale } = atRelease(view, plan)
  const changed = remember.context.some((v, i) => v !== current.context[i])
  assert.deepEqual(remember.body, current.body)
  if (!stale) assert.deepEqual(remember.context, current.context)
  return { tick: view.tick, player: view.self.id, stale, changed,
    pressure: remember.context[0] > 0, remember: start(remember), current: start(current) }
}

// Pair by the opening. The two screens and both side assignments stay together.
export function opening(seed: number) {
  function matches(depth: number) {
    return sides.map(team => trials(seed, ['go', 'delay'], matchup(team, depth)).map(point => {
      assert.equal(point.view.self.team, team)
      const [go, delay] = point.outcomes
      return { ...predict(point), go, delay }
    }))
  }
  return { seed, higher: matches(screens.higher), deeper: matches(screens.deeper) }
}

if (import.meta.main) {
  const { first, n } = JSON.parse(readFileSync(0, 'utf8'))
  console.log(JSON.stringify(Array.from({ length: n }, (_, i) => opening(first + i))))
}
