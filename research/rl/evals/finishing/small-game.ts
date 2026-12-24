// Two checks on the scored 3v3 rows through the game's own 3v3 path (src/learned/small.ts, via the
// parity helper), which is what the Match Lab and the clip capture play. Research only.
// 1. Does the game reproduce the eval? For each opening, the hand-written game and the finisher
//    (finisher-unlimited preset) from each end must give the goal times small.ts recorded for
//    base:free and unlimited:free.
// 2. Clip moments: the finisher side's first shot comes within a second in both games, since the
//    games are identical until then. List the openings where the finisher scores from it and the
//    hand-written shot does not, and the ones where it is the other way round.
//   node --no-warnings research/rl/evals/finishing/small-game.ts --rows <a>,<b> --first 1130300000 --count 200
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import type { MatchEvent } from '../../../../src/small-match/model.ts'
import { gamePath } from '../parity/paths.ts'
import { readPreset } from '../parity/presets.ts'

const { values: v } = parseArgs({ options: { rows: { type: 'string' }, first: { type: 'string' }, count: { type: 'string', default: '100' } } })
const rows = new Map<string, { goals: number[], score: [number, number] }>()
for (const f of v.rows!.split(',')) for (const l of readFileSync(f, 'utf8').split('\n')) if (l) { const r = JSON.parse(l); rows.set(r.key, r) }
const finisher = readPreset('3v3', 'finisher-unlimited')!
const goalTimes = (e: MatchEvent[]) => e.filter(x => x.kind === 'goal').map(x => Math.round(x.time * 100) / 100)
const shots = (e: MatchEvent[], team: number) => e.filter(x => x.kind === 'strike' && x.action === 'shoot' && x.team === team)
// A shot scores if its team's goal follows within three seconds with no other strike by either team between.
const scores = (e: MatchEvent[], shot: MatchEvent) => {
  const after = e.filter(x => x.time > shot.time && x.time < shot.time + 3)
  const goal = after.find(x => x.kind === 'goal' && x.team === shot.team)
  return !!goal && !after.some(x => x.kind === 'strike' && x.time < goal.time)
}
let same = 0, checked = 0
const moments: unknown[] = []
for (let i = 0; i < Number(v.count); i++) {
  const seed = Number(v.first) + i
  const base = await gamePath('3v3', [undefined, undefined], seed, 60)
  const want = rows.get(`${seed}:base:free`)
  checked++
  if (want && JSON.stringify(goalTimes(base.events)) === JSON.stringify(want.goals.map(t => Math.round(t * 100) / 100))) same++
  for (const side of [0, 1] as const) {
    const teams: [typeof finisher | undefined, typeof finisher | undefined] = side ? [undefined, finisher] : [finisher, undefined]
    const played = await gamePath('3v3', teams, seed, 60)
    const row = rows.get(`${seed}:unlimited:free:${side}`)
    checked++
    if (row && JSON.stringify(goalTimes(played.events)) === JSON.stringify(row.goals.map(t => Math.round(t * 100) / 100))) same++
    const a = shots(played.events, side)[0], b = shots(base.events, side)[0]
    if (!a || !b || Math.abs(a.time - b.time) > 1) continue // the finisher acts during the approach, so its strike can come up to a second apart
    const [sa, sb] = [scores(played.events, a), scores(base.events, b)]
    if (sa !== sb) moments.push({ seed, side, time: [b.time, a.time], finisherScores: sa, handScores: sb, speed: [b.speed, a.speed],
      position: a.position, score: [base.final.score, played.final.score] })
  }
}
console.log(JSON.stringify({ check: '3v3 game path against the eval rows (goal times)', games: checked, identical: same }))
for (const m of moments) console.log(JSON.stringify(m))
