import assert from 'node:assert/strict'
import test from 'node:test'
import { passStart,passOptions } from '../../../../src/pass-scenarios.ts'
import { recordPossession, type Sample } from '../../../../src/possession.ts'
import { inspect } from '../audit/audit.ts'
import { attempt } from './trial.ts'

test('a recorded replay uses the shared start and obeys the hidden opponent prefix', () => {
  const world = passStart(3500200)
  const original = structuredClone(world)
  const fixed:Sample[] = [], adaptive:Sample[] = []
  const result = attempt('now',world,12)
  assert.equal(result.received,inspect(recordPossession(world,passOptions(0,12))).received)
  const a = attempt('plan',world,12,2,fixed)
  const b = attempt('update',world,12,2,adaptive)
  assert.equal(a.opening,b.opening)
  assert.deepEqual(fixed.slice(0,7),adaptive.slice(0,7))
  assert.equal(b.received,inspect(adaptive).received)
  const c = attempt('update',world,16)
  assert.equal(b.last,c.last)
  assert.deepEqual(world,original)
})

test('a cue after first contact has no physical effect', () => {
  const world = passStart(3500202)
  for (const arm of ['plan','update','continuous'] as const) {
    const result = attempt(arm,world,0)
    assert.equal(result.looks,0)
    assert.deepEqual(result.kick,attempt('plan',world,0).kick)
  }
})
