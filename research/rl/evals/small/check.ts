// Identity check: the instrumented runner plays the same game as the shared
// core arena for every spec the core can play. Score, every metric and every
// flag must match. Development seeds 1,120,000,000 onward (evals-small block).
//   node research/rl/evals/small/check.ts [count]
import { play3 } from '../../core/arena.ts'
import { panel3 } from '../../core/plans.ts'
import { readSpec } from '../../core/spec.ts'
import { playGame } from './game.ts'
import { policies } from './policies.ts'

const count = Number(process.argv[2] ?? 3)
const specs = policies.filter(p => !p.spec.finisher).map(p => p.spec)
const opponents = [panel3.baseline, ...panel3.heldOut]
let games = 0, bad = 0
for (let i = 0; i < count; i++) {
  const seed = 1_120_000_000 + i
  for (const spec of specs) {
    const opponent = opponents[i % opponents.length]
    for (const [home, away] of [[spec, opponent], [opponent, spec]]) {
      const core = await play3(home, away, seed)
      const mine = await playGame({ home, away, seed, seconds: 60 })
      games++
      const diffs: string[] = []
      if (core.score.join() !== mine.score.join()) diffs.push(`score ${core.score} vs ${mine.score}`)
      for (const t of [0, 1] as const) {
        const m = core.metrics[t], f = core.flags[t], r = mine.teams[t]
        for (const k of ['goals', 'shots', 'passes', 'direct', 'completed', 'intercepted', 'turnovers', 'recoveries', 'strikes', 'carries'] as const)
          if (m[k] !== r[k]) diffs.push(`${t}.${k} ${m[k]} vs ${r[k]}`)
        if (Math.abs(m.possession - r.possession) > 1e-12) diffs.push(`${t}.possession`)
        if (f.contactBursts !== r.bursts || f.repeatStrikes !== r.repeats || (f.concentrated.length ? 1 : 0) !== r.concentrated)
          diffs.push(`${t}.flags`)
        if (r.burstTimes.length !== r.bursts || r.directTimes.length !== r.direct || r.goalTimes.length !== r.goals ||
          r.shotTimes.length !== r.shots || r.wonBackTimes.length !== r.wonBack5) diffs.push(`${t}.timelines`)
      }
      if (diffs.length) { bad++; console.log('MISMATCH', seed, home.label, away.label, diffs.join('; ')) }
    }
  }
}
console.log(JSON.stringify({ games, mismatches: bad }))
if (bad) process.exit(1)
void readSpec
