import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { decisionTicks } from '../../../../src/possession.ts'
import { trainingRuns } from '../../../../src/stopping.ts'
import { compare } from '../../stopping/paired.ts'
import { compete, constant, fit, group, practice, trainers, type Pair, type Game } from './learn.ts'
import { ticks, type Policy } from './policy.ts'
import { collect } from './table.ts'

const ablation = process.argv.includes('--ablation')
const train = collect(ablation ? 3114000 : 3110000, 4000)
const valid = collect(ablation ? 3121000 : 3120000, 1000)
const game = group(train, 40)
const baseline = practice(group(train, 1))
const fixed = practice(game)

function play(attacker: Policy, defender: Policy) {
  const runs: readonly number[] = trainingRuns
  return valid.map(({ x, y }) => y[decisionTicks.indexOf(ticks(attacker, x))][runs.indexOf(ticks(defender, x))])
}

function score(attacker: Policy, defender: Policy) {
  const results = play(attacker, defender)
  const count = (key: 'received' | 'clean' | 'intercepted' | 'loose' | 'retained') =>
    results.filter(row => row[key]).length
  return { received: count('received'), clean: count('clean'), intercepted: count('intercepted'),
    loose: count('loose'), retained: count('retained') }
}

function versus(pair: Pair, control: Pair) {
  const attack = (p: Pair) => play(p.attacker, trainers.defender).map(o => o.received)
  const defend = (p: Pair) => play(trainers.attacker, p.defender).map(o => !o.received)
  return { attack: compare(attack(pair), attack(control), 1), defense: compare(defend(pair), defend(control), 1) }
}

const save = process.argv.includes('--save')
function report(name: string, value: unknown) {
  const file = new URL(name, import.meta.url)
  const body = JSON.stringify(value) + '\n'
  if (save) writeFileSync(file, body)
  else assert.equal(readFileSync(file, 'utf8'), body, 'Mismatch in ' + name)
}

// Separate development set. Never overwrite the frozen checkpoints here.
if (ablation) {
  const immediate = constant(0)
  const inspect = (pair: Pair) => ({
    againstTrainer: score(pair.attacker, trainers.defender),
    againstImmediate: score(pair.attacker, immediate),
    defending: score(immediate, pair.defender),
  })
  const signed = group(train, 40, true)
  const controlFit = practice(signed)
  report('ablation-defenders.json', { denial: fixed.defender, signed: controlFit.defender })
  function effects(cells: Game, original: Pair) {
    const history = compete(cells, original, 'history').at(-1)!
    const anchor = compete(cells, original, 'anchor').at(-1)!
    const receptions = (a: Pair, d: Policy) => play(a.attacker, d).map(o => o.received)
    const controls = (d: Pair) => play(immediate, d.defender).map(o => o.intercepted)
    return { fixed: inspect(original), history: inspect(history), anchor: inspect(anchor),
      changeVsTrainer: compare(receptions(anchor, trainers.defender), receptions(history, trainers.defender), 1),
      changeVsImmediate: compare(receptions(anchor, immediate), receptions(history, immediate), 1),
      changeInFixedControl: compare(controls(original), controls(fixed), 1) }
  }
  report('ablation.json', { openings: valid.length, immediate: inspect({ attacker: immediate, defender: immediate }),
    reception: effects(game, fixed), signed: effects(signed, controlFit) })
  console.log(save ? 'Saved ablation.' : 'Reproduced ablation.')
  process.exit(0)
}

const gain = versus(fixed, baseline)
console.error({ baseline, gain })
assert.ok(Math.max(gain.attack.delta, gain.defense.delta) > .01 &&
  Math.min(gain.attack.delta, gain.defense.delta) >= 0, 'Fixed-opponent gate failed')

const uniform = {
  attacker: fit(game, 'attacker', trainingRuns.map(constant)),
  defender: fit(game, 'defender', decisionTicks.map(constant)),
}
const rounds = { alternating: compete(game, fixed, 'alternating'), history: compete(game, fixed, 'history') }
const endpoints = { fixed, uniform, alternating: rounds.alternating.at(-1)!, history: rounds.history.at(-1)! }
const entries = Object.entries({ baseline, ...endpoints })

function profile(pair: Pair) {
  const counts = (p: Policy, options: readonly number[]) => {
    const actions = valid.map(row => ticks(p, row.x))
    return options.map(tick => actions.filter(value => value === tick).length)
  }
  return {
    waitCounts: counts(pair.attacker, decisionTicks), runCounts: counts(pair.defender, trainingRuns),
    againstFixed: versus(pair, baseline),
    attackGrid: trainingRuns.map(run => score(pair.attacker, constant(run)).received),
    defenseGrid: decisionTicks.map(wait => score(constant(wait), pair.defender).received),
    crossPlay: Object.fromEntries(entries.map(([k, rival]) => [k, score(pair.attacker, rival.defender)])),
    trainer: score(pair.attacker, trainers.defender),
  }
}

const validation = {
  openings: valid.length, waitTicks: decisionTicks, runTicks: trainingRuns,
  profiles: Object.fromEntries(entries.map(([key, p]) => [key, profile(p)])),
  rounds: Object.fromEntries(Object.entries(rounds).map(([key, pairs]) => [key, pairs.map((pair, i) => {
    const before = pairs[i - 1] ?? fixed
    const changed = (role: keyof Pair) =>
      valid.filter(({ x }) => ticks(pair[role], x) !== ticks(before[role], x)).length
    return { changedAttack: changed('attacker'), changedDefense: changed('defender'),
      againstFixed: versus(pair, baseline), paired: score(pair.attacker, pair.defender) }
  })])),
}

report('checkpoints.json', { ...endpoints, rounds })
report('validation.json', validation)
console.log(save ? 'Saved all rounds and validation.' : 'Reproduced all rounds and validation.')
