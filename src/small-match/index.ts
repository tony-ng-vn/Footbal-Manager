import { appendSample, simulate, stream } from './engine.ts'
import type { Belief, MatchFrame, MatchOptions, Replay } from './model.ts'
import type { Attention } from './perception/gaze.ts'
import { motor } from './movement.ts'
import { makeBrain } from './player.ts'
import { support } from './team.ts'

export { trackBall, type Attention } from './perception/gaze.ts'

type Options = { attention?: Attention }
function setup(seed: number, seconds: number, { attention }: Options, record?: (belief: Belief) => void): MatchOptions {
  // A policy can edit its input before the recorder sees it, or retain it for later.
  const look: Attention | undefined = attention && record
    ? (view, action) => attention(structuredClone(view), action)
    : attention
  const brain = makeBrain(support, { attention: look }, record)
  return { seed, seconds, brains: [brain, brain], motor }
}

export function play(seed: number, seconds = 60, options: Options = {}): Replay {
  return simulate(setup(seed, seconds, options))
}

type Watched<T> = Omit<Replay, 'frames'> & { frames: (MatchFrame & { beliefs: T[] })[] }

function* record<T>(seed: number, seconds: number, options: Options, capture: (belief: Belief) => T): Generator<void, Watched<T>> {
  const observations: T[][] = []
  const match = setup(seed, seconds, options, b => (observations[b.tick] ??= []).push(capture(b)))
  const replay: Replay = { seed, frames: [], events: [] }
  for (const sample of stream(match)) {
    appendSample(replay, sample)
    yield
  }
  return { ...replay, frames: replay.frames.map(f => ({ ...f, beliefs: observations[f.tick] })) }
}

export function finish<T>(steps: Generator<void, T>): T {
  let step = steps.next()
  while (!step.done) step = steps.next()
  return step.value
}

export function watch(seed: number, seconds = 60, options: Options = {}) {
  return finish(record(seed, seconds, options, b => b))
}

/** @internal Keep visible shirts in observation order. The rig also needs gaze and ball memory. */
export function watchForView(seed: number, seconds = 60, options: Options = {}) {
  return finish(recordView(seed, seconds, options))
}

export function recordView(seed: number, seconds = 60, options: Options = {}) {
  type Shirt = Readonly<Pick<Belief['others'][number], 'team' | 'number' | 'age'>>
  type Group = { shirts: readonly Shirt[], next: Map<string, Group> }
  // Share only immutable labels within this replay. Each observer keeps their own memory.
  const players = new Map<string, Readonly<{ id: string }>>()
  const empty: Group = { shirts: Object.freeze([]), next: new Map() }
  return record(seed, seconds, options, b => {
    const { id } = b.self
    let self = players.get(id)
    if (!self) {
      self = Object.freeze({ id })
      players.set(id, self)
    }
    // Each 3v3 ID identifies a team and shirt number. Extend a list only for a new sequence.
    let group = empty
    for (const p of b.others) {
      if (p.age) continue
      let next = group.next.get(p.id)
      if (!next) {
        const shirt = Object.freeze({ team: p.team, number: p.number, age: p.age })
        next = { shirts: Object.freeze([...group.shirts, shirt]), next: new Map() }
        group.next.set(p.id, next)
      }
      group = next
    }
    return {
      self, gaze: b.gaze, ball: b.ball, restart: b.restart,
      recovering: b.recovering, restrictedPlayer: b.restrictedPlayer, others: group.shirts,
    }
  })
}
