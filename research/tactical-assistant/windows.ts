import { TICK_HZ } from '../../src/types.ts'
import { lineDrop, type CoachView, type Plan, type Adjustment } from '../../src/eleven/coaching.ts'
import type { Split } from './splits.ts'

export const panels = {
  train: { start: 1100020000, count: 64 },
  familiar: { start: 1160030000, count: 24 },
  changed: { start: 1160040000, count: 24 }
}
export function windowSeeds(split: Split) {
  const { start, count } = panels[split]
  return Array.from({ length: count }, (_, i) => start + i)
}

// Rotate the situation between four-seed blocks to mix kickoff and team.
export function situation(seed: number) {
  const choices = ['threat', 'pressure', 'earlyDefence', 'earlyBuild'] as const
  return choices[(seed + Math.floor(seed / 4)) % 4]
}

export const endSecond = 480
export function eligible(v: CoachView, seed: number, cooldown: number) {
  if (v.tick <= 120 * TICK_HZ || v.tick > endSecond * TICK_HZ || v.tick < cooldown ||
      v.progress >= 0 || v.possession === 'loose') return false
  const phase = v.possession === 'them'
    ? v.behind > 0 ? 'threat' : 'earlyDefence'
    : v.pressure >= 2 ? 'pressure' : 'earlyBuild'
  return situation(seed) === phase
}

// Up to the fork, both real coaches run. Afterward the controlled side
// experiments with a single sustained action, including before any alarm.
export function windowSampler(initial: Plan, seed: number) {
  let cooldown = 0
  return (view: CoachView, live: Plan, change?: Adjustment) => {
    const key = view.possession === 'us' ? 'support' : 'line'
    const before = change ? change.before : live[key]
    const take = eligible(view, seed, cooldown) && before === initial[key]
    if (change) cooldown = change.cooldownUntil
    if (!take) return
    const after = before + (key === 'line' ? -lineDrop : 3)
    return { tick: view.tick, key, before, after, triggered: !!change } as const
  }
}
