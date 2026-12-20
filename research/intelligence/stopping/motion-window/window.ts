// The score only gets an earlier point when this player saw the same rival
// at both lookback times and can see them again at the current decision.
import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../../src/types.ts'
import type { Belief, Intent, Point } from '../../../../src/small-match/model.ts'
import { features } from '../../../small-match/release/policy.ts'
import { start } from '../last-seen/sight.ts'
import { combined, earlier, recent, forecast } from './forecast.ts'

const long = TICK_HZ * earlier, short = TICK_HZ * recent
assert(Number.isInteger(long) && Number.isInteger(short) && short > 0)
type Positions = Map<string, Point>

export function pairedMotion() {
  let owner: string | undefined
  let last = -1
  const records = new Map<number, Positions>()
  return (view: Belief, requested: boolean) => {
    const { self, tick, others } = view
    owner ??= self.id
    assert.equal(self.id, owner, 'Different player in private history')
    if (view.restart || tick !== last + 1) records.clear()
    last = tick
    if (view.restart) return
    records.delete(tick - long - 1)
    const seen: Positions = new Map()
    for (const p of others) {
      if (p.team !== self.team && p.age === 0) seen.set(p.id, { x: p.x, y: p.y })
    }
    records.set(tick, seen)
    if (!requested) return

    const early = others.slice()
    const matched: number[] = []
    for (const [i, p] of others.entries()) {
      if (!seen.has(p.id)) continue
      const a = records.get(tick - long)?.get(p.id)
      const b = records.get(tick - short)?.get(p.id)
      if (!a || !b) continue
      // The last 50 ms must reproduce the player's existing sensor estimate.
      const motion = (from: Point, gap: number) => {
        const rate = 1 / (gap / TICK_HZ)
        return { vx: (p.x - from.x) * rate, vy: (p.y - from.y) * rate }
      }
      assert.deepEqual(motion(b, short), { vx: p.vx, vy: p.vy })
      early[i] = { ...p, ...motion(a, long) }
      matched.push(i)
    }
    return { early, matched }
  }
}

export function history() {
  const watch = pairedMotion()
  return (view: Belief, plan?: Intent) => {
    const readings = watch(view, !!plan)
    if (!plan || !readings) return
    const { early, matched } = readings
    const { others } = view
    const still = others.slice(), both = others.slice()
    for (const i of matched) {
      const p = others[i]
      both[i] = { ...p, ...combined(p, early[i]) }
      still[i] = { ...p, vx: 0, vy: 0 }
    }
    const paired = matched.length
    const late = features(view, plan)
    const score = (tracks: Belief['others']) => {
      const input = features({ ...view, others: tracks }, plan)
      assert.deepEqual(input.body, late.body)
      // Only projected opponent clearance and its change can differ.
      input.context.forEach((v, i) => {
        if (!paired || i < 5 || i > 10) assert.equal(v, late.context[i])
      })
      return input
    }
    const lane = paired ? forecast(view.ball!, plan.aim!, matched.map(i => others[i]), matched.map(i => early[i])) : null
    return { paired, early: score(early), late, still: score(still), both: score(both), lane }
  }
}

export function choices({ early, late, still, paired, both }: NonNullable<ReturnType<ReturnType<typeof history>>>) {
  const differs = (input: typeof late) => input.context.some((v, i) => v !== late.context[i])
  return { paired, changed: differs(early), stopped: differs(still), added: differs(both),
    early: start(early), late: start(late), still: start(still), combined: start(both) }
}
