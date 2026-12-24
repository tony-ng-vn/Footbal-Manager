// Build results.json (shared campaign format) and clips.json from the files
// evals.ts and select.ts wrote. Clips follow the rule registered in EVAL.md.
//   node research/rl/evals/small/report.ts
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fingerprint } from './pool.ts'

const root = resolve(import.meta.dirname, '../../../..')
// --dev reads and writes the plumbing test's files under ignored artifacts/.
const dev = process.argv.includes('--dev')
const here = dev ? resolve(root, 'artifacts/rl-evals/evals-small/dev') : import.meta.dirname
const read = (name: string) => existsSync(resolve(here, name)) ? JSON.parse(readFileSync(resolve(here, name), 'utf8'))
  : name === 'selection.json' ? JSON.parse(readFileSync(resolve(import.meta.dirname, name), 'utf8')) : undefined
const panel = read('results/panel.json'), long = read('results/long.json'), ladder = read('ladder.json')
const leg = read('results/leg.json'), selection = read('selection.json')
const words = (v: string) => v === 'win' ? 'win' : v === 'loss' ? 'loss' : 'no clear difference'
const r3 = (x: number) => Math.round(x * 1000) / 1000

const registered: Record<string, string> = {
  'pass-value': 'Win, +0.54 (+0.45 to +0.60), with more contact',
  'release-timing': 'No clear difference, about -0.05',
  'press-or-cover': 'No clear difference, about 0.00',
  offball: 'Win, +0.21 (+0.13 to +0.28)',
  gaze: 'Win, +0.15 to +0.20',
  finisher: 'No clear difference, 0 to +0.08',
  'league-champion': 'Win, +1.47 (+1.38 to +1.56)',
  'look-around': '0 to +0.11, likely no clear difference',
  'shoot-from-anywhere': 'Win, about +1.3',
  best: 'At least the champion: +0.00 to +0.15 over it',
}
const presets: Record<string, string> = { offball: 'offball', 'pass-value': 'pass-value', 'release-timing': 'release-timing',
  'press-or-cover': 'press-or-cover', gaze: 'gaze', finisher: 'finisher', 'league-champion': 'league-champion',
  'look-around': 'look-around', 'shoot-from-anywhere': 'shoot-from-anywhere', best: 'best', 'hand-written': 'hand-written' }

type Row = Record<string, unknown>
const rows: Row[] = []
const kpis = (probes: Record<string, { baseline: number, candidate: number }>, names: string[]) =>
  Object.fromEntries(names.filter(n => probes[n]).map(n => [n, [r3(probes[n].baseline), r3(probes[n].candidate)]]))
const common = ['goals per game', 'goals conceded per game', 'shots per game', 'passes per game', 'direct receptions per game',
  'contact bursts per game', 'concentrated-contact games']

