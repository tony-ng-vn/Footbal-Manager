import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { decisionTicks } from '../src/possession.ts'
import { packWeights } from '../tools/pack-weights.ts'

const source = (file: string) => readFileSync(new URL('../research/intelligence/' + file, import.meta.url), 'utf8')

async function roundTrip(json: string) {
  const code = packWeights(json, json)
  assert.ok(code)
  const loaded = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
  assert.deepEqual(loaded.default, JSON.parse(json))
}

test('both shipped models round trip exactly, including tree thresholds and metrics', async () => {
  for (const file of ['results/epochs.json', 'stopping/results/policy.json']) {
    await roundTrip(source(file))
  }
})

test('a short or long Learn row must not silently change the timing decision', () => {
  const epochs = JSON.parse(source('results/epochs.json'))
  const row = epochs[55].weights.w2[1]
  row.pop()
  assert.throws(() => packWeights(JSON.stringify(epochs), ''), /epoch 55.*w2/i)
  row.push(1, 2)
  assert.throws(() => packWeights(JSON.stringify(epochs), ''), /epoch 55.*w2/i)
})

test('invalid coefficients and mismatched evidence are rejected even on later observations', () => {
  const policy = JSON.parse(source('stopping/results/policy.json'))
  policy.nets[1].layers[1][1][0] = null
  assert.throws(() => packWeights(JSON.stringify(policy), ''), /net 1.*layer 1.*bias/i)
  policy.nets[1].layers[1][1][0] = 0.1
  policy.evidence[1][1][0].pop()
  assert.throws(() => packWeights(JSON.stringify(policy), ''), /evidence 1 bin 0/i)
})

test('every decision tick needs a usable evidence table', () => {
  const policy = JSON.parse(source('stopping/results/policy.json'))
  assert.equal(policy.evidence.length, decisionTicks.length)
  policy.evidence[1][0] = { length: policy.evidence[1][0].length }
  assert.throws(() => packWeights(JSON.stringify(policy), ''), /evidence 1 cuts/i)
  policy.evidence.length = 1
  assert.throws(() => packWeights(JSON.stringify(policy), ''), /forecast evidence/i)
})

test('a broken forecast must fail before NaN can select a tree branch', () => {
  const policy = JSON.parse(source('stopping/results/policy.json'))
  const net = policy.nets[0]
  const coefficient = net.layers[0][0].pop()
  assert.throws(() => packWeights(JSON.stringify(policy), ''), /net 0.*layer 0/i)
  net.layers[0][0].push(coefficient)
  net.std[0] = 0
  assert.throws(() => packWeights(JSON.stringify(policy), ''), /net 0.*std/i)
  net.std[0] = 1
  const [matrix, bias] = net.layers.at(-1)
  matrix.splice(-net.layers.at(-2)[1].length)
  bias.pop()
  assert.throws(() => packWeights(JSON.stringify(policy), ''), /net 0.*output/i)
})

test('only real rows supply lengths and higher precision numbers survive beside them', async () => {
  const row = Array.from({ length: 500 }, (_, i) => Math.fround(Math.sin(i)))
  const net = { mu: Array(9).fill(0), std: Array(9).fill(1), layers: [[Array(9).fill(0), [0.1]]] }
  const evidence = decisionTicks.map(() => [[], [[1]]])
  const small = JSON.stringify({ nets: [net], evidence })
  assert.equal(packWeights(small, small), undefined)
  const json = JSON.stringify({ evidence, nets: [{
    ...net, extra: [row, [], [0.1, 1], [null, 'row(3)'], -1, 1e30, row],
    ['__proto__']: { length: 1e30 }, ['"]}; throw Error() //']: 'row(1)',
  }] })
  await roundTrip(json)
})
