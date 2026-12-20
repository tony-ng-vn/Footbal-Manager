// This module imports frozen decisions and the stock simulation only.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession, observe, type Sample } from '../../../../src/possession.ts'
import { trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import checkpoints from '../competition/checkpoints.json' with { type: 'json' }
import reward from '../competition/ablation-defenders.json' with { type: 'json' }
import { decide, type Policy } from '../competition/policy.ts'
import { forecastOptions } from '../reference.ts'

for (const [path, digest] of Object.entries({
  '../competition/checkpoints.json': '9f10c25b3da00f1510d9adc2884bb76fc8fa43c301bd60925202524a46ed0a40',
  '../competition/ablation-defenders.json': '5dc8cd3d8f8b5d344a10c670ffbb16ffc6a1e181b6c368b3df8c117e91fcaf88',
  '../../stopping/results/policy.json': '875f3013cd166998fd623bf66b8a07d9d384e2f7d0dea57f5859124ebdfe1125',
})) assert.equal(hash('sha256', readFileSync(new URL(path, import.meta.url))), digest, path)
assert.deepEqual(reward.denial.cuts, reward.signed.cuts)

export type Role = 'attacker' | 'defender'
export const series = { latest: checkpoints.rounds.alternating, history: checkpoints.rounds.history }
const teams: Record<string, Record<Role, Policy>> = { fixed: checkpoints.fixed, uniform: checkpoints.uniform }
for (const [name, rounds] of Object.entries(series)) {
  assert.equal(rounds.length, 4)
  rounds.forEach((pair, i) => { teams[name + (i + 1)] = pair })
}
assert.deepEqual(teams.latest4, checkpoints.alternating)
assert.deepEqual(teams.history4, checkpoints.history)

export const policies = Object.keys(teams)
const attackers = ['A0', ...policies], defenders = ['D0', ...policies]
export const offGrid = ['D2', 'D6', 'D10', 'D14']
export const odd = decisionTicks.slice(1).map(t => 'A' + (t - 1))
const cross = (a: string[], d: string[]) => a.flatMap(name => d.map(rival => [name, rival] as const))
export const panels = {
  primary: { first: 3130000, openings: 4000, pairs: [
    ...cross(attackers, [...policies, ...trainingRuns.map(t => 'D' + t)]),
    ...cross(decisionTicks.slice(1).map(t => 'A' + t), defenders),
  ] },
  transfer: { first: 3135000, openings: 2000, pairs: [
    ...cross(attackers, offGrid), ...cross([...odd, 'live002'], defenders),
  ] },
  reward: { first: 3140000, openings: 4000,
    pairs: cross([...attackers, ...odd, 'live002'], ['D0', 'denial', 'signed']) },
}

export type Study = keyof typeof panels

function trial(end: Sample, wait: number, run: number) {
  const result = outcome(end)
  const direct = result.kickTime !== null && end.touches[1]?.player === 'away-3'
  return { ...result, wait, run, denied: !result.received, direct }
}
export type Trial = ReturnType<typeof trial>
export type Plays = Record<string, Record<string, Trial[]>>

export function collect(study: Study, first: number, openings: number) {
  const plays: Plays = {}
  const { pairs } = panels[study]
  const runs = new Set<string>()
  for (const [a, d] of pairs) {
    plays[a] ??= {}
    assert.ok(!plays[a][d])
    plays[a][d] = []
    runs.add(d)
  }
  const waits = Object.keys(plays).filter(name => name !== 'live002')
  let replays = 0
  for (let i = 0; i < openings; i++) {
    const world = passStart(first + i)
    const passer = observe(world, world.players[0], false)
    const defender = observe(world, world.players[2], false)
    const wait: Record<string, number> = {}, run: Record<string, number> = {}
    for (const a of waits) wait[a] = teams[a] ? decide(teams[a].attacker, passer) : Number(a.slice(1))
    for (const d of runs) {
      const policy = d === 'signed' || d === 'denial' ? reward[d] : teams[d]?.defender
      run[d] = policy ? decide(policy, defender) : Number(d.slice(1))
    }

    // Run each distinct 002 matchup first. A fixed start can reuse that
    // physical trace only after the live controller actually chose its tick.
    const cache = new Map<string, Trial>()
    const live = new Map<number, number>()
    for (const d of Object.keys(plays.live002 ?? {})) {
      const r = run[d]
      if (live.has(r)) continue
      const reader = forecastOptions(r)
      const end = finishPossession(world, reader.options)
      const w = reader.plan().selected
      live.set(r, w)
      cache.set(w + '/' + r, trial(end, w, r))
    }
    for (const [a, d] of pairs) {
      const r = run[d], w = a === 'live002' ? live.get(r)! : wait[a]
      const key = w + '/' + r
      let result = cache.get(key)
      if (!result) {
        result = trial(finishPossession(world, passOptions(w, r)), w, r)
        cache.set(key, result)
      }
      plays[a][d].push(result)
    }
    replays += cache.size
  }
  return { first, openings, replays, plays }
}
