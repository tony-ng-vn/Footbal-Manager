import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import type { Belief, Intent } from '../../../../../src/small-match/model.ts'
import { makeBrain as native, playerMemory } from '../../../../../src/small-match/player.ts'
import { mix } from '../options/tracks.ts'

type Memory = ReturnType<typeof playerMemory>
type Kick = NonNullable<Memory['commitment']>['kick']
type Facts = { receiver?: Belief['others'][number], base: number, metres: number, seconds: number,
  arrival: { x: number, y: number } }
type Ranking = { value(view: Belief, kick: Kick, facts: Facts): number }
export type Choose = (view: Belief, ball: NonNullable<Belief['ball']>, options: Ranking,
  runs?: ReadonlyMap<string, number>) => Kick
export type Picked = { kick: Kick, options: Ranking, runs?: ReadonlyMap<string, number> }

export function picked(before: Kick | undefined, memory: Memory, options: Ranking, adapt = true): Picked | undefined {
  const kick = memory.commitment?.kick
  if (kick && kick !== before) return { kick: structuredClone(kick), options,
    runs: adapt ? new Map(memory.runs.continuation) : undefined }
}

// Only an archived observer imports this wrapper. The ordinary brain
// retains its own memory and receives exactly its original arguments.
const decisions = new WeakMap<Intent, Picked>()
export const selection = (intent: Intent) => decisions.get(intent)

export function makeBrain(...args: Parameters<typeof native>): ReturnType<typeof native> {
  const create = native(...args)
  const config = args[1]
  assert(config && 'value' in config && typeof config.value === 'function')
  assert('offside' in config && config.offside && 'timedRoutes' in config && config.timedRoutes)
  const options = { ...config } as Ranking
  return (memory = playerMemory()) => {
    const decide = create(memory)
    return sight => {
      const before = memory.commitment?.kick
      const intent = decide(sight)
      const entry = picked(before, memory, options, config.adapt)
      if (entry) decisions.set(intent, entry)
      return intent
    }
  }
}

function rank(choose: Choose, view: Belief, { options, runs }: Picked) {
  assert(view.ball && !view.restart)
  const recipients = new Map<Kick, string>()
  const kick = choose(view, view.ball, { ...options, value(b, option, facts) {
    if (facts.receiver) recipients.set(option, facts.receiver.id)
    return options.value(b, option, facts)
  } }, runs)
  const receiver = recipients.get(kick) ?? null
  assert((kick.action === 'pass') === (receiver !== null))
  const candidates = [...recipients.values()]
  assert.equal(new Set(candidates).size, candidates.length)
  return { kick, receiver, candidates }
}

function describe({ kick: { action, aim, swing }, receiver, candidates }: ReturnType<typeof rank>) {
  return { action, receiver, aim, swing, candidates }
}

export function chosen(choose: Choose, original: Picked, view: Belief) {
  const replay = rank(choose, view, original)
  assert.deepEqual(replay.kick, original.kick)
  return describe(replay)
}

export function compare(choose: Choose, original: Picked, parent: Belief, glance: Belief) {
  const before = chosen(choose, original, parent)
  if (parent.ball?.age !== 0 || glance.ball?.age !== 0) return { before, after: null }
  const changed = mix(parent, glance, 'defender')
  const after = describe(rank(choose, changed, original))
  const newAction = before.action !== after.action
  const newTarget = before.receiver !== after.receiver
  const newKick = newAction || before.swing !== after.swing || !isDeepStrictEqual(before.aim, after.aim)
  return { before, after, newAction, newTarget, newKick }
}
