import assert from 'node:assert/strict'
import { DT } from '../../../../src/physics/types.ts'
import type { Boot, Motor, Runner } from '../../../../src/small-match/model.ts'
import type { Legs } from '../../../../src/small-match/movement.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import type { Stroke } from './timing.ts'

export type Plant = { player: string, end: number }

// The contact solver spends a powered swing only once. The same set lives
// across motor calls, even if a whistle skips the substep inspection hook.
// Record the transition after resolution. Never write to the simulation.
export function meter() {
  let live: Set<number> | undefined
  let end = 0
  let pending: { prior: Set<number>, players: Runner[], boots: Boot[], inspected: boolean } | undefined
  const strokes: Stroke[] = []
  const plants: Plant[] = []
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
    plants: () => plants.splice(0),
    wrap(move: ReturnType<Motor>, legs?: Legs): ReturnType<Motor> {
      return (...args) => {
        finish()
        assert(live)
        const boots = move(...args)
        end++
        // The native counter already checks alignment and support.
        if (legs) for (const [i, intent] of args[1].entries()) {
          if (intent.action !== 'pass' || !intent.swing) continue
          const player = args[0][i].id
          const gait = legs.get(player)
          assert(gait)
          if (gait.preparationSteps === 1) plants.push({ player, end })
        }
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
