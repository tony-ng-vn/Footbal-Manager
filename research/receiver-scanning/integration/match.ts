import type { watch } from '../../../src/small-match/index.ts'
import { simulate } from '../../../src/small-match/engine.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { makeBrain } from '../../../src/small-match/player.ts'
import { makeSupport, support } from '../../../src/small-match/team.ts'
import type { Belief, Brain, Team } from '../../../src/small-match/model.ts'
import { receiver, type Mode } from './attention.ts'

const deep = makeSupport({ range: 9, depth: .62 })

// A factory per side, a fresh learned history per individual. Only the
// evaluator can see the assignment. No seed or team profile enters gaze.
export function match(seed: number, side: Team, mode: Mode, unfamiliar = false,
    observe?: (view: Belief) => void) {
  const candidate: Brain = () => {
    const attention = mode === 'body' ? undefined : receiver(mode)
    return makeBrain(support, { attention, observe })()
  }
  const rival = makeBrain(unfamiliar ? deep : support, { observe })
  return simulate({ seed, motor, brains: side === 0 ? [candidate, rival] : [rival, candidate] })
}

// Match Lab's normal replay shape, including the copies made by each brain.
// Keep observer state outside the controllers, even when exporting a trace.
export function watchTeam(seed: number, side: Team, mode: Mode, unfamiliar = false): ReturnType<typeof watch> {
  const views: Belief[][] = []
  const game = match(seed, side, mode, unfamiliar, b => (views[b.tick] ??= []).push(b))
  return { ...game, frames: game.frames.map(f => ({ ...f, beliefs: views[f.tick] })) }
}
