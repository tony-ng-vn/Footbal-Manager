// One file per worker. All options use the identical motor, ball and sensor.
import { readFileSync } from 'node:fs'
import { play } from '../../../src/small-match/index.ts'
import type { Replay, Team } from '../../../src/small-match/model.ts'
import { audit } from '../evaluation/index.ts'
import { actions, features, policy, type Network } from './policy.ts'
import { game, trials, type Opportunity } from './trials.ts'

type Selector = { selected: string, best: Record<string, { net: Network, direct: number }> }
type Row = Opportunity & { outcomes: string[] }
const [path, start, count] = process.argv.slice(2)
const frozen: Selector = JSON.parse(readFileSync(path + '/selection.json', 'utf8'))
const models = Object.entries(frozen.best).map(([key, v]) => ({ key, choose: policy(v.net) }))
const active = policy(frozen.best[frozen.selected].net)
const full = policy(frozen.best.full.net)

function predictions({ view, plan, outcomes }: Row) {
  const { context } = features(view, plan)
  const choices = Object.fromEntries(models.map(m => [m.key, actions.indexOf(m.choose(view, plan))]))
  // Keep the original plan fixed. Does the release choice use a rival's
  // estimated movement beyond the other clues that led to that plan?
  const others = view.others.map(p => p.team === view.self.team ? p : { ...p, vx: 0, vy: 0 })
  choices.stationary = actions.indexOf(full({ ...view, others }, plan))
  return { tick: view.tick, player: view.self.id, pressure: context[0] > 0, outcomes, choices }
}

// Reproduce validation counts in the actual JS controller before testing.
const validation = readFileSync(path + '/validation.jsonl', 'utf8').trim().split('\n')
if (validation.length !== 96) throw Error('Missing validation games')
const totals = Object.fromEntries(models.map(m => [m.key, 0]))
validation.forEach((line, i) => {
  const { seed, choices, rows } = JSON.parse(line)
  if (seed !== 1001 + i || String(choices) !== String(actions)) throw Error('Unexpected validation game')
  for (const r of rows) {
    const { outcomes, choices } = predictions(r)
    for (const key in totals) totals[key] += Number(outcomes[choices[key]] === 'direct')
  }
})
for (const k in totals) if (totals[k] !== frozen.best[k].direct) throw Error('Different validation count for ' + k)

function describe(replay: Replay) {
  const { teams, liveSeconds, longestStall, errors, warnings } = audit(replay)
  const report = teams.map(({ openDirect, openPasses, turnovers, shots, goals }) =>
    ({ openDirect, openPasses, turnovers, shots, goals }))
  return { teams: report, liveSeconds, longestStall, errors, warnings: warnings.map(w => w.code) }
}

function live(seed: number, side?: Team) {
  const counts = { go: 0, delay: 0, reconsider: 0 }
  let consecutive = 0
  const runs = new Map<string, { tick: number, length: number }>()
  const replay = game(seed, (view, plan) => {
    if (plan.action !== 'pass') return 'go'
    const choice = active(view, plan)
    counts[choice]++
    if (choice !== 'go') {
      const old = runs.get(view.self.id)
      const length = old?.tick === view.tick - 1 ? old.length + 1 : 1
      runs.set(view.self.id, { tick: view.tick, length })
      consecutive = Math.max(consecutive, length)
    }
    return choice
  }, 60, side)
  return { ...describe(replay), counts, consecutive }
}

if (!Number.isSafeInteger(+start) || !Number.isSafeInteger(+count) || +count < 1) throw Error('Expected first seed and count')
for (let seed = +start; seed < +start + +count; seed++) {
  const decisions = trials(seed, [...actions]).map(predictions)
  const matches = [describe(play(seed)), live(seed), live(seed, 0), live(seed, 1)]
  console.log(JSON.stringify({ seed, model: frozen.selected, decisions, matches }))
  if (matches.some(m => m.errors.length)) throw Error('Inspect audit failure on seed ' + seed)
}
