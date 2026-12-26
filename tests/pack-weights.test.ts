import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { packWeights } from '../tools/pack-weights.ts'

async function roundTrip(json: string) {
  const code = packWeights(json, json)
  assert.ok(code)
  const loaded = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
  assert.deepEqual(loaded.default, JSON.parse(json))
}

test('both shipped models round trip exactly, including tree thresholds and metrics', async () => {
  for (const file of ['results/epochs.json', 'stopping/results/policy.json']) {
    await roundTrip(readFileSync(new URL('../research/intelligence/' + file, import.meta.url), 'utf8'))
  }
})

test('only real rows supply lengths and higher precision numbers survive beside them', async () => {
  const row = Array.from({ length: 500 }, (_, i) => Math.fround(Math.sin(i)))
  const json = JSON.stringify({ nets: [{
    layers: [row, [], [0.1, 1], [null, 'row(3)'], -1, 1e30, row],
    ['__proto__']: { length: 1e30 }, ['"]}; throw Error() //']: 'row(1)',
  }] })
  await roundTrip(json)
  assert.equal(packWeights('{"nets":[[1,2]]}', '{"nets":[[1,2]]}'), undefined)
})
