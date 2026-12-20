import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { rng } from '../../../src/random.ts'
import { publish } from '../../../simulation-engine/batch.ts'
import { opening, type Panel, type Start, type Outcome } from '../drill.ts'
import { deg, normal } from '../perception.ts'
import { shift } from '../players.ts'
import { paired, summary } from '../stats.ts'

export type Condition = Panel | 'combined' | 'oblique'
export const combined = { ...normal, edge: 55 * deg, detail: .02, delayTicks: 2 }

export function scenario(seed: number, condition: Condition): Start {
  const s = opening(seed, condition === 'combined' || condition === 'oblique' ? 'standard' : condition)
  if (condition === 'combined') s.lens = combined
  if (condition === 'oblique') {
    // A small miss across the boot changes the outgoing normal. Nothing
    // overrides the actual strike, even if the kick now misses the receiver.
    const displacement = (rng(seed + 100_000_000)() - .5) * .05
    Object.assign(s.passer, shift(s.passer, s.direction + Math.PI / 2, displacement))
  }
  return s
}

export function compare(current: Outcome[], previous: Outcome[]) {
  assert.equal(current.length, previous.length)
  for (const [i, o] of current.entries()) assert.equal(o.kick, previous[i].kick)
  return paired(current, previous)
}

export function compact(outcomes: Outcome[]) {
  const { received, retained, clean, settledTouch, intercepted, firstSpeed, gapAfter200ms, defenderControl,
    observedDefender, turns, returns, strictReturns, blindSeconds, firstScan, beforeTouch } = summary(outcomes)
  return { received, retained, clean, settledTouch, intercepted, firstSpeed, gapAfter200ms, defenderControl,
    observedDefender, turns, returns, strictReturns, blindSeconds, firstScan, beforeTouch }
}

export const out = 'artifacts/scanning/anticipation'
export function save(name: string, data: unknown) {
  mkdirSync(out, { recursive: true })
  publish(out + '/' + name + '.json', JSON.stringify(data, null, 2) + '\n')
}

export const practice = ['standard', 'combined', 'fast', 'oblique'] as const
export const seeds = [113, 127, 151]
