// Run with Node 24 from the project root. No Python callback per simulation.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { finishPossession, startingWorld } from '../../src/possession.ts'
import { passOptions, passStart } from '../../src/pass-scenarios.ts'
import { choose, passInput, predict, reflect, timings, type Network } from '../../src/pass-model.ts'
import { rng } from '../../src/random.ts'
import { TICK_HZ } from '../../src/types.ts'

const dir = 'artifacts/intelligence'
const save = (name: string, data: unknown, compact = false) =>
  writeFileSync(join(dir, name + '.json'), JSON.stringify(data, null, compact ? 0 : 2) + '\n')
const read = (name: string) => JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'))
const round = (n: number) => Math.round(n * 10000) / 10000

function original(first: number) {
  const controls: Record<number, number> = { 5: 0, 7: 0, 8: 0 }
  let identical = 0
  for (let seed = first; seed < first + 100; seed++) {
    const kicks = [5,7,8].map(y => {
      const end = finishPossession(startingWorld(seed, y))
      controls[y] += Number(end.control === 'home-7')
      return JSON.stringify(end.touches[0])
    })
    if (new Set(kicks).size === 1) identical++
  }
  return { first, controls, identical }
}

// Input and labels are produced separately. Only x reaches the policy.
function row(seed: number, mirror: boolean, challenge: boolean, runTicks: number) {
  const start = passStart(seed, mirror, challenge)
  const x = passInput(start)
  const outcomes = timings.map(wait => {
    const { touches, control } = finishPossession(start, passOptions(wait, runTicks))
    const kicked = touches[0]?.player === 'home-8' && touches[0].action === 'pass'
    const received = kicked && control === 'home-7'
    return { received, clean: received && !touches.some(t => t.player === 'away-3'),
      intercepted: control === 'away-3', retained: control?.startsWith('home-') ?? false,
      loose: !control, kicked }
  })
  return { seed, mirror, x, y: outcomes.map(t => Number(t.received)), outcomes }
}
type Row = ReturnType<typeof row>

function generate(first: number, count: number, challenge = false, runTicks = 12) {
  const rows: Row[] = []
  const t = performance.now()
  for (let i = first; i < first + count; i++) {
    for (const mirror of [false, true]) rows.push(row(i, mirror, challenge, runTicks))
  }
  const seconds = (performance.now() - t) / 1000
  const counts: Record<string, number> = { '00':0, '01':0, '10':0, '11':0 }
  for (const r of rows) counts[r.y.join('')]++
  const stats = { first, count, challenge, runTicks, counts, seconds: round(seconds),
    trialsPerSec: Math.round(2 * rows.length / seconds) }
  console.log(stats)
  return { rows, stats }
}

// Simple baseline. Estimate crossing from constant defender velocity and a
// straight pass at 10 m/s. Choose the greater predicted lateral separation.
function geometry(x: number[]) {
  const approach = Math.sqrt(2 * Math.max(0, 3*x[1] - .61) / 9)
  const crossing = 20*x[2] / (10 - x[4]*6)
  return choose(timings.map(t => Math.abs(x[3]*8 + x[5]*6*(approach + t/TICK_HZ + crossing))))
}

type Policy = (x: number[]) => number
function evaluate(rows: Row[], policy: Policy) {
  const actions = rows.map(r => policy(r.x))
  const n = rows.length
  const chosen = rows.map((r, i) => r.outcomes[actions[i]])
  const total = (flag: keyof Row['outcomes'][number]) => chosen.filter(o => o[flag]).length
  const changed = rows.flatMap((r,i) => r.y[0] === r.y[1] ? [] : [r.y[actions[i]]])
  const won = changed.filter(Boolean).length
  // Pair each seed with its mirror before estimating uncertainty.
  const diffs: number[] = []
  let disagree = 0
  for (let i = 0; i < n; i += 2) {
    const delta = (k: number) => rows[k].y[actions[k]] - rows[k].y[0]
    diffs.push((delta(i) + delta(i+1)) / 2)
    if (actions[i] !== actions[i+1]) disagree++
  }
  const mean = diffs.reduce((a,b) => a+b, 0) / diffs.length
  const se = Math.sqrt(diffs.reduce((s,d) => s+(d-mean)**2,0)/(diffs.length-1)/diffs.length)
  return { n, received:total('received'), clean:total('clean'), intercepted:total('intercepted'),
    loose:total('loose'), retained:total('retained'), kicked:total('kicked'),
    waited:actions.filter(Boolean).length, decisive:changed.length, won, disagree,
    gain:round(mean), ci95:[round(mean-1.96*se),round(mean+1.96*se)] }
}

