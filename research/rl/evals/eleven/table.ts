// Markdown tables from results.json and summary.json, for EVAL.md.
//   node --no-warnings research/rl/evals/eleven/table.ts [full|15m|skills|flags]
import { readFileSync } from 'node:fs'
const here = 'research/rl/evals/eleven'
const results = JSON.parse(readFileSync(`${here}/results.json`, 'utf8'))
const summary = JSON.parse(readFileSync(`${here}/summary.json`, 'utf8'))
const which = process.argv[2] ?? 'full'
const n = (x: number | null, d = 2) => x === null || x === undefined ? '' : (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d)
const v = (x: number | null, d = 2) => x === null || x === undefined ? '' : x.toFixed(d).replace('-', '−')
const ci = (c: number[], d = 2) => c ? `${n(c[0], d)} to ${n(c[1], d)}` : ''
const side = (r: any) => r.condition.includes('pooled') ? 'pooled' : r.condition.includes('policy on the possession side') ? 'possession' : 'pressing'
const digits: Record<string, number> = { aimError: 3, matesSeen: 2, regains5: 1, direct: 1, shots: 2, gd: 2 }

if (which === 'full' || which === '15m') {
  const rows = results.rows.filter((r: any) => r.condition.startsWith(which === 'full' ? 'full' : '15-minute'))
  console.log('| # | Side | n | Goal difference: hand-written → policy | Paired difference (95%) | Bootstrap | Gained / lost | Verdict | Own skill measure | Paired difference (95%) | Verdict |')
  console.log('| --- | --- | ---: | --- | --- | --- | --- | --- | --- | --- | --- |')
  for (const r of rows) {
    const s = r.ownSkill, d = digits[s?.measure] ?? 2
    console.log(`| ${r.policy} | ${side(r)} | ${r.n} | ${v(r.baseline)} → ${v(r.candidate)} | **${n(r.diff)}** (${ci(r.ci95)}) | ${ci(r.boot95)} | ${r.gained} / ${r.lost} | ${r.verdict} | ` +
      (s ? `${s.measure} ${v(s.baseline, d)} → ${v(s.candidate, d)} | **${n(s.diff, d)}** (${ci(s.ci95, d)}) | ${s.verdict} |` : ' | | |'))
  }
} else if (which === 'skills' || which === 'flags') {
  const names = which === 'skills'
    ? ['shots', 'onTarget', 'shotDistance', 'shotsAgainst', 'direct', 'completed', 'completedLength', 'turnovers', 'recoveries',
      'recoveryDistance', 'highRecoveries', 'regains5', 'territory', 'finalThird', 'possession', 'keeperSaves', 'aimError', 'matesSeen']
    : ['contactBursts', 'burstsPerPossessionMinute', 'repeatStrikes', 'concentrated', 'outside', 'coach']
  for (const [key, block] of Object.entries(summary) as [string, any][]) {
    if (!key.endsWith(':5400')) continue
    for (const s of ['possession', 'pressing']) {
      if (!block[s]) continue
      const m = block[s].measures
      console.log(`\n**${key.replace(':5400', '')}, ${s} side** (n = ${block[s].n})\n`)
      console.log('| Measure | Hand-written | Policy | Paired difference (95%) | Better / worse |')
      console.log('| --- | ---: | ---: | --- | --- |')
      for (const name of names) if (m[name]) {
        const d = name === 'aimError' ? 3 : 2
        console.log(`| ${name} | ${v(m[name].baseline, d)} | ${v(m[name].candidate, d)} | ${n(m[name].mean, d)} (${ci(m[name].ci95, d)}) | ${m[name].better} |`)
      }
      if (which === 'skills') {
        const t = block[s].totals
        console.log(`\nTotals: shots on target ${t.baseline.onTarget}/${t.baseline.shots} → ${t.candidate.onTarget}/${t.candidate.shots}; ` +
          `goals ${t.baseline.goals}–${t.baseline.conceded} → ${t.candidate.goals}–${t.candidate.conceded}; own shots saved ${t.baseline.saved} → ${t.candidate.saved}; ` +
          `median aim error ${t.baseline.medianAimError} → ${t.candidate.medianAimError} rad.`)
      }
    }
  }
}
