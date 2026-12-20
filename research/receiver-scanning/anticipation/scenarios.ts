import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { OFFSET } from '../../../src/possession.ts'
import { RADIUS } from '../../../src/physics/types.ts'
import { rng } from '../../../src/random.ts'
import { publish } from '../../../simulation-engine/batch.ts'
import { opening, type Panel, type Start, type Outcome } from '../drill.ts'
import { bearing, deg, gap, normal } from '../perception.ts'
import { shift } from '../players.ts'
import { paired, summary } from '../stats.ts'

export type Condition = Panel | 'combined' | 'oblique' | 'concealed' | 'rotated'
export const combined = { ...normal, edge: 55 * deg, detail: .02, delayTicks: 2 }

export function scenario(seed: number, condition: Condition): Start {
  const base = condition === 'combined' || condition === 'oblique' || condition === 'concealed' ||
    condition === 'rotated' ? 'standard' : condition
  const s: Start = opening(seed, base)
  if (condition === 'concealed') {
    const ball = s.ball.position
    s.passer.x = ball.x - gap(s.passer, ball)
    s.passer.y = ball.y
    // Run toward the point where the extended boot should first meet the
    // ball. Run-up and foot orientation can now disagree. Still a live kick.
    s.approach = bearing(s.passer, shift(ball, s.direction, -OFFSET - .1 - RADIUS))
  }
  if (condition === 'rotated') {
    for (const p of [s.passer, s.defender, s.receiver, s.ball.position]) {
      p.x *= -1
      p.y *= -1
    }
    for (const p of [s.passer, s.defender, s.receiver]) p.facing += Math.PI
    s.direction += Math.PI
  }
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
