import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../../src/types.ts'
import { motor } from '../../../../src/small-match/movement.ts'
import type { Brain, Sight, Team } from '../../../../src/small-match/model.ts'
import { kickoff, players, stream, type Fixture } from '../release-time/fixtures.ts'
import { glance } from './native.ts'
import type { Decision } from './pair.ts'

type Mode = { shadow: true } | { replace?: string }

// The stream supplies the same native motor and physical inputs to both
// controllers. A shadow never supplies an intention to the motor.
export function* play(config: Fixture, focal: Team, ticks: number, mode: Mode, policy = glance) {
  const fixture = structuredClone(config)
  let inputs: Sight[] = [], actual: Decision[] = [], shadows = new Map<string, Decision>()
  function squad(side: Team): Brain {
    const record = (view: Decision['view'], plan: Decision['plan']) => { actual.push({ view, plan }) }
    const parent = players(fixture, side, record)
    const alternate = side === focal && ('shadow' in mode || mode.replace)
      ? players(fixture, side, 'shadow' in mode
        ? (view, plan) => { shadows.set(view.self.id, { view, plan }) }
        : record, policy)
      : undefined
    return () => {
      const decide = parent(), compare = alternate?.()
      return sight => {
        inputs.push(sight)
        if (compare) {
          if ('shadow' in mode) compare(structuredClone(sight))
          else if (sight.self.id === mode.replace) return compare(sight)
        }
        return decide(sight)
      }
    }
  }

  const brains: [Brain, Brain] = [squad(0), squad(1)]
  const options = { seed: fixture.seed, period: kickoff(fixture), seconds: ticks / TICK_HZ, brains, motor }
  let tick = 0
  for (const sample of stream(options)) {
    const { frame } = sample
    assert.equal(frame.tick, tick++)
    assert.equal(inputs.length, 22)
    assert.equal(actual.length, 22)
    assert.equal(shadows.size, 'shadow' in mode ? 11 : 0)
    for (const [i, d] of actual.entries()) {
      assert(d.view.tick === frame.tick && d.view.self.id === frame.players[i].id)
      assert.deepEqual(d.plan, frame.intents[i])
    }
    yield { sample, inputs, actual, shadows }
    inputs = []
    actual = []
    shadows = new Map()
  }
  assert.equal(tick, ticks + 1)
  assert.deepEqual(fixture, config)
}
