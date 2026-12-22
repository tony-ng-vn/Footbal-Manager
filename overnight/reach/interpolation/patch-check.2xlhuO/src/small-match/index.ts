import { simulate } from './engine.ts'
import type { Belief, MatchFrame, Replay } from './model.ts'
import type { Attention } from './perception/gaze.ts'
import { motor } from './movement.ts'
import { makeBrain } from './player.ts'
import { support } from './team.ts'

export { trackBall, type Attention } from './perception/gaze.ts'

type Options = { attention?: Attention }
function run(seed: number, seconds: number, { attention }: Options, observe?: (belief: Belief) => void) {
  const brain = makeBrain(support, { attention, observe })
  return simulate({ seed, seconds, brains: [brain, brain], motor })
}

export function play(seed: number, seconds = 60, options: Options = {}): Replay {
  return run(seed, seconds, options)
}

type Watched = Omit<Replay, 'frames'> & { frames: (MatchFrame & { beliefs: Belief[] })[] }

// The inspector records copies after each decision. It cannot feed the
// observed world or the memories of other players back into a controller.
export function watch(seed: number, seconds = 60, options: Options = {}): Watched {
  const observations: Belief[][] = []
  const replay = run(seed, seconds, options, b => (observations[b.tick] ??= []).push(b))
  return { ...replay, frames: replay.frames.map(f => ({ ...f, beliefs: observations[f.tick] })) }
}
