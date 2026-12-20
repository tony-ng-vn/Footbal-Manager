import assert from 'node:assert/strict'
import { decisionTicks } from '../../../../src/possession.ts'
import { trainingRuns } from '../../../../src/stopping.ts'
import { projection, type Policy } from './policy.ts'
import type { Row } from './table.ts'

type Role = 'attacker' | 'defender'
export type Game = { cuts: number[], cells: number[][][] }
export type Pair = Record<Role, Policy>
export const constant = (tick: number): Policy => ({ cuts: [], ticks: [tick] })

// Binning uses only opening features. Each cell sums actual
// returns for each action pair. No individual opening is retained at inference.
export function group(rows: Row[], bins: number, signed = false): Game {
  assert.equal(rows.length % bins, 0)
  const size = rows.length / bins
  const sorted = rows.map(({ x, y }) => ({ gap: projection(x), y })).sort((a, b) => a.gap - b.gap)
  const cuts = Array.from({ length: bins - 1 }, (_, i) => sorted[(i + 1) * size - 1].gap)
  const cells = Array.from({ length: bins }, (_, i) => {
    const part = sorted.slice(i * size, (i + 1) * size)
    if (i) assert.ok(part[0].gap > cuts[i - 1])
    return decisionTicks.map((_, a) => trainingRuns.map((_, d) =>
      part.reduce((sum, row) => {
        const o = row.y[a][d]
        return sum + Number(o.received) - Number(signed && o.intercepted)
      }, 0)))
  })
  return { cuts, cells }
}

// All fitted opponents share the training partition. Constants span all bins.
// A repeated opponent retains its share of the population, even if two
// checkpoints choose the same action in this particular situation.
export function fit(game: Game, role: Role, opponents: Policy[]): Policy {
  const attack = role === 'attacker'
  const own = attack ? decisionTicks : trainingRuns
  const other: readonly number[] = attack ? trainingRuns : decisionTicks
  assert.ok(opponents.length)
  for (const p of opponents) if (p.cuts.length) assert.deepEqual(p.cuts, game.cuts)
  const ticks = game.cells.map((cell, i) => {
    const actions = opponents.map(p => other.indexOf(p.ticks[p.cuts.length ? i : 0]))
    const scores = (attack ? cell : cell[0]).map((_, a) =>
      actions.reduce((s, d) => s + (attack ? cell[a][d] : -cell[d][a]), 0))
    return own[scores.indexOf(Math.max(...scores))]
  })
  return { cuts: game.cuts, ticks }
}

export const trainers = { attacker: constant(0), defender: constant(12) }
export const practice = (game: Game): Pair => ({
  attacker: fit(game, 'attacker', [trainers.defender]),
  defender: fit(game, 'defender', [trainers.attacker]),
})

export function compete(game: Game, fixed: Pair, mode: 'alternating' | 'history' | 'anchor') {
  const pool = [trainers, fixed]
  function rivals(role: Role, newest?: Policy) {
    const all = pool.map(pair => pair[role])
    if (newest) all.push(newest)
    if (mode === 'alternating') return all.slice(-1)
    if (mode === 'history') return all
    // One copy of the original trainer per learned rival gives it half the mass.
    return all.slice(1).flatMap(p => [all[0], p])
  }
  for (let i = 0; i < 4; i++) {
    const attacker = fit(game, 'attacker', rivals('defender'))
    const defender = fit(game, 'defender', rivals('attacker', attacker))
    pool.push({ attacker, defender })
  }
  return pool.slice(2)
}
