import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../../src/types.ts'
import type { Belief, Brain, Intent, Point } from '../../../../src/small-match/model.ts'
import { makeBrain as native, playerMemory } from '../../../../src/small-match/player.ts'
import { distance } from '../../../small-match/evaluation/events.ts'
import { features } from '../../../small-match/release/policy.ts'
import { horizon } from '../../../small-match/release/trials.ts'
import { duration } from '../motion-window/observe.ts'

// A chase can be an approach to any kind of kick. Inspect the stock
// commitment after the decision rather than interpreting its reason.
const selections = new WeakMap<Intent, Intent>()
export function makeBrain(...args: Parameters<typeof native>): Brain {
  const create = native(...args)
  return () => {
    const memory = playerMemory(), decide = create(memory)
    return sight => {
      const intent = decide(sight)
      const kick = memory.commitment?.kick
      if (kick?.action === 'pass' && kick.aim === intent.aim)
        selections.set(intent, { ...intent, ...kick })
      return intent
    }
  }
}

export function selection(intent: Intent) {
  const chosen = selections.get(intent)
  if (intent.action === 'pass') assert(chosen && chosen.swing === intent.swing)
  return chosen
}

export function outlet(view: Belief, plan: Intent) {
  assert(view.ball && plan.aim)
  const [pressure] = features(view, plan).context
  return { metres: distance(view.ball, plan.aim), pressure }
}

type Approach = ReturnType<typeof outlet> & {
  player: string, tick: number, request: number | null, eligible: boolean
}

export function approaches() {
  const rows: Approach[] = []
  const current = new WeakMap<Point, Approach>()
  function see(view: Belief, plan: Intent, powered: boolean, eligible: boolean) {
    if (view.restart) return
    const { tick } = view
    assert(plan.aim && plan.action === 'pass')
    let row = current.get(plan.aim)
    if (!row) {
      if (tick > (duration - horizon) * TICK_HZ) return
      row = { player: view.self.id, tick, request: null, eligible: false, ...outlet(view, plan) }
      current.set(plan.aim, row)
      rows.push(row)
    }
    assert.equal(row.player, view.self.id)
    if (powered && row.request === null && tick <= row.tick + TICK_HZ) {
      row.request = tick
      row.eligible = eligible
    }
  }
  return { rows, see }
}
