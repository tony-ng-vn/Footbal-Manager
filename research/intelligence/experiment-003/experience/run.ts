import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { rng } from '../../../../src/random.ts'
import { trainers } from '../competition/learn.ts'
import { features, projection } from '../competition/policy.ts'
import { bandit, freeze, play, type Bandit } from './bandit.ts'
import { clears, evaluate, odd, opening, type Policies } from './score.ts'

const start = performance.now(), cpu = process.cpuUsage()
const file = (name: string) => new URL(name + '.json', import.meta.url)
const read = (name: string) => readFileSync(file(name), 'utf8')
function report(name: string, data: object) {
  const body = JSON.stringify(data) + '\n'
  if (process.argv.includes('--save')) writeFileSync(file(name), body, { flag: 'wx' })
  else assert.equal(read(name), body, 'Mismatch in ' + name)
  console.log(name, hash('sha256', body))
}

const trainer = trainers.defender.ticks[0]
function pilot() {
  const gaps: number[] = []
  let received = 0
  for (let seed = 3700000; seed < 3700400; seed++) {
    const { seen, kick } = opening(seed)
    gaps.push(projection(features(seen)))
    received += Number(kick(0, trainer).received)
  }
  assert.ok(received > 0 && received < gaps.length && gaps.every(Number.isFinite))
  gaps.sort((a, b) => a - b)
  const cuts = Array.from({ length: 19 }, (_, i) => gaps[(i + 1) * 20 - 1])
  cuts.forEach((cut, i) => assert.ok(cut < gaps[(i + 1) * 20]))
  return { trials: gaps.length, received, cuts }
}

const seeds = [3779991, 3779992, 3779993]
const opponents = [trainer, 4, 0]
function practice(learners: Bandit[], stage: 0 | 1 | 2, history = false) {
  const first = [3710000, 3726000, 3734000][stage], size = stage ? 8000 : 16000
  const schedule = rng(3779988 + stage)
  const runs = Array.from({ length: size }, () =>
    opponents[history ? Math.floor(schedule() * (stage + 1)) : stage])
  let trials = 0
  const received = learners.map((learner, i) => {
    const draw = rng(seeds[i] + 3 * stage)
    let wins = 0
    runs.forEach((run, j) => {
      const { seen, kick } = opening(first + j)
      play(learner, seen, draw(), wait => {
        const hit = kick(wait, run).received
        trials++
        wins += Number(hit)
        return hit
      })
    })
    return wins
  })
  assert.equal(trials, size * learners.length)
  return { trials, received, runs: opponents.map(d => runs.filter(r => r === d).length) }
}

function fit() {
  const { cuts } = JSON.parse(read('pilot'))
  const fixed = seeds.map(() => bandit(cuts)), control = seeds.map(() => bandit([]))
  const costs: Record<string, ReturnType<typeof practice>> = {
    fixed: practice(fixed, 0), control: practice(control, 0),
  }
  const policies: Policies = {
    now: seeds.map(() => trainers.attacker), control: control.map(freeze), fixed: fixed.map(freeze),
  }
  const validation = evaluate(policies, 3780000, 2000, [trainer])
  const paired = validation.panels.D12.paired
  const gate = clears(paired['fixed-control']) && clears(paired['fixed-now'])
  console.log({ paired, gate })
  if (gate) for (const arm of ['latest', 'history']) {
    const branch = structuredClone(fixed)
    costs[arm + 'Mid'] = practice(branch, 1, arm === 'history')
    policies[arm + 'Mid'] = branch.map(freeze)
    costs[arm] = practice(branch, 2, arm === 'history')
    policies[arm] = branch.map(freeze)
  }
  const trials = Object.values(costs).reduce((sum, stage) => sum + stage.trials, 0)
  assert.equal(trials, gate ? 192000 : 96000)
  return { trials, costs, policies, validation, gate }
}

const stage = process.argv[2]
if (stage === 'pilot') report('pilot', pilot())
else if (stage === 'fit') report('frozen', fit())
else if (stage === 'confirm') {
  const raw = read('frozen'), digest = hash('sha256', raw)
  assert.equal(process.argv[3], digest, 'Supply the frozen digest printed by fit')
  const { policies } = JSON.parse(raw)
  const scores = evaluate(policies, 3790000, 4000, [...opponents, ...odd])
  report('results', { digest, ...scores })
} else throw Error('Expected pilot, fit or confirm <digest>')

const used = process.cpuUsage(cpu)
console.log(process.version, { wallSeconds: (performance.now() - start) / 1000,
  cpuSeconds: (used.user + used.system) / 1e6, peakMiB: process.resourceUsage().maxRSS / 1024 })
