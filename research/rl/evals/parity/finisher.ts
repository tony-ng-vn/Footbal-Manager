// The research path for any preset with a finisher. The finisher is not a
// TeamSpec module: in research it wraps a whole brain (07's forward.ts
// `learned`), and its stride input comes from a measuring motor (07's
// drill.ts `legs`). This plays the same research code in a full match:
// - 3v3 as 07's transfer.ts plays it, with `legs(false)`, the game's own leg;
// - 11v11 through the match's `tune` and `wrap` hook, the stride from `boot`.
// The rest of the preset (plan, brain options, other modules) is the preset's
// research TeamSpec, built by research's own `build`, as the arena builds it.
import { match } from '../../../../src/eleven/match.ts'
import { regulation } from '../../../../src/eleven/formation.ts'
import type { Tune } from '../../../../src/eleven/decisions.ts'
import { simulate } from '../../../../src/small-match/engine.ts'
import { field, type Belief, type Brain, type MatchEvent, type MatchFrame } from '../../../../src/small-match/model.ts'
import { makeBrain } from '../../../../src/small-match/player.ts'
import { makeSupport } from '../../../../src/small-match/team.ts'
import { trackBall } from '../../../../src/small-match/perception/gaze.ts'
import type { BrainOptions } from '../../../../src/eleven/decisions.ts'
import type { Descriptor, Format, Teams } from '../../../../src/learned/types.ts'
import { fixture } from '../../core/arena.ts'
import { makeRng } from '../../core/rng.ts'
import { build, load, type Loaded, type TeamSpec } from '../../core/spec.ts'
import { legs, type Swing } from '../../experiments/07-finishing-vs-keeper/drill.ts'
import { learned, type Policy } from '../../experiments/07-finishing-vs-keeper/forward.ts'
import type { Outcome } from './paths.ts'
import { toSpec } from './presets.ts'

// The finisher's weights, and the preset without it.
function split(d: Descriptor | undefined): { policy?: Policy, rest?: Descriptor } {
  const end = d?.modules?.find(m => m.use === 'finisher')
  if (!d || !end) return { rest: d }
  return { policy: { net: (end.params as { net: Policy['net'] }).net }, rest: { ...d, modules: d.modules!.filter(m => m !== end) } }
}
// The arena's reading of `brain` and the older top-level `lookAround`.
const brainOf = (spec: TeamSpec): BrainOptions | undefined => {
  const options = { ...(spec.lookAround === undefined ? {} : { lookAround: spec.lookAround }), ...spec.brain }
  return Object.keys(options).length ? options : undefined
}
// 07's transfer rule, and never a keeper.
const active = (sign: number, length: number) => (belief: Belief, base: { aim?: { x: number } }) =>
  !belief.self.keeper && base.aim?.x === sign * length / 2 && !belief.restart && !!belief.ball
const chain = (options: BrainOptions, see: (belief: Belief) => void): BrainOptions => {
  const before = options.record
  return { ...options, record: (b, i) => { before?.(b, i); see(b) } }
}

export async function finisherPath(format: Format, teams: Teams, seed: number, seconds: number): Promise<Outcome> {
  const parts = teams.map(split)
  const specs = parts.map((p, side) => toSpec(format, p.rest, side as 0 | 1))
  const loaded: Loaded[] = [await load(specs[0]), await load(specs[1])]
  if (format === '3v3') {
    const own = new Map<string, Swing>(), log: Swing[][] = []
    const brain = (team: 0 | 1): Brain => {
      const { spec } = loaded[team], policy = parts[team].policy, sign = team === 0 ? 1 : -1
      let index = 0
      return () => {
        const base = { support: makeSupport(spec.profile), options: {
          ...(spec.attention === 'trackBall' ? { attention: trackBall } : {}),
          ...(spec.peripheral === undefined ? {} : { peripheral: spec.peripheral }), ...brainOf(spec) } as BrainOptions }
        const built = build(loaded[team], base, { env: '3v3', team, sign, pitch: field, explore: false, touchline: () => undefined },
          makeRng(0, seed, team, index++))
        if (!policy) return makeBrain(built.support, built.options)()
        return learned(see => makeBrain(built.support, chain(built.options, see))(), {
          policy, pitch: field, sign, stride: id => own.get(id)?.phase, active: active(sign, field.length),
        })
      }
    }
    const replay = simulate({ seed, seconds, brains: [brain(0), brain(1)], motor: legs(false, log, own) })
    return { events: replay.events, final: replay.frames.at(-1)! }
  }
  const game = fixture(specs[0], specs[1], seed, seconds / 2)
  const tune = ([0, 1] as const).map((team): Tune | undefined => {
    const brain = brainOf(loaded[team].spec), policy = parts[team].policy
    if (!loaded[team].factories.length && !brain && !policy) return
    return (s, options, { role, sign, plan, boot }) => {
      const built = build(loaded[team], { support: s, options: { ...options, ...brain } },
        { env: '11v11', team, sign, pitch: regulation, explore: false, role, plan }, makeRng(0, seed, team, role.number, sign))
      if (!policy) return built
      let see: (belief: Belief) => void = () => {}
      return { support: built.support, options: chain(built.options, b => see(b)),
        wrap: decide => learned(capture => { see = capture; return decide }, {
          policy, pitch: regulation, sign, stride: () => boot()?.phase, active: active(sign, regulation.length) }) }
    }
  }) as [Tune | undefined, Tune | undefined]
  const events: MatchEvent[] = []
  let final: MatchFrame | undefined
  for (const s of match(game, { tune: tune[0] || tune[1] ? tune : undefined })) { events.push(...s.events); final = s.frame }
  return { events, final: final! }
}
