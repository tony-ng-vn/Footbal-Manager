// Compare the reproduction checks with each experiment's committed numbers.
// Writes research/rl/evals/eleven/checks.json. From the repository root:
//   node --no-warnings research/rl/evals/eleven/checks.ts
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
const out = 'artifacts/rl-evals/evals-eleven/check', X = 'research/rl/experiments'
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'))
const report: any[] = []
// Panel totals: every counted measure must match exactly.
function panels(id: string, mine: string, theirs: string, panel: number, theirPanel = panel) {
  if (!existsSync(mine)) return report.push({ check: id, status: 'not run' })
  const a = read(mine).panels[panel], b = read(theirs).panels[theirPanel]
  const diffs: string[] = []
  for (const arm of ['candidate', 'baseline'] as const) for (const [k, v] of Object.entries(b[arm]))
    if (Math.abs((a[arm][k] as number) - (v as number)) > 1e-9) diffs.push(`${arm}.${k}: ${a[arm][k]} vs ${v}`)
  for (const arm of ['candidate', 'baseline'] as const) for (const [k, v] of Object.entries(b.flags[arm]))
    if (JSON.stringify(a.flags[arm][k]) !== JSON.stringify(v)) diffs.push(`flags.${arm}.${k}: ${a.flags[arm][k]} vs ${v}`)
  report.push({ check: id, source: theirs, games: a.games, opponent: a.opponent, reproduces: diffs.length === 0, diffs,
    candidate: { gd: a.candidate.gd, shots: a.candidate.shots, direct: a.candidate.direct }, baseline: { gd: a.baseline.gd, shots: a.baseline.shots, direct: a.baseline.direct } })
}
// 01: game by game, the possession side at home.
const dir = `${out}/check01`
if (existsSync(dir)) {
  const rows = readdirSync(dir).flatMap(f => readFileSync(`${dir}/${f}`, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)))
  const games = read(`${X}/01-coach-plan-es/results/transfer.json`).games.filter((g: any) => g.home)
  const compared = games.map((g: any) => {
    const r = rows.find(r => r.seed === g.seed && r.condition === 'check01-' + g.arm)
    if (!r) return { seed: g.seed, arm: g.arm, status: 'not run' }
    const mine = { score: r.score, shots: [r.metrics[0].shots, r.metrics[1].shots], possession: +r.metrics[0].possession.toFixed(3),
      territory: +r.metrics[0].territory.toFixed(3), coach: r.coach[0] }
    const same = JSON.stringify(mine.score) === JSON.stringify(g.score) && JSON.stringify(mine.shots) === JSON.stringify(g.shots) &&
      Math.abs(mine.possession - g.possession) < 6e-4 && Math.abs(mine.territory - g.territory) < 6e-4 && mine.coach === g.coach
    return { seed: g.seed, arm: g.arm, reproduces: same, committed: g, rerun: mine }
  })
  report.push({ check: '01 full-match transfer games, possession side at home', source: `${X}/01-coach-plan-es/results/transfer.json`,
    reproduces: compared.every((c: any) => c.reproduces), games: compared })
}
panels('06 11v11 final against the low block', `${out}/check06.json`, `${X}/06-learned-gaze/results/final-11v11-learned.json`, 0)
panels('10 final, intensity panel', `${out}/check10.json`, `${X}/10-scan-rule/results/final-around.json`, 0)
panels('09 paired 11v11 final', `${out}/check09.json`, `${X}/09-shot-placement/logs/paired-11v11-final.json`, 0)
writeFileSync('research/rl/evals/eleven/checks.json', JSON.stringify({ label: 'reproduction checks, not eval results', checks: report }, null, 1) + '\n')
for (const r of report) console.log(r.check, r.reproduces ?? r.status, (r.diffs ?? []).slice(0, 4).join('; '))
