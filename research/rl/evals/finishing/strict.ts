// 07's strict count three ways, on the scored familiar drill rows. Research only.
//   node --no-warnings research/rl/evals/finishing/strict.ts --rows <a.jsonl>,<b.jsonl> --out logs/strict.json
// - per arm: a chance with a contact burst scores nothing for the arm that had the burst (what 07's
//   lab.py and chances.ts `strictNoBurst` compute);
// - both arms: a chance with a burst in either arm scores nothing for both (what 07's report says);
// - burst-free only: chances where neither arm had a burst, the others dropped.
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { summarize, verdict } from '../../core/stats.ts'

type Row = { seed: number, arm: string, limit: boolean, direct: number, bursts: number }
const { values: v } = parseArgs({ options: { rows: { type: 'string' }, out: { type: 'string' } } })
const by = new Map<string, Row>()
for (const f of v.rows!.split(',')) for (const l of readFileSync(f, 'utf8').split('\n')) if (l) { const r: Row = JSON.parse(l); by.set(`${r.limit}:${r.seed}:${r.arm}`, r) }
const seeds = [...new Set([...by.values()].map(r => r.seed))].sort((a, b) => a - b)
const r2 = (x: number) => Math.round(x * 100) / 100
const pack = (d: number[]) => { const s = summarize(d.map(x => x * 100)); return { n: s.n, diff: r2(s.mean), ci95: s.ci95.map(r2), boot95: s.boot95.map(r2), verdict: verdict(s) } }
const out: Record<string, Record<string, unknown>> = {}
for (const limit of [false, true]) {
  const leg = limit ? 'legal leg' : 'no leg limit (the game)'
  out[leg] = {}
  for (const [a, b] of [['unlimited', 'hand'], ['legal', 'hand'], ['place', 'hand'], ['unlimited', 'legal'], ['place+unlimited', 'unlimited'], ['place+legal', 'legal']]) {
    const pairs = seeds.map(s => [by.get(`${limit}:${s}:${a}`)!, by.get(`${limit}:${s}:${b}`)!] as const)
    out[leg][`${a} - ${b}`] = {
      raw: pack(pairs.map(([x, y]) => x.direct - y.direct)),
      perArm: pack(pairs.map(([x, y]) => (x.bursts ? 0 : x.direct) - (y.bursts ? 0 : y.direct))),
      bothArms: pack(pairs.map(([x, y]) => x.bursts || y.bursts ? 0 : x.direct - y.direct)),
      burstFreeOnly: pack(pairs.filter(([x, y]) => !x.bursts && !y.bursts).map(([x, y]) => x.direct - y.direct)),
    }
  }
}
const text = JSON.stringify({ chances: seeds.length, seeds: [seeds[0], seeds.at(-1)], unit: 'direct goals per 100 chances, paired per chance', definitions: {
  perArm: 'a chance with a contact burst scores nothing for the arm that had it (07 lab.py, chances.ts strictNoBurst)',
  bothArms: 'a chance with a burst in either arm scores nothing for both (the wording of 07 REPORT and of this EVAL.md registration)',
  burstFreeOnly: 'only chances where neither arm had a burst' }, legs: out }, null, 1) + '\n'
if (v.out) writeFileSync(v.out, text)
console.log(text)
