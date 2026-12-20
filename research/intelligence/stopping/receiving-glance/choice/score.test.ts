import assert from 'node:assert/strict'
import test from 'node:test'
import { rankings, revisit, type Ranked } from './score.ts'

const pass = { action: 'pass' as const, receiver: 'm', candidates: ['m'], swing: 4, aim: { x: 7, y: 2 } }
const carry = { ...pass, action: 'carry' as const, receiver: null, candidates: ['z'] }
const choice: NonNullable<Ranked['first']> = {
  ms: 250, agreedBefore: true, parentAge: 0, glanceAge: 0, newer: ['x'], older: [], before: carry, after: pass,
  newKick: true, newAction: true, newTarget: true,
}

test('gained and lost passes both count even when the totals agree', () => {
  const data = rankings([choice, { ...choice, before: pass, after: carry },
    { ...choice, before: pass, after: { ...pass, receiver: 'u', candidates: ['u'] }, newAction: false }])
  assert.deepEqual([data.cases, data.parentPasses, data.updatedPasses, data.gained, data.lost, data.switched],
    [3, 2, 2, 1, 1, 1])
  assert.deepEqual([data.added, data.removed], [3, 3])
})

test('never use a later observation to explain a prior choice or silently drop skipped cases', () => {
  const stale: NonNullable<Ranked['first']> = {
    ms: 250, agreedBefore: true, parentAge: 0, glanceAge: .05, newer: [], older: [], before: carry, after: null,
  }
  const cases = [null, { ...choice, ms: 200 }, stale, { ...choice, agreedBefore: false },
    choice, { ...choice, before: pass }]
  assert.deepEqual(revisit(cases.map(first => ({ first, ids: ['m'] }))), {
    outlets: 6, noChoice: 1, earlier: 1, stale: 1, priorDifference: 1, eligible: 1,
    eligibleWithUpdate: 2, chosen: 1, chosenWithUpdate: 2,
  })
})
