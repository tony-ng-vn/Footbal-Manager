import assert from 'node:assert/strict'
import { DT } from '../../../../src/physics/types.ts'
import type { Boot, Motor, Runner } from '../../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import type { Stroke } from './timing.ts'

// The contact solver spends a powered swing only once. The same set lives
// across motor calls, even if a whistle skips the substep inspection hook.
// Record the transition after resolution. Never write to the simulation.
export function meter() {
  let live: Set<number> | undefined
  let end = 0
  let pending: { prior: Set<number>, players: Runner[], boots: Boot[], inspected: boolean } | undefined
  const strokes: Stroke[] = []
  function finish() {
    if (!pending) return
    assert(live)
    for (const i of live) {
      if (pending.prior.has(i)) continue
      const { swing, plant } = pending.boots[i]
      assert(swing > 0 && plant !== 0)
      strokes.push({ player: pending.players[i].id, end, swing, plant, inspected: pending.inspected })
    }
    pending = undefined
  }
  return {
    before({ tick, spent }: { tick: number, spent: Set<number> }) {
      finish()
      assert.equal(end, Math.round(tick / (TICK_HZ * DT)))
      if (live) assert.equal(spent, live)
      live = spent
      return strokes.splice(0)
    },
    wrap(move: ReturnType<Motor>): ReturnType<Motor> {
      return (...args) => {
        finish()
        assert(live)
        const boots = move(...args)
        end++
        pending = { prior: new Set(live), players: args[0], boots, inspected: false }
        return boots
      }
    },
    inspect(step: number) {
      assert(pending && !pending.inspected)
      assert.equal(step, end)
      pending.inspected = true
    },
  }
}