if (panel) for (const p of panel.rows) {
  const own = (p.own ?? []).map((x: [string, number]) => x[0])
  const g = p.vsHand.gd
  rows.push({ policy: p.policy, preset: presets[p.policy], format: '3v3', evaluation: 1,
    condition: `one-minute games, ${panel.seeds.count} openings, opening i against held-out team i mod 5, both sides, against the hand-written arm`,
    metric: 'goal difference per game', unit: 'openings', n: g.n, baseline: r3(g.baseline), candidate: r3(g.candidate), diff: r3(g.mean),
    ci95: g.ci95, boot95: g.boot95, verdict: words(g.verdict), registered: registered[p.policy],
    kpis: kpis(p.vsHand.probes, [...own, ...common]),
    skill: Object.fromEntries(own.map((n: string) => [n, { ...p.vsHand.probes[n], verdict: words(p.vsHand.probes[n].verdict) }])) })
  if (p.vsControl) {
    const c = p.vsControl.gd
    rows.push({ policy: p.policy, preset: presets[p.policy], format: '3v3', evaluation: 5,
      condition: 'the same games as evaluation 1, against the shoot-from-anywhere arm instead of the hand-written arm',
      metric: 'goal difference per game', unit: 'openings', n: c.n, baseline: r3(c.baseline), candidate: r3(c.candidate), diff: r3(c.mean),
      ci95: c.ci95, boot95: c.boot95, verdict: words(c.verdict), registered: p.policy === 'league-champion' || p.policy === 'best' ? 'Beats shooting more' : 'Below shooting more',
      kpis: kpis(p.vsControl.probes, [...own, ...common]),
      skill: Object.fromEntries(own.map((n: string) => [n, { ...p.vsControl.probes[n], verdict: words(p.vsControl.probes[n].verdict) }])) })
  }
}
if (panel) for (const b of panel.best) rows.push({ policy: 'best', preset: 'best', format: '3v3', evaluation: 4,
  condition: `best minus ${b.component} alone, the games of evaluation 1`, metric: 'goal difference per game', unit: 'openings',
  n: b.gd.n, baseline: r3(b.gd.baseline), candidate: r3(b.gd.candidate), diff: r3(b.gd.mean), ci95: b.gd.ci95, boot95: b.gd.boot95,
  verdict: words(b.gd.verdict), registered: b.component === 'league-champion' ? '+0.00 to +0.15' : 'A margin close to the champion\'s',
  kpis: { 'goals per game': [r3(b.goals.baseline), r3(b.goals.candidate)], 'goals conceded per game': [r3(b.conceded.baseline), r3(b.conceded.candidate)] } })
if (long) for (const p of long.rows) rows.push({ policy: p.policy, preset: presets[p.policy], format: '3v3', evaluation: 2,
  condition: `five-minute games, ${long.seeds.count} openings, held-out team i mod 5, both sides, against the hand-written arm`,
  metric: 'goal difference per minute', unit: 'openings', n: p.gdPerMinute.n, baseline: r3(p.gdPerMinute.baseline),
  candidate: r3(p.gdPerMinute.candidate), diff: r3(p.gdPerMinute.mean), ci95: p.gdPerMinute.ci95, boot95: p.gdPerMinute.boot95,
  verdict: words(p.gdPerMinute.verdict), registered: 'The edge of evaluation 1 holds; no drift',
  kpis: { 'edge by minute 1..5': p.byMinute.map(r3), 'late minus minute-1 edge': [0, r3(p.decay.mean)], 'burst drift': [0, r3(p.burstDrift.mean)] },
  decay: p.decay.reading, burstDrift: p.burstDrift.reading })
if (ladder) for (const e of ladder.entries) if (e.id !== 'hand-written') rows.push({ policy: e.id, preset: presets[e.id], format: '3v3', evaluation: 3,
  condition: `round robin of ${ladder.entries.length} teams, ${ladder.seeds.count} openings, both sides, one-minute games`, metric: 'Elo',
  unit: 'openings', n: ladder.seeds.count, baseline: 1000, candidate: e.elo, diff: r3(e.elo - 1000), ci95: [e.lo - 1000, e.hi - 1000],
  verdict: e.lo > 1000 ? 'win' : e.hi < 1000 ? 'loss' : 'no clear difference', registered: e.showcase ? `showcase ${e.showcase.elo}` : 'between 1000 and 1100',
  kpis: { 'wins-draws-losses': [0, `${e.wins}-${e.draws}-${e.losses}`], 'goals for-against': [0, `${e.gf}-${e.ga}`] } })
if (leg) rows.push({ policy: 'finisher', preset: 'finisher', format: '3v3', evaluation: 'check',
  condition: `experiment 07's legal-leg transfer replayed on ${leg.seeds.count} fresh openings, every player on the research leg limit`,
  metric: 'goal difference per game', unit: 'openings', n: leg.seeds.count, baseline: 0, candidate: leg.goalDifference.mean,
  diff: leg.goalDifference.mean, ci95: leg.goalDifference.ci95, boot95: leg.goalDifference.boot95, verdict: words(leg.goalDifference.verdict),
  registered: '+0.08 (+0.05 to +0.12)', kpis: { 'goals per shot': [leg.conversion.ordinary, leg.conversion.learned] } })

