import { simulate } from './engine.ts'
import type { Belief, MatchFrame, Replay } from './model.ts'
import type { Attention } from './perception/gaze.ts'
import { motor } from './movement.ts'
import { makeBrain } from './player.ts'
import { support } from './team.ts'

export { trackBall, type Attention } from './perception/gaze.ts'

type Options = { attention?: Attention }
function run(seed: number, seconds: number, { attention }: Options, record?: (belief: Belief) => void) {
  // A policy can edit its input before the recorder sees it, or retain it for later.
  const look: Attention | undefined = attention && record
    ? (view, action) => attention(structuredClone(view), action)
    : attention
  const brain = makeBrain(support, { attention: look, record })
  return simulate({ seed, seconds, brains: [brain, brain], motor })
}

export function play(seed: number, seconds = 60, options: Options = {}): Replay {
  return run(seed, seconds, options)
}

type Watched<T> = Omit<Replay, 'frames'> & { frames: (MatchFrame & { beliefs: T[] })[] }

function record<T>(seed: number, seconds: number, options: Options, capture: (belief: Belief) => T): Watched<T> {
  const observations: T[][] = []
  const replay = run(seed, seconds, options, b => (observations[b.tick] ??= []).push(capture(b)))
  return { ...replay, frames: replay.frames.map(f => ({ ...f, beliefs: observations[f.tick] })) }
}

export function watch(seed: number, seconds = 60, options: Options = {}) {
  return record(seed, seconds, options, b => b)
}

/** @internal Keep visible shirts in observation order. The rig also needs gaze and ball memory. */
export function watchForView(seed: number, seconds = 60, options: Options = {}) {
  type Shirt = Readonly<Pick<Belief['others'][number], 'team' | 'number' | 'age'>>
  // Share only immutable labels within this replay. Each observer keeps their own memory.
  const players = new Map<string, Readonly<{ id: string }>>()
  const groups = new Map<string, readonly Shirt[]>()
  return record(seed, seconds, options, b => {
    const { id } = b.self
    let self = players.get(id)
    if (!self) {
      self = Object.freeze({ id })
      players.set(id, self)
    }
    const visible = b.others.filter(p => !p.age)
    const key = visible.map(p => p.team + ':' + p.number).join(',')
    let others = groups.get(key)
    if (!others) {
      others = Object.freeze(visible.map(({ team, number, age }) => Object.freeze({ team, number, age })))
      groups.set(key, others)
    }
    return {
      self, gaze: b.gaze, ball: b.ball, restart: b.restart,
      recovering: b.recovering, restrictedPlayer: b.restrictedPlayer, others,
    }
  })
}
