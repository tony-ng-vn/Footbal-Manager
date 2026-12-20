import type { Brain, Motor, Replay, Simulate, Support } from '../../../src/small-match/model.ts'
import { makeSupport, type SupportProfile } from '../../../src/small-match/team.ts'

type Finding = { code: string }
export type Lab = {
  simulate: Simulate
  motor: Motor
  makeBrain: (support: Support) => Brain
  audit: (replay: Replay) => {
    teams: { goals: number, passes: number, direct: number }[]
    errors: Finding[]
    warnings: Finding[]
  }
}

type Profiles = Record<string, SupportProfile>
type Panel = { seeds: readonly number[], candidates: Profiles, opponents: Profiles }

// Run one physical minute at a time. Only the final score contributes to
// goal difference. Passes and direct receptions use the shared replay audit.
export function compete({ simulate, motor, makeBrain, audit }: Lab, panel: Panel) {
  const { seeds, candidates, opponents } = panel
  if (!seeds.length || !seeds.every(Number.isSafeInteger) || new Set(seeds).size !== seeds.length) {
    throw new RangeError('Supply distinct integer seeds')
  }
  if (!Object.keys(candidates).length || !Object.keys(opponents).length) {
    throw new RangeError('Supply candidates and held-out opponents')
  }
  const profiles = [...Object.values(candidates), ...Object.values(opponents)]
  const keys = profiles.map(p => [p.range, p.depth].join('/'))
  if (new Set(keys).size !== keys.length) {
    throw new RangeError('Profiles must be distinct and opponents held out')
  }

  const results = []
  for (const [candidate, a] of Object.entries(candidates)) {
    for (const [opponent, b] of Object.entries(opponents)) {
      const games = []
      let difference = 0, passes = 0, direct = 0
      for (const seed of seeds) {
        for (const side of [0, 1] as const) {
          const home = makeBrain(makeSupport(side === 0 ? a : b))
          const away = makeBrain(makeSupport(side === 0 ? b : a))
          const replay = simulate({ seed, seconds: 60, brains: [home, away], motor })
          const { teams, errors, warnings } = audit(replay)
          const label = `${candidate} vs ${opponent}, seed ${seed}, side ${side}`
          if (errors.length) throw new Error(`${label} failed audit with ${errors.map(e => e.code).join(', ')}`)
          const score = replay.frames.at(-1)?.score
          if (replay.seed !== seed || !score || score[0] !== teams[0].goals || score[1] !== teams[1].goals) {
            throw new Error(`${label} has inconsistent seed or score`)
          }
          const scored = score[side], conceded = score[1 - side]
          difference += scored - conceded
          passes += teams[side].passes
          direct += teams[side].direct
          games.push({ seed, side, scored, conceded, warnings: warnings.map(w => w.code) })
        }
      }
      results.push({ candidate, opponent, difference, passes, direct, games })
    }
  }
  return results
}