// Totals over every game this group played, development, selection and checks included. The store
// changes file when an upstream commit touches the simulator's sources, so every file is counted.
let games = 0, ms = 0
const storeDir = resolve(root, 'artifacts/rl-evals/evals-small/store')
if (existsSync(storeDir)) for (const file of readdirSync(storeDir).filter(f => f.endsWith('.jsonl')))
  for (const line of readFileSync(resolve(storeDir, file), 'utf8').split('\n')) if (line) {
    const { r } = JSON.parse(line); games++; ms += r.ms
  }
void fingerprint
writeFileSync(resolve(here, 'results.json'), JSON.stringify({ group: 'small', seedBlock: [1120000000, 1129999999], games,
  simulatedMinutes: undefined, cpuHours: Math.round(ms / 36e4) / 10, kpiOrder: '[baseline, candidate]',
  verdictRule: 'win needs the normal and the bootstrap 95% interval above zero (core/stats.ts), clustered by opening',
  selection: selection ? { components: selection.components, seeds: selection.seeds } : undefined, rows }, null, 1) + '\n')
console.error(`results.json: ${rows.length} rows, ${games} games, ${Math.round(ms / 36e4) / 10} CPU hours`)

// Clips, by the registered rule.
const clipFile = resolve(root, 'artifacts/rl-evals/evals-small', dev ? 'dev/league-clip-data.json' : 'league-clip-data.json')
if (panel && ladder && existsSync(clipFile)) {
  const data: { policy: string, rows: { seed: number, side: 0 | 1, right: Lean, left: Lean }[] }[] = JSON.parse(readFileSync(clipFile, 'utf8'))
  type Team = { goalTimes: number[], shotTimes: number[], directTimes: number[], wonBackTimes: number[], direct: number, wonBack5: number }
  type Lean = { score: [number, number], mine: Team, theirs: Team }
  const label = (id: string) => panel.rows.find((r: { policy: string }) => r.policy === id)?.label ?? id
  const unmatched = (a: number[], b: number[]) => a.find(t => !b.some(u => Math.abs(u - t) <= 1.5))
  const clips: Row[] = []
  const bestIsChampion = selection?.components?.length === 1
  for (const p of panel.rows) {
    if (p.policy === 'best' && bestIsChampion) continue // the same games as the champion's clips
    const goalWin = p.vsHand.gd.verdict === 'win'
    const skillWin = (p.own ?? []).find(([n, dir]: [string, number]) => dir !== 0 && (dir > 0 ? p.vsHand.probes[n].verdict === 'win' : p.vsHand.probes[n].verdict === 'loss'))
    if (!goalWin && !skillWin) continue
    const rowsP = data.find(d => d.policy === p.policy)?.rows
    if (!rowsP) continue
    // The clip metric: goal difference for a goal win, the skill measure for a skill-only win.
    // A failure is always where goal difference falls most.
    const skill = goalWin ? 'goal difference' : skillWin[0] as string
    const useDirect = skill === 'direct receptions per game'
    const gd = (x: typeof rowsP[number]) => (x.right.score[0] - x.right.score[1]) - (x.left.score[0] - x.left.score[1])
    const share = (t: { waits: number, releaseCalls: number }) => t.releaseCalls ? t.waits / t.releaseCalls : 0
    const gain = (x: typeof rowsP[number]) => useDirect ? x.right.mine.direct - x.left.mine.direct
      : skill === 'release decisions held' ? Math.round(1000 * (share(x.right.mine) - share(x.left.mine))) / 1000 : gd(x)
    const order = [...rowsP].sort((a, b) => a.seed - b.seed || a.side - b.side)
    const pickBy = (values: number[], score: (g: number) => number) => {
      let best = 0
      values.forEach((g, i) => { if (score(g) > score(values[best])) best = i })
      return order[best]
    }
    const gains = order.map(gain), gds = order.map(gd)
    const sorted = [...gains].sort((a, b) => a - b), median = sorted[Math.floor(sorted.length / 2)]
    const shootMore = p.vsControl && p.vsControl.gd.verdict !== 'win'
    const choices: [string, typeof rowsP[number]][] = [['best-case', pickBy(gains, g => g)], ['typical', pickBy(gains, g => -Math.abs(g - median))]]
    if (shootMore || p.vsHand.gd.verdict === 'loss') choices.push(['failure', pickBy(gds, g => -g)])
    for (const [selection, x] of choices) {
      const failure = selection === 'failure'
      let t: number | undefined, what = ''
      if (useDirect) { t = unmatched(x.right.mine.directTimes, x.left.mine.directTimes); what = 'a direct reception the hand-written side does not make' }
      else if (failure) { t = unmatched(x.right.theirs.goalTimes, x.left.theirs.goalTimes); what = 'a goal conceded that the hand-written side does not concede' }
      else if (p.policy === 'offball') {
        t = unmatched(x.left.theirs.goalTimes, x.right.theirs.goalTimes); what = 'a goal the hand-written side concedes and the learned side does not'
        if (t === undefined) { t = unmatched(x.right.mine.goalTimes, x.left.mine.goalTimes); what = 'a goal the hand-written side does not score' }
      } else { t = unmatched(x.right.mine.goalTimes, x.left.mine.goalTimes); what = 'a goal the hand-written side does not score' }
      if (t === undefined) {
        const any = [...x.right.mine.goalTimes, ...x.right.theirs.goalTimes].sort((a, b) => a - b)[0] ?? x.right.mine.shotTimes[0]
        t = any; what = any === undefined ? 'no goal or shot in this game: the middle of the minute' : 'the first goal or shot of the game (both halves score alike)'
      }
      const at = t ?? 30
      const from = Math.max(0, Math.floor((at - 8) * 10) / 10), to = Math.min(60, Math.max(Math.ceil((at + 2) * 10) / 10, from + 10))
      const preset = presets[p.policy], home = x.side === 0 ? preset : 'hand-written', away = x.side === 0 ? 'hand-written' : preset
      const policyPath = p.spec, handPath = 'research/rl/evals/small/specs/hand-written.json'
      const failureClip = selection === 'failure', g = failureClip ? gd(x) : gain(x), named = failureClip ? 'goal difference' : skill
      clips.push({ id: `small-${p.policy}-${selection}`, format: '3v3', seed: x.seed, fromSeconds: from, toSeconds: to,
        slowmo: `${Math.max(from, Math.round((at - 2) * 10) / 10)}-${Math.round(at * 10) / 10}@0.33`, camera: 'Broadcast',
        left: { label: 'Hand-written', home: 'hand-written', away: 'hand-written', homeSpec: handPath, awaySpec: handPath },
        right: { label: label(p.policy), home, away, homeSpec: x.side === 0 ? policyPath : handPath, awaySpec: x.side === 0 ? handPath : policyPath },
        title: `${label(p.policy)}: ${selection === 'best-case' ? 'the biggest gain' : selection === 'typical' ? 'a typical opening' : 'where it does worse'}`,
        caption: `Same opening, the ${x.side === 0 ? 'home' : 'away'} side swapped: watch ${what} at ${at.toFixed(1)} s.`,
        selection, rule: `League openings ${ladder.seeds.first}-${ladder.seeds.last}, per opening and side the ${named} of the right game minus the left; ${selection === 'best-case' ? 'largest' : selection === 'typical' ? `closest to the median (${median})` : 'smallest'} gain, ties to the lowest seed then home. Moment: ${what}; window 8 s before to 2 s after, at least 10 s.`,
        metric: `${named} ${g >= 0 ? '+' : ''}${g} against the left game (right ${x.right.score.join('-')}, left ${x.left.score.join('-')} from the ${x.side === 0 ? 'home' : 'away'} side's view)`,
        side: x.side === 0 ? 'home' : 'away' })
    }
  }
  writeFileSync(resolve(here, 'clips.json'), JSON.stringify(clips, null, 1) + '\n')
  console.error(`clips.json: ${clips.length} clips`)
}
