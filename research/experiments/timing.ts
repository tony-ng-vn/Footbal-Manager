// The Python coordinator sends one request per phase. Keep physics and
// deployment inference in TypeScript, and keep the trainer out of the viewer.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { batch, physicsFingerprint, publish, simulationFingerprint, type Row } from '../../simulation-engine/batch.ts'
import { decisionTicks } from '../../src/possession.ts'
import { readPass, type Forecast } from '../../src/pass-forecast.ts'
import { defenseFor } from '../../src/stopping.ts'
import { intermediateFor } from '../intelligence/stopping/comparison.ts'
import { decide, offset, type Model } from '../intelligence/stopping/policies.ts'
import { play, summarize } from './evaluate.ts'

const folder = process.argv[2]
const request = JSON.parse(readFileSync(0, 'utf8'))
const dataset = join(folder, 'data.json')
const simulator = simulationFingerprint()
const reference = readFileSync('research/intelligence/stopping/results/policy.json')
const baseline = hash('sha256', reference)

async function collect() {
  const { train, selection, workers } = request
  const start = performance.now()
  const options = { workers: Math.min(workers, availableParallelism()), refresh: false }
  const practice = await batch(101000, train, false, options)
  const select = await batch(110000, selection, false, options)
  assert.equal(simulationFingerprint(), simulator, 'Simulator changed during collection')
  const data = { train: practice.rows, validation: select.rows }
  if (request.demonstrate || request.distances) {
    // Never expose a later revision, hidden reaction or actual outcome to the demonstrator.
    const policy: Forecast = JSON.parse(reference.toString())
    const label = (row: Row) => {
      const x = row.x[0]
      const teacher = request.demonstrate ? readPass(policy).look(x).start : undefined
      const cues = request.distances ? { current: offset(x, 'current'), projected: offset(x, 'projected', policy.pace) } : undefined
      return { ...row, teacher, cues }
    }
    data.train = data.train.map(label)
    data.validation = data.validation.map(label)
  }
  const payload = JSON.stringify(data) + '\n'
  const sha256 = hash('sha256', payload)
  if (request.sha256) assert.equal(sha256, request.sha256, 'Dataset changed before recovery')
  publish(dataset, payload)
  const reusedRows = practice.reused + select.reused
  return { simulator, baseline, node: process.version, sha256, physics: physicsFingerprint(),
    seconds: (performance.now() - start) / 1000, workers: Math.max(practice.workers, select.workers),
    reusedRows, simulated: (train + selection - reusedRows) * decisionTicks.length }
}

type Checkpoint = { name: string, epoch: number, received: number, weightsSHA256: string }

function checkedModel(validation: Row[], fit: Checkpoint) {
  const read = (file: string) => readFileSync(join(folder, 'fits', fit.name, file + '.json'), 'utf8')
  const load = (file: string) => JSON.parse(read(file))
  const { best, config } = load('metrics')
  assert.equal(best.epoch, fit.epoch)
  assert.equal(config.dataSHA256, request.sha256)
  const weights = read('best')
  assert.equal(hash('sha256', weights), fit.weightsSHA256)
  const checkpoint = load('steps').snapshots[best.epoch]
  // Only the training labels change. All opening policies commit once.
  const mode = ['change', 'imitate'].includes(config.mode) ? 'direct' : config.mode
  const model: Model = { mode, seed: config.seed, epoch: best.epoch, weights: JSON.parse(weights) }
  if (config.cue) model.cue = config.cue
  if (model.cue === 'projected') model.pace = JSON.parse(reference.toString()).pace
  assert.deepEqual(model.weights, checkpoint.weights)
  const stops = validation.map(row => decide(model, row.x))
  assert.deepEqual(stops, checkpoint.stops, 'Exported policy disagrees with PyTorch on selection')
  const hits = validation.map((row, i) => row.y[stops[i]] ?? 0).join('')
  assert.equal(hits, checkpoint.hits)
  assert.equal(hits.split('1').length - 1, fit.received)
  return model
}

function freeze() {
  const raw = readFileSync(dataset)
  assert.equal(hash('sha256', raw), request.sha256)
  const { validation }: { validation: Row[] } = JSON.parse(raw.toString())
  const totals = decisionTicks.map((_, i) => validation.filter(row => row.y[i]).length)
  const model = checkedModel(validation, request.selected)
  const control = request.control ? checkedModel(validation, request.control) : undefined
  return { model, control, fixedSlot: totals.indexOf(Math.max(...totals)), baseline }
}

function evaluate() {
  const { first, n, unfamiliar, frozen } = request
  assert.equal(frozen.baseline, baseline, 'Forecast benchmark changed')
  const forecast = JSON.parse(reference.toString())
  const rows = Array.from({ length: n }, (_, i) => {
    const seed = first + i
    return play(seed, unfamiliar ? intermediateFor(seed) : defenseFor(seed),
      frozen.model, frozen.fixedSlot, forecast, frozen.control)
  })
  return summarize(rows)
}

if (request.simulator) assert.equal(request.simulator, simulator, 'Changed simulation between phases')
if (request.physics) assert.equal(request.physics, physicsFingerprint(), 'Changed physics since publication')
if (request.phase === 'freeze' || request.phase === 'check') {
  assert.equal(request.baseline, baseline, 'Forecast benchmark changed since collection')
}
switch (request.phase) {
  case 'collect': console.log(JSON.stringify(await collect())); break
  case 'check': console.log(true); break
  case 'freeze': console.log(JSON.stringify(freeze())); break
  case 'evaluate': console.log(JSON.stringify(evaluate())); break
  default: throw new Error('Unknown timing phase')
}
