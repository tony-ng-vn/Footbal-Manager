// Match moments for the clip list, from the scored 11v11 rows. The finishing change acts only while a
// candidate player is about to shoot, so a match with it and the same match without it are the same
// game up to the candidate team's first shot. That shot is "the same moment" in both. Research only.
//   node --no-warnings research/rl/evals/finishing/moments.ts --rows <a.jsonl>,<b.jsonl> --arm finisher
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import type { GameRow } from './matches.ts'

const { values: v } = parseArgs({ options: { rows: { type: 'string' }, arm: { type: 'string', default: 'finisher' } } })
const rows = new Map<string, GameRow>()
for (const file of v.rows!.split(',')) for (const line of readFileSync(file, 'utf8').split('\n')) if (line) { const r: GameRow = JSON.parse(line); rows.set(r.key, r) }
// A shot scores if the candidate team's next goal follows it within four seconds, with no shot between.
const scored = (g: GameRow, i: number) => {
  const s = g.shots[i], next = g.shots.slice(i + 1).find(x => x.team === s.team)
  return g.goals.some(o => o.team === s.team && o.time > s.time && o.time < s.time + 4 && (!next || o.time < next.time))
}
const out = []
for (const r of rows.values()) {
  if (r.arm !== v.arm) continue
  const base = rows.get(`${r.seed}:hand:${r.side}`)
  if (!base) continue
  const i = r.shots.findIndex(s => s.team === 0), j = base.shots.findIndex(s => s.team === 0)
  const paired = (r.candidate.goals - r.candidate.conceded) - (base.candidate.goals - base.candidate.conceded)
  const first = i >= 0 && j >= 0 && Math.abs(r.shots[i].time - base.shots[j].time) < .5
    ? { time: r.shots[i].time, armScores: scored(r, i), handScores: scored(base, j), armOnTarget: r.shots[i].onTarget, handOnTarget: base.shots[j].onTarget } : undefined
  out.push({ seed: r.seed, side: r.side, paired, goals: [base.candidate.goals, r.candidate.goals], shots: [base.candidate.shots, r.candidate.shots], first,
    armGoals: r.goals.filter(g => g.team === 0).map(g => g.time) })
}
out.sort((a, b) => b.paired - a.paired)
console.log(JSON.stringify(out.map(o => JSON.stringify(o)), null, 0).replace(/","/g, '\n').slice(2, -2).replace(/\\"/g, '"'))
