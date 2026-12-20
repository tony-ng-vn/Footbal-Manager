// Training and diagnostics only. The policy never imports these rollouts.
import { decisionTicks, finishPossession, observe } from '../../../../src/possession.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { features } from './policy.ts'

export function table(seed: number) {
  const start = passStart(seed)
  const x = features(observe(start, start.players[0], false))
  const y = decisionTicks.map(wait => trainingRuns.map(run =>
    outcome(finishPossession(start, passOptions(wait, run)))))
  return { x, y }
}

export type Row = ReturnType<typeof table>

export function collect(first: number, size: number) {
  const t = performance.now()
  const rows = Array.from({ length: size }, (_, i) => table(first + i))
  console.error({ first, size, trials: size * trainingRuns.length * decisionTicks.length,
    seconds: (performance.now() - t) / 1000, maxRSS: process.resourceUsage().maxRSS })
  return rows
}
