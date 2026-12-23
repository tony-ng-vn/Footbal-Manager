// Learned teams in the 3v3 Match Lab. The same engine, sensor, motor and
// referee as `watch` in src/small-match/index.ts. Only the brains differ, built
// per player as research/rl/core/arena.ts builds them.
import { simulate } from '../small-match/engine.ts'
import { motor } from '../small-match/movement.ts'
import { makeBrain } from '../small-match/player.ts'
import { makeSupport } from '../small-match/team.ts'
import { trackBall } from '../small-match/perception/gaze.ts'
import { field, type Belief, type Brain, type MatchFrame, type Replay, type Team } from '../small-match/model.ts'
import type { BrainOptions } from '../eleven/decisions.ts'
import { finisherBrain, bodySense, type Params } from './finisher.ts'
import { compose } from './team.ts'
import { check, type Descriptor, type Teams } from './types.ts'

export type Watched = Omit<Replay, 'frames'> & { frames: (MatchFrame & { beliefs: Belief[] })[] }

function brain(team: Team, d: Descriptor | undefined, observe: ((b: Belief) => void) | undefined,
  body: ReturnType<typeof bodySense>): Brain {
  if (d) check(d, '3v3')
  return () => {
    const options: BrainOptions = {
      ...(d?.attention === 'trackBall' ? { attention: trackBall } : {}),
      ...(d?.peripheral === undefined ? {} : { peripheral: d.peripheral }),
      ...(observe ? { observe } : {}), ...d?.brain,
    }
    const base = { support: makeSupport(d?.profile), options }
    if (!d?.modules?.length) return makeBrain(base.support, base.options)()
    const sign = team === 0 ? 1 : -1
    const built = compose(d.modules, base, { env: '3v3', team, sign, pitch: field })
    const finisher = d.modules.find(m => m.use === 'finisher')
    if (!finisher) return makeBrain(built.support, built.options)()
    return finisherBrain(finisher.params as Params, built, { pitch: field, sign, body: body.boot })
  }
}

// One learned minute, in the shape the Match Lab timeline reads.
export function watchLearned(seed: number, seconds: number, teams: Teams): Watched {
  const observations: Belief[][] = []
  const observe = (b: Belief) => { (observations[b.tick] ??= []).push(b) }
  const body = bodySense()
  const branch = teams.some(d => d?.modules?.some(m => m.use === 'finisher')) ? body.branch : undefined
  const replay = simulate({ seed, seconds, motor,
    brains: [brain(0, teams[0], observe, body), brain(1, teams[1], observe, body)] }, branch)
  return { ...replay, frames: replay.frames.map(f => ({ ...f, beliefs: observations[f.tick] })) }
}
