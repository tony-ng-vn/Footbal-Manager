import assert from 'node:assert/strict'
import type { Choose, Picked } from '../choice/rank.ts'

export type Bid = {
  kick: Picked['kick'], receiver: string | null, pressure: number, delay: number,
  benefit: number, cost: number, risk: number, utility: number,
}
type Input = Parameters<Choose>
export type Original = Pick<Bid, 'kick' | 'receiver' | 'benefit'>
export type Recorded = (view: Input[0], ball: Input[1], options: Input[2] & {
  measure(bid: Bid): void
}, runs: Input[3]) => Picked['kick']

// The archived chooser replaces the leader only for a strict improvement.
export function highest(list: Bid[]) {
  let best: Bid | undefined
  for (const bid of list) if (!best || bid.utility > best.utility) best = bid
  return best
}

export function measure(list: Bid[], selected: Picked['kick'], expected: Original[]) {
  assert.deepEqual(list.map(({ kick, receiver, benefit }) => ({ kick, receiver, benefit })), expected)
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

// The unmodified chooser already asks the squad to price every option.
// Keep the complete order, even for carries and shots that lose.
export function baseline(choose: Choose, menus: Original[][]): Choose {
  return (view, ball, options, runs) => {
    const menu: Original[] = []
    const winner = choose(view, ball, { ...options, value(b, kick, facts) {
      const benefit = options.value(b, kick, facts)
      menu.push({ kick, receiver: facts.receiver?.id ?? null, benefit })
      return benefit
    } }, runs)
    menus.push(structuredClone(menu))
    return winner
  }
}

export function record(choose: Recorded, tables: Bid[][], menus: Original[][]): Choose {
  return (view, ball, options, runs) => {
    const bids: Bid[] = []
    const winner = choose(view, ball, { ...options, measure: bid => bids.push(bid) }, runs)
    tables.push(measure(bids, winner, menus[tables.length]))
    return winner
  }
}
