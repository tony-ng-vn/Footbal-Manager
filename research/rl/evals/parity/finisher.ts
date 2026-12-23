// The research path for the finisher preset. The finisher is not a TeamSpec
// module: in research it wraps a whole brain (07's forward.ts `learned`), and
// its stride input comes from a measuring motor (07's drill.ts `legs`). This
// plays the same research code in a full match:
// - 3v3 as 07's transfer.ts plays it, with `legs(false)`, the game's own leg;
// - 11v11 through the match's `tune` and `wrap` hook, the stride from `boot`.
// Other modules in the same preset are not supported here.
import { reference } from '../../../../src/eleven/match.ts'
import { match } from '../../../../src/eleven/match.ts'
import { regulation } from '../../../../src/eleven/formation.ts'
import type { Tune } from '../../../../src/eleven/decisions.ts'
import { simulate } from '../../../../src/small-match/engine.ts'
import { field, type Belief, type Brain, type MatchEvent, type MatchFrame } from '../../../../src/small-match/model.ts'
import { makeBrain } from '../../../../src/small-match/player.ts'
import { support } from '../../../../src/small-match/team.ts'
import type { Descriptor, Format, Teams } from '../../../../src/learned/types.ts'
import { legs, type Swing } from '../../experiments/07-finishing-vs-keeper/drill.ts'
import { learned, type Policy } from '../../experiments/07-finishing-vs-keeper/forward.ts'
import { withLearned } from '../../../../src/learned/eleven.ts'
import type { Outcome } from './paths.ts'

const policyOf = (d: Descriptor | undefined): Policy | undefined => {
  if (!d) return
  if (d.modules?.length !== 1 || d.modules[0].use !== 'finisher' || d.brain || d.plan || d.planValues)
    throw new Error(d.name + ': the research finisher path plays a finisher alone')
  return { net: (d.modules[0].params as { net: Policy['net'] }).net }
}
// 07's transfer rule, and never a keeper: a keeper's plan never aims at the far goal line in these checks anyway.
const active = (sign: number, length: number) => (belief: Belief, base: { aim?: { x: number } }) =>
  !belief.self.keeper && base.aim?.x === sign * length / 2 && !belief.restart && !!belief.ball

export async function finisherPath(format: Format, teams: Teams, seed: number, seconds: number): Promise<Outcome> {
  const policies = teams.map(policyOf)
  if (format === '3v3') {
    const own = new Map<string, Swing>(), log: Swing[][] = []
    const brain = (team: 0 | 1): Brain => () => {
      const policy = policies[team]
      if (!policy) return makeBrain(support)()
      const sign = team === 0 ? 1 : -1
      return learned(see => makeBrain(support, { record: belief => see(belief) })(), {
        policy, pitch: field, sign, stride: id => own.get(id)?.phase, active: active(sign, field.length),
      })
    }
    const replay = simulate({ seed, seconds, brains: [brain(0), brain(1)], motor: legs(false, log, own) })
    return { events: replay.events, final: replay.frames.at(-1)! }
  }
  const fixture = withLearned({ ...reference(seed), halfSeconds: seconds / 2 }, [undefined, undefined])
  const tune = policies.map((policy): Tune | undefined => policy && ((s, options, { sign, boot }) => {
    let see: (belief: Belief) => void = () => {}
    const before = options.record
    return { support: s, options: { ...options, record: (b, i) => { before?.(b, i); see(b) } },
      wrap: decide => learned(capture => { see = capture; return decide }, {
        policy, pitch: regulation, sign, stride: () => boot()?.phase, active: active(sign, regulation.length) }) }
  })) as [Tune | undefined, Tune | undefined]
  const events: MatchEvent[] = []
  let final: MatchFrame | undefined
  for (const s of match(fixture, { tune })) { events.push(...s.events); final = s.frame }
  return { events, final: final! }
}
