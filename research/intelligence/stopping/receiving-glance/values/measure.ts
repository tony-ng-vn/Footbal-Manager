import assert from 'node:assert/strict'
import type { Choose, Picked } from '../choice/rank.ts'

export type Bid = {
  kick: Picked['kick'], receiver: string | null, pressure: number, delay: number,
  benefit: number, cost: number, risk: number, utility: number,
}
type Input = Parameters<Choose>
export type Recorded = (view: Input[0], ball: Input[1], options: Input[2] & {
  measure(bid: Bid): void
}, runs: Input[3]) => Picked['kick']

// The archived chooser replaces the leader only for a strict improvement.
export function highest(list: Bid[]) {
  let best: Bid | undefined
  for (const bid of list) if (!best || bid.utility > best.utility) best = bid
  return best
}

export function measure(list: Bid[], selected: Picked['kick']) {
  for (const { kick, receiver, delay, benefit, cost, risk, pressure, utility } of list) {
    assert([delay, benefit, cost, risk, pressure, utility].every(Number.isFinite))
    assert.equal(kick.action === 'pass', receiver !== null)
    assert.equal(cost, 2 * delay)
    assert.equal(utility, benefit - cost - 5 * risk)
  }
  // Check object identity before copying. Duplicate kicks can tie exactly.
  assert.equal(highest(list)?.kick, selected)
  return structuredClone(list)
}

export function record(choose: Recorded, tables: Bid[][]): Choose {
  return (view, ball, options, runs) => {
    const bids: Bid[] = []
    const winner = choose(view, ball, { ...options, measure: bid => bids.push(bid) }, runs)
    tables.push(measure(bids, winner))
    return winner
  }
}
