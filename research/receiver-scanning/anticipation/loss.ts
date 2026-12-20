import type { Outcome } from '../drill.ts'
import { interval } from '../stats.ts'

export function losses(old: Outcome[], revised: Outcome[]) {
  const oldLoss = old.filter(o => !o.retained).length, newLoss = revised.filter(o => !o.retained).length
  const lossTest = interval(revised.map((o, i) => Number(!old[i].retained) - 10 * Number(!o.retained)))
  return { oldLoss, newLoss, factor: newLoss ? oldLoss / newLoss : null, lossTest, supported: lossTest.lower > 0 }
}
