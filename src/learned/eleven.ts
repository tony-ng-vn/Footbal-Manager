// Learned teams in the 11v11 match. Plan numbers change the fixture, which the
// page and the worker share. Brain options and modules become the match's
// optional per-team `tune`, built inside the worker from the same JSON.
import { intensity, possession } from '../eleven/coaching.ts'
import { regulation } from '../eleven/formation.ts'
import type { Fixture, Side } from '../eleven/match.ts'
import type { Tune } from '../eleven/decisions.ts'
import { compose } from './team.ts'
import { finisher, type Params } from './finisher.ts'
import { check, type Descriptor, type Teams } from './types.ts'

export type LearnedFixture = Fixture & { learned?: [Descriptor | null, Descriptor | null] }
const plans = { possession, intensity }

// A side keeps its name, players and abilities. A descriptor may start it
// from a reference plan and change the plan's five numbers.
function side(base: Side, d: Descriptor | undefined): Side {
  if (!d?.plan && !d?.planValues) return base
  const plan = structuredClone(d.plan ? plans[d.plan] : base.plan)
  const names = new Map(base.roster.map(p => [p.number, p.name]))
  for (const role of plan.roles) role.name = names.get(role.number) ?? role.name
  Object.assign(plan, d.planValues)
  return { ...base, plan }
}

// The fixture to play. Without a learned team it is the same object.
export function withLearned(fixture: Fixture, teams: Teams): LearnedFixture {
  if (!teams[0] && !teams[1]) return fixture
  for (const d of teams) if (d) check(d, '11v11')
  return { ...fixture, teams: [side(fixture.teams[0], teams[0]), side(fixture.teams[1], teams[1])],
    learned: [teams[0] ?? null, teams[1] ?? null] }
}

// The match options a learned fixture needs. Plain teams get no tune.
export function learnedOptions(learned: LearnedFixture['learned']): { tune?: [Tune | undefined, Tune | undefined] } {
  if (!learned) return {}
  const tune = learned.map((d, team): Tune | undefined => {
    if (!d || (!d.brain && !d.modules?.length)) return
    const { brain, modules = [] } = check(d, '11v11')
    const end = modules.find(m => m.use === 'finisher')
    return (support, options, { role, sign, plan, boot }) => {
      const built = compose(modules, { support, options: { ...options, ...brain } },
        { env: '11v11', team: team as 0 | 1, sign, pitch: regulation, role, plan })
      if (!end) return built
      // The finisher corrects the finished request. It reads the belief through `record`.
      const f = finisher(end.params as Params, { pitch: regulation, sign, body: boot })
      const before = built.options.record
      return { support: built.support, options: { ...built.options, record: (b, i) => { before?.(b, i); f.record(b) } }, wrap: f.wrap }
    }
  }) as [Tune | undefined, Tune | undefined]
  return tune[0] || tune[1] ? { tune } : {}
}
