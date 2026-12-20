import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { rng } from '../../../../src/random.ts'
import { fit, predict, type Model } from './calibration.ts'
import { pilot } from './pilot.ts'
import { play, restart, trial, type Trial } from './trials.ts'

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length
const round = (x: number) => Math.round(x * 1e6) / 1e6
function paired(gains: number[]) {
  const delta = mean(gains)
  const half = 1.96 * Math.sqrt(mean(gains.map(x => (x - delta) ** 2)) / (gains.length - 1))
  return [delta, delta - half, delta + half].map(round)
}

function score(model: Model, rows: Trial[]) {
  const forecast = rows.map(r => predict(model, r.query))
  for (const p of forecast) {
    for (const scores of Object.values(p)) {
      assert.ok(scores.every(x => x >= 0 && x <= 1))
      assert.ok(scores[0] + scores[1] <= 1 + 1e-12 && scores[2] + scores[3] <= 1 + 1e-12)
    }
  }
  const methods = Object.keys(forecast[0]) as (keyof typeof forecast[number])[]
  const columns = [0, 1, 2, 3]
  const brier = (method: typeof methods[number], col: number) =>
    rows.map((r, i) => (r.y[col] - forecast[i][method][col]) ** 2)
  const losses = Object.fromEntries(methods.map(m => [m, columns.map(j => round(mean(brier(m, j))))]))
  const joint = brier('joint', 0)
  const gain = Object.fromEntries(methods.filter(m => m !== 'joint').map(m =>
    [m, paired(brier(m, 0).map((v, i) => v - joint[i]))]))
  const reliability = Array.from({ length: 5 }, (_, bucket) => {
    const indices = forecast.flatMap((p, i) => Math.min(4, Math.floor(5 * p.joint[0])) === bucket ? [i] : [])
    if (!indices.length) return [0]
    return [indices.length, round(mean(indices.map(i => forecast[i].joint[0]))), round(mean(indices.map(i => rows[i].y[0])))]
  })
  function timing(col: number) {
    const actual = rows.filter(r => r.y[col])
    const eta = (r: Trial) => col ? r.query.reach.farFirst : r.query.reach.first
    const possible = actual.filter(r => Number.isFinite(eta(r)))
    const errors = actual.map(r => Math.abs(r.time! - (col ? r.query.coast.farClosest : r.query.coast.closest)))
    return {
      actual: actual.length, possible: possible.length,
      coastClosestMAE: actual.length ? round(mean(errors)) : null,
      meanReachLead: possible.length ? round(mean(possible.map(r => r.time! - eta(r)))) : null,
    }
  }
  return {
    n: rows.length, nearDefends: rows.filter(r => r.nearDefends).length,
    counts: columns.map(j => rows.filter(r => r.y[j]).length),
    nearTouchThenControl: rows.filter(r => r.y[0] && r.y[2]).length,
    nearTouchFarControl: rows.filter(r => r.y[0] && r.y[3]).length,
    losses, gain, reliability, nearTime: timing(0), farTime: timing(1),
  }
}

function holdout(model: Model) {
  const confirmation = score(model, Array.from({ length: 2000 }, (_, i) => trial(3330000 + i)))
  const intermediate: Trial[] = [], long: Trial[] = [], same: Trial[] = [], swapped: Trial[] = []
  for (let seed = 3340000; seed < 3341000; seed++) {
    const ticks = [2, 6, 10, 14][Math.floor(rng(seed ^ 0xbf486821)() * 4)]
    intermediate.push(trial(seed, ticks))
    long.push(trial(seed, undefined, true))
    const opening = play(seed)
    const original = restart(opening, false), exchanged = restart(opening, true)
    assert.deepEqual(original.query, exchanged.query)
    same.push(original)
    swapped.push(exchanged)
  }
  return {
    confirmation, intermediate: score(model, intermediate), long: score(model, long),
    same: score(model, same), swapped: score(model, swapped),
    roleChanges: [0, 1, 2, 3].map(j => same.filter((r, i) => r.y[j] !== swapped[i].y[j]).length),
  }
}

const read = (file: string) => readFileSync(new URL(file, import.meta.url))
function fingerprint(files: string[]) {
  const hash = createHash('sha256')
  for (const file of files) hash.update(file).update(read(file))
  return hash.digest('hex')
}

function run(command: string) {
  if (command === 'pilot') return pilot()
  const source = fingerprint([
    'protocol.md', 'experiment.ts', 'space.ts', 'trials.ts', 'pilot.ts', 'calibration.ts',
    ...['pass-scenarios', 'possession', 'random', 'stopping', 'types', 'physics/motion', 'physics/shot',
      'physics/strike', 'physics/types'].map(f => '../../../../src/' + f + '.ts'),
  ])
  if (command === 'fit') {
    const training = Array.from({ length: 4000 }, (_, i) => trial(3310000 + i))
    const model = fit(training)
    const validation = score(model, Array.from({ length: 1000 }, (_, i) => trial(3320000 + i)))
    return { source, train: training.length, model, validation }
  }
  assert.equal(command, 'confirm', 'Choose pilot, fit or confirm')
  const frozen = JSON.parse(read('frozen.json').toString()) as { source: string, model: Model }
  assert.equal(source, frozen.source, 'The protocol, code or simulation changed after fitting')
  return { frozen: createHash('sha256').update(read('frozen.json')).digest('hex'), ...holdout(frozen.model) }
}

const start = performance.now()
const result = run(process.argv[2])
console.log(JSON.stringify(result))
console.error({ seconds: (performance.now() - start) / 1000, cpuMicroseconds: process.cpuUsage(), peakKiB: process.resourceUsage().maxRSS })
