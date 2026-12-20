import { simulate } from './engine.ts'
import type { Belief, MatchFrame, Replay } from './model.ts'
import { motor } from './movement.ts'
import { makeBrain } from './player.ts'
import { support } from './team.ts'

function run(seed: number, seconds: number, observe?: (belief: Belief) => void) {
  const brain = makeBrain(support, { observe })
  return simulate({ seed, seconds, brains: [brain, brain], motor })
}

export function play(seed: number, seconds = 60): Replay {
  return run(seed, seconds)
}

type Watched = Omit<Replay, 'frames'> & { frames: (MatchFrame & { beliefs: Belief[] })[] }

// The inspector records copies after each decision. It cannot feed the
// observed world or the memories of other players back into a controller.
export function watch(seed: number, seconds = 60): Watched {
  const observations: Belief[][] = []
  const replay = run(seed, seconds, b => (observations[b.tick] ??= []).push(b))
  return { ...replay, frames: replay.frames.map(f => ({ ...f, beliefs: observations[f.tick] })) }
}
