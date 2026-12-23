// Re-score the final drill panels of 07 and 09 at this checkout and compare them with their logs,
// then recompute 07's strict count both ways: per arm, as lab.py computes it, and with a chance
// voided for both arms when either arm's episode of it has a contact burst, as its REPORT words it.
// Research only. One process, a few minutes:
//   node --no-warnings research/rl/evals/audit/drills.ts --out research/rl/evals/audit/drills.json
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { episode, type Arm } from '../../experiments/07-finishing-vs-keeper/drill.ts'
import { summarize, verdict } from '../../core/stats.ts'

const { values: v } = parseArgs({ options: { out: { type: 'string' }, count: { type: 'string', default: '4000' } } })
const root = new URL('../../experiments/', import.meta.url)
const json = (path: string) => JSON.parse(readFileSync(new URL(path, root), 'utf8'))
const net = (path: string): Arm => ({ kind: 'learned', policy: { net: json(path).net } })
const count = Number(v.count)
const round = (x: number) => +x.toFixed(5)
type Row = { seed: number, direct: number, bursts: number, seconds: number }

function run(seeds: number[], arm: Arm, limit: boolean, condition: string, brain?: { placeContact: boolean }): Row[] {
  return seeds.map(seed => {
    const r = episode(seed, arm, { limit, condition, ...(brain ? { brain } : {}) } as Parameters<typeof episode>[2])
    return { seed, direct: r.direct, bursts: r.bursts, seconds: r.seconds }
  })
}
const stat = (diffs: number[]) => {
  const s = summarize(diffs)
  return { n: s.n, delta: round(s.mean), ci95: s.ci95.map(round), boot95: s.boot95.map(round), gained: s.gained, lost: s.lost, verdict: verdict(s) }
}
const total = (rows: Row[]) => rows.reduce((n, r) => n + r.direct, 0)
const firsts = (a: Row[], b: Row[], better: boolean) =>
  a.flatMap((x, i) => (better ? x.direct > b[i].direct : x.direct < b[i].direct) ? [[(better ? x : b[i]).seed, round((better ? x : b[i]).seconds)]] : []).slice(0, 8)
    .map(([s, t]) => [s, +t.toFixed(2)])
// The two strict counts for one pair. Per arm: an arm's own chance with a burst scores nothing.
// Both arms: a chance with a burst in either arm's episode is no goal for either.
const perArm = (a: Row[], b: Row[]) => a.map((x, i) => (x.bursts ? 0 : x.direct) - (b[i].bursts ? 0 : b[i].direct))
const bothArms = (a: Row[], b: Row[]) => a.map((x, i) => x.bursts || b[i].bursts ? 0 : x.direct - b[i].direct)

const out: Record<string, unknown> = { count }
const started = process.cpuUsage()
let chances = 0

// 07: the familiar final panel, limit on, seeds 770,000,000 + i.
{
  const log = json('07-finishing-vs-keeper/logs/final-familiar.json').panels.familiar
  const seeds = Array.from({ length: count }, (_, i) => 770_000_000 + i)
  const arms: Record<string, [Arm, boolean]> = {
    ordinary: [{ kind: 'ordinary' }, true], legal: [net('07-finishing-vs-keeper/weights/final-legal.json'), true],
    'unlimited-on-legal-leg': [net('07-finishing-vs-keeper/weights/final-unlimited.json'), true],
  }
  const rows = Object.fromEntries(Object.entries(arms).map(([name, [arm, limit]]) => [name, run(seeds, arm, limit, 'familiar')]))
  chances += 3 * count
  const pairs: [string, string][] = [['legal', 'ordinary'], ['legal', 'unlimited-on-legal-leg']]
  out['07 familiar'] = {
    totals: Object.fromEntries(Object.entries(rows).map(([name, r]) => [name, { direct: total(r), logged: log.arms[name].directGoals }])),
    pairs: Object.fromEntries(pairs.map(([a, b]) => {
      const logged = log.paired[`${a} minus ${b}`]
      return [`${a} minus ${b}`, {
        direct: stat(rows[a].map((x, i) => x.direct - rows[b][i].direct)), loggedDirect: logged.direct.delta,
        gainedSeeds: JSON.stringify(firsts(rows[a], rows[b], true)) === JSON.stringify(logged.gainedSeeds),
        lostSeeds: JSON.stringify(firsts(rows[a], rows[b], false)) === JSON.stringify(logged.lostSeeds),
        strictPerArm: stat(perArm(rows[a], rows[b])), loggedStrict: logged.directWithoutBursts.delta,
        strictBothArms: stat(bothArms(rows[a], rows[b])),
        oneArmBurstOnAGoal: rows[a].filter((x, i) => !x.bursts !== !rows[b][i].bursts && (x.direct || rows[b][i].direct)).length,
      }]
    })),
  }
  console.error(JSON.stringify(out['07 familiar']))
}