function compare(rows: Row[], models: Record<string, Policy> = {}) {
  const random = rng(1977)
  const policies: Record<string, Policy> = {
    now: () => 0, wait: () => 1, random: () => Number(random() < .5), geometry,
  }
  Object.assign(policies, models)
  return Object.fromEntries(Object.entries(policies).map(([name,p]) => [name,evaluate(rows,p)]))
}

function collect() {
  const replication = [original(1),original(0)]
  console.log(replication)
  const train = generate(1000, 4000)
  const validation = generate(12000, 800)
  save('observations', { train:train.rows, validation:validation.rows }, true)
  save('positions', { train:train.rows.map(maskVelocity), validation:validation.rows.map(maskVelocity) }, true)
  const baseline = compare(validation.rows)
  console.table(baseline)
  save('benchmark', { replication, train:train.stats, validation:validation.stats, baseline,
    peakMiB:round(process.resourceUsage().maxRSS / 1024) })
}

const positions = (x: number[]) => [...x.slice(0,4),0,0]
function maskVelocity(r: Row) {
  return { x:positions(r.x), y:r.y }
}

mkdirSync(dir, { recursive:true })
const mode = process.argv[2]
if (mode === 'collect') collect()

if (mode === 'reflect') {
  const data = read('observations')
  const transform = (r: Row) => ({ x: reflect(r.x), y:r.y })
  save('symmetric', { train:data.train.map(transform), validation:data.validation.map(transform) }, true)
}

function finalEvaluation() {
  const validation: Row[] = read('observations').validation
  const models: Record<string, Policy> = {}
  for (const family of ['position', 'motion', 'symmetric']) {
    const inputs = family === 'position' ? positions : family === 'motion' ? (x: number[]) => x : reflect
    const load = (stage: string): Policy => {
      const net: Network = read(family + '/' + stage)
      return x => choose(predict(net, inputs(x)))
    }
    const metrics = read(family + '/metrics')
    models[family] = load('best')
    for (const run of metrics.runs) {
      const policy = load('seed-' + run.seed)
      const check = evaluate(validation, policy)
      // Verify the JS deployment against the CPU trainer before opening test cases.
      assert.equal(check.received, Math.round(check.n * run.best.reception))
      assert.equal(check.waited, run.best.actions[1])
      if (family === 'symmetric') models['seed' + run.seed] = policy
    }
    if (family === 'symmetric') {
      models.untrained = load('untrained')
      models.early = load('early')
    }
  }

  const infer = models.symmetric
  for (const r of validation) infer(r.x)
  const n = 50000
  const start = performance.now()
  let waited = 0
  for (let i = 0; i < n; i++) waited += infer(validation[i % validation.length].x)
  const inference = { n, waited, meanUs:round(1000 * (performance.now() - start) / n) }
  const group = (data: ReturnType<typeof generate>) => ({
    starts:data.stats, policies:compare(data.rows, models),
  })
  const results = {
    validation:compare(validation, models),
    familiar:group(generate(20000,1200)),
    longer:group(generate(30000,1200,true)),
    reactive:group(generate(40000,1200,false,0)),
    inference, peakMiB:round(process.resourceUsage().maxRSS / 1024),
  }
  save('evaluation', results)
  console.log(inference, results.peakMiB)
  for (const g of [results.familiar, results.longer, results.reactive]) console.table(g.policies)
}

if (mode === 'evaluate') finalEvaluation()
if (!['collect', 'reflect', 'evaluate'].includes(mode)) throw Error('Expected collect, reflect or evaluate')
