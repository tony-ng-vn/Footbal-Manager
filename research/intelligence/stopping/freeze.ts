// Select once, using validation only. No evaluation runs are generated here.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { decisionTicks } from '../../../src/possession.ts'
import { decide, type Frozen, type Model } from './policies.ts'

const dir = 'artifacts/stopping/'
const payload = readFileSync(dir + 'data.json')
const hash = createHash('sha256').update(payload).digest('hex')
const validation: { x: number[][], y: number[], seed: number }[] = JSON.parse(payload.toString()).validation
assert.equal(validation.length, 800)
validation.forEach((row, i) => assert.equal(row.seed, 110000 + i))
const fixed = decisionTicks.map((_, i) => validation.filter(row => row.y[i]).length)
const frozen: Frozen = { fixed: fixed.indexOf(Math.max(...fixed)), models: {} }
const training: { mode:string, seed:number, epoch:number, received:number, bce:number, waits:number, lastReceived:number }[] = []
for (const mode of ['repeated', 'snapshot', 'direct'] as const) {
  const fits = [17, 41, 73].map(seed => {
    const load = (name: string) => JSON.parse(readFileSync(dir + mode + '-' + seed + '/' + name + '.json', 'utf8'))
    const { config, best, last, epochs, train } = load('metrics')
    assert.deepEqual(config, { mode, seed, hidden: 16, lr: .01, batch: 128, torch: config.torch, dataSHA256: hash })
    assert.equal(train, 4000)
    assert.equal(epochs, 40)
    const { snapshots } = load('steps')
    const selected = snapshots.slice(1).sort((a: typeof best, b: typeof best) =>
      b.reception - a.reception || a.bce - b.bce || a.epoch - b.epoch)[0]
    assert.equal(selected.epoch, best.epoch)
    const weights = load('best')
    assert.deepEqual(weights, selected.weights)
    const model: Model = { mode, seed, epoch: best.epoch, weights }
    const stops = validation.map(row => decide(model, row.x))
    assert.deepEqual(stops, selected.stops)
    const hits = validation.map((row, i) => row.y[stops[i]] ?? 0).join('')
    assert.equal(hits, selected.hits)
    const received = hits.split('1').length - 1
    const summary = { mode, seed, epoch: best.epoch, received, bce: best.bce,
      waits: stops.filter(Boolean).length, lastReceived: Math.round(last.reception * validation.length) }
    training.push(summary)
    return { model, summary }
  })
  const [winner, ...rest] = fits.sort((a, b) => b.summary.received - a.summary.received ||
    a.summary.bce - b.summary.bce || a.model.epoch - b.model.epoch || a.model.seed - b.model.seed)
  frozen.models[mode] = winner.model
  if (mode === 'repeated') for (const fit of rest) frozen.models['repeated' + fit.model.seed] = fit.model
  console.log(mode, winner.summary)
}
const save = (name: string, data: unknown, space = 0) =>
  writeFileSync(dir + name + '.json', JSON.stringify(data, null, space) + '\n')
save('frozen', frozen)
save('selection', { hash, fixed, training }, 2)
