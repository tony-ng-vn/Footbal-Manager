// Test the same frozen finisher against unseen off-ball cover. Both side
// assignments share an opening seed. No player sees the opponent's profile.
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { defaultProfile } from '../../../src/small-match/team.ts'
import { audit } from '../../small-match/evaluation/audit.ts'
import { game, type Profiles } from '../../small-match/release/trials.ts'
import { paired } from './approach.ts'
import { loadActor } from './individual.ts'
import { finishAt } from './policy.ts'
import { moments, replayShot, type Moment, type Policy } from './transfer.ts'

const revision = '34af4b4ad734cc0ef77ebcffe07941bd62c8b60f'
const file = fileURLToPath(new URL('open-play.json', import.meta.url))
function frozen(group: 'match' | 'drill'): Policy {
  const { actor, seed, selected } = loadActor(file, group)
  if (seed !== 425 || selected !== 96) throw Error('Expected the archived selection winners')
  return (view, aim) => finishAt(view, actor, aim)
}
const player = frozen('match'), control = frozen('drill')

function compare(seed: number, shot: Moment) {
  const { point, first, game: ordinary } = shot
  const match = replayShot(shot, player)
  const drill = replayShot(shot, control)
  return { seed, team: first.self.team, tick: point.tick, ordinary, match, drill }
}
type Row = ReturnType<typeof compare>

function screen(start: number, games: number, depth: number) {
  const rows: Row[] = []
  const errors: unknown[] = [], warnings: Record<string, number> = {}
  const rival = { ...defaultProfile, depth }
  for (let seed = start; seed < start + games; seed++) {
    for (const team of [0, 1] as const) {
      const profiles: Profiles = team ? [rival, defaultProfile] : [defaultProfile, rival]
      const original = game(seed, () => 'go', 60, undefined, profiles)
      const result = audit(original)
      if (result.errors.length) errors.push({ seed, team, errors: result.errors, bounds: result.bounds })
      for (const w of result.warnings) warnings[w.code] = (warnings[w.code] ?? 0) + 1
      const shots = moments(seed, false, { original, profiles }).filter(s => s.first.self.team === team)
      for (const [i, shot] of shots.entries()) {
        const saved = seed === start && !i ? structuredClone(shot) : undefined
        const row = compare(seed, shot)
        if (saved && (!isDeepStrictEqual(saved, shot) || !isDeepStrictEqual(row, compare(seed, saved))))
          throw Error('Repeated branches changed the checkpoint or result')
        rows.push(row)
      }
    }
  }
  function counts(set: Row[]) {
    const tally = (key: 'match' | 'drill' | 'ordinary') => ({
      first: set.filter(r => r[key].first).length, strike: set.filter(r => r[key].strike).length,
      direct: set.filter(r => r[key].direct).length,
    })
    return { n: set.length, ordinary: tally('ordinary'), drill: tally('drill'), match: tally('match') }
  }
  function contrast(other: 'ordinary' | 'drill') {
    return paired(rows, start, games, r => Number(r.match.direct) - Number(r[other].direct))
  }
  const ordinary = contrast('ordinary'), drill = contrast('drill')
  return { depth, all: counts(rows), sides: [0, 1].map(t => counts(rows.filter(r => r.team === t))),
    ordinary, drill, warnings, errors,
    passes: !errors.length && ordinary.intervalPP[0] > 0 && drill.intervalPP[0] > 0 }
}

function panel(first: number, games: number) {
  // Use the two published defensive depths from stopping/last-seen/pairs.ts.
  const higher = screen(first, games, .25), deeper = screen(first, games, .60)
  if (higher.errors.length || deeper.errors.length) process.exitCode = 1
  console.log(JSON.stringify({ revision, first, games, higher, deeper }))
  return higher.passes && deeper.passes
}

if (import.meta.main) {
  if (process.env.FINISHING_REV !== revision) throw Error('Pin the profile-aware build in screens.md')
  const mode = process.argv[2] ?? 'development'
  if (mode === 'development') panel(1450, 2)
  else if (mode === 'validation' || mode === 'confirm') {
    if (panel(6046000, 32) && mode === 'confirm') panel(6046100, 64)
  } else throw Error('Expected development, validation or confirm')
}
