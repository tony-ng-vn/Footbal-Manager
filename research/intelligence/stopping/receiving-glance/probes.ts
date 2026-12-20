// Synthetic checks against the actual archived functions, without a match.
import assert from 'node:assert/strict'
import type { Belief, Team } from '../../../../src/small-match/model.ts'
import { file } from '../release-time/fixtures.ts'
import { chooseKick, target } from './native.ts'
import { optionsFor } from './visibility.ts'

const { regulation: pitch } = await import(file('eleven/formation'))
const config = { pitch, homeDirection: 1, offside: true } as const
const self = { id: 'p', team: 0 as const, number: 8, keeper: false, facing: 0, x: 0, y: 0, vx: 0, vy: 0 }
const runner = (id: string, team: Team, x: number, age = 0) => ({ ...self, id, team, x, age })
const view: Belief = { tick: 1, self, justTouched: false, ball: { x: -4, y: 0, vx: 7, vy: 0, age: 0 },
  others: [runner('old', 0, 2, .65), runner('near', 0, -3), runner('recent', 0, 4, .6),
    runner('off', 0, 10), runner('r1', 1, 7), runner('r2', 1, 6)] }
const copy = structuredClone(view)
assert(Number.isFinite(target(view, config)))
assert.equal(target(view, { ...config, homeDirection: -1 }), undefined)
assert.equal(target({ ...view, ball: { ...view.ball!, age: .05 } }, config), undefined)
assert.deepEqual(optionsFor(chooseKick, config)(view), ['recent'])
assert.deepEqual(optionsFor(chooseKick, { ...config, offside: false })(view), ['recent', 'off'])
assert.deepEqual(view, copy)
console.log('Checked the native glance, memory, distance and offside filters.')
