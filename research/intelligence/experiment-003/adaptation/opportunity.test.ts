import assert from 'node:assert/strict'
import test from 'node:test'
import { bounds } from './opportunity.ts'

test('indistinguishable opponents cannot receive different second commands', () => {
  const table = [
    [[1,0],[0,0]],
    [[0,1],[0,0]],
  ]
  const actions = [0,1]
  const same = bounds(table, [['a','b'],['a','b']], actions)
  assert.deepEqual(same,{stock:1,single:1,pair:1,observed:1,perfect:2})
  assert.equal(bounds(table,[['a','b'],['c','d']], actions).observed,2)
})

test('the first command is common even when the second sighting identifies everyone', () => {
  const table = [
    [[1,1],[0,0]],
    [[0,0],[1,1]],
  ]
  assert.equal(bounds(table,[['a','b'],['c','d']],[0,1]).observed,1)
})