// 07: pooled over the three held-out conditions, legal minus ordinary. Conditions sharing a seed are averaged first.
{
  const log = json('07-finishing-vs-keeper/logs/final-heldout.json').pooledHeldOut
  const seeds = Array.from({ length: count }, (_, i) => 770_000_000 + i)
  const held = ['keeper-on-line', 'keeper-far-out', 'defender-close']
  const legal = net('07-finishing-vs-keeper/weights/final-legal.json')
  const runs = held.map(c => ({ a: run(seeds, legal, true, c), b: run(seeds, { kind: 'ordinary' }, true, c) }))
  chances += 2 * held.length * count
  const pooled = (f: (a: Row[], b: Row[]) => number[]) => {
    const per = runs.map(({ a, b }) => f(a, b))
    return seeds.map((_, i) => per.reduce((n, d) => n + d[i], 0) / held.length)
  }
  out['07 held-out pooled, legal minus ordinary'] = {
    direct: stat(pooled((a, b) => a.map((x, i) => x.direct - b[i].direct))), loggedDirect: log['legal minus ordinary (direct)'].delta,
    strictPerArm: stat(pooled(perArm)), loggedStrict: log['legal minus ordinary (clean)'].delta,
    strictBothArms: stat(pooled(bothArms)),
  }
  console.error(JSON.stringify(out['07 held-out pooled, legal minus ordinary']))
}

// 09: the legal-leg familiar panel, placed minus hand-written, seeds 770,200,000 + i.
{
  const log = json('09-shot-placement/logs/final.json').legs.legal.panels.familiar
  const seeds = Array.from({ length: count }, (_, i) => 770_200_000 + i)
  const placed = run(seeds, { kind: 'ordinary' }, true, 'familiar', { placeContact: true })
  const plain = run(seeds, { kind: 'ordinary' }, true, 'familiar', { placeContact: false })
  chances += 2 * count
  const logged = log.paired['placed minus hand-written']
  out['09 legal familiar'] = {
    totals: { placed: { direct: total(placed), logged: log.arms.placed.directGoals }, 'hand-written': { direct: total(plain), logged: log.arms['hand-written'].directGoals } },
    direct: stat(placed.map((x, i) => x.direct - plain[i].direct)), loggedDirect: logged.direct.delta,
    gainedSeeds: JSON.stringify(firsts(placed, plain, true)) === JSON.stringify(logged.gainedSeeds),
    lostSeeds: JSON.stringify(firsts(placed, plain, false)) === JSON.stringify(logged.lostSeeds),
  }
  console.error(JSON.stringify(out['09 legal familiar']))
}

const used = process.cpuUsage(started)
out.chances = chances
out.cpuSeconds = round((used.user + used.system) / 1e6)
if (v.out) writeFileSync(v.out, JSON.stringify(out, null, 2) + '\n')
console.log(JSON.stringify({ chances, cpuSeconds: out.cpuSeconds }))
