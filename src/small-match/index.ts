import { simulate } from './engine.ts'
import type { Belief, MatchFrame, Replay } from './model.ts'
import type { Attention } from './perception/gaze.ts'
import { motor } from './movement.ts'
import { makeBrain } from './player.ts'
import { support } from './team.ts'

export { trackBall, type Attention } from './perception/gaze.ts'

type Options = { attention?: Attention }
function run(seed: number, seconds: number, { attention }: Options, record?: (belief: Belief) => void) {
  // The sensor builds a fresh belief per decision. An external policy can
  // retain it, so use the copying observer whenever one is supplied.
  const brain = makeBrain(support, attention ? { attention, observe: record } : { record })
  return simulate({ seed, seconds, brains: [brain, brain], motor })
}

export function play(seed: number, seconds = 60, options: Options = {}): Replay {
  return run(seed, seconds, options)
}

type Watched = Omit<Replay, 'frames'> & { frames: (MatchFrame & { beliefs: Belief[] })[] }

export function watch(seed: number, seconds = 60, options: Options = {}): Watched {
  const observations: Belief[][] = []
  const replay = run(seed, seconds, options, b => (observations[b.tick] ??= []).push(b))
  return { ...replay, frames: replay.frames.map(f => ({ ...f, beliefs: observations[f.tick] })) }
}
