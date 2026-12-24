// Writes results.json in the campaign's shared format from the summaries in logs/. Research only.
//   node --no-warnings research/rl/evals/finishing/build.ts
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const here = (f: string) => new URL(f, import.meta.url)
const read = (f: string) => existsSync(here(f)) ? JSON.parse(readFileSync(here(f), 'utf8')) : undefined
const words = (v: string) => v === 'win' ? 'win' : v === 'loss' ? 'loss' : 'no clear difference'
const drill = read('logs/drill-familiar.json'), keepers = read('logs/drill-keepers.json')
const small = read('logs/small.json'), eleven = read('logs/eleven.json')
const FREE = 'no leg limit (the game)', LEGAL = 'legal leg'
const names: Record<string, { policy: string, preset: string, label: string }> = {
  hand: { policy: 'hand-written', preset: 'hand-written', label: 'hand-written forward' },
  place: { policy: '09-place-contact', preset: 'place-contact', label: 'placeContact' },
  legal: { policy: '07-finisher-legal', preset: 'finisher', label: '07 forward trained under the leg limit' },
  unlimited: { policy: '07-finisher-unlimited', preset: 'finisher-unlimited', label: '07 forward trained without the leg limit' },
  'place+legal': { policy: '07-finisher-legal+09-place-contact', preset: 'finisher+place-contact', label: 'placeContact with the legal-leg finisher' },
  'place+unlimited': { policy: '07-finisher-unlimited+09-place-contact', preset: 'finisher-unlimited+place-contact', label: 'placeContact with the unlimited-leg finisher' },
}
const registered: Record<string, string> = {
  'free:legal - hand': '+6 (+4 to +8): a win', 'free:unlimited - hand': '+15 (+13 to +18): a win', 'free:place - hand': '+6 (+4 to +8): a win',
  'legal:legal - hand': '+10 (+8 to +12): a win', 'legal:unlimited - hand': '+10 (+8 to +12): a win', 'legal:place - hand': '+3.3 (+2 to +5): a win',
  'free:place+unlimited - unlimited': 'they do not stack: -4 to +1, a null or a loss (the registered stacking test on this leg)',
  'legal:place+legal - legal': 'they do not stack: -4 to +1, a null or a loss (the registered stacking test on this leg)',
}

type Row = Record<string, unknown>
const rows: Row[] = []
let games = 0, cpuSeconds = 0

function drillRows(panel: string, data: any, chances: number, only?: string[]) {
  for (const [legKey, legName] of [[FREE, 'free'], [LEGAL, 'legal']] as const) {
    const v = data.panels[panel]?.[legKey]
    if (!v) continue
    for (const [key, c] of Object.entries(v.comparisons) as [string, any][]) {
      if (only && !only.includes(key)) continue
      const [a, b] = key.split(' - ')
      const A = v.arms[a], B = v.arms[b]
      const kpi = (f: (t: any) => number | null) => [f(B), f(A)]
      rows.push({ policy: names[a].policy, preset: names[a].preset, format: 'drill',
        condition: `07 finishing drill, ${panel === 'familiar' ? 'familiar condition' : data.panels[panel].note}, ${legName === 'free' ? 'no leg limit (how the game plays)' : "07's legal leg"}, ${chances.toLocaleString('en')} fresh chances, against: ${names[b].label}`,
        metric: 'direct goals per 100 chances', unit: 'chances', n: c.n, baseline: B.directPer100, candidate: A.directPer100, diff: c.diff, ci95: c.ci95,
        boot95: c.boot95, verdict: words(c.verdict), registered: registered[`${legName}:${key}`] ?? (panel === 'familiar' ? 'reported beside the registered rows' : 'robust if it stays a win'),
        kpis: { 'on-target share': kpi(t => t.onTarget), 'keeper distance from the shot line, median m': kpi(t => t.keeperGap.median),
          'aim error, median abs rad': kpi(t => t.aimError.medianAbs), 'keeper saves': kpi(t => t.outcomes.saved), 'shots wide': kpi(t => t.outcomes.wide),
          'shots over the bar': kpi(t => t.outcomes.high), 'blocked by the defender': kpi(t => t.outcomes.blocked), 'time to shot, median s': kpi(t => t.shotTime.median),
          'ball speed at the shot, median m/s': kpi(t => t.ballSpeed), 'chances with a contact burst': kpi(t => t.chancesWithBurst) } })
    }
  }
}

if (drill) {
  drillRows('familiar', drill, 10000)
  games += drill.rows
}
if (keepers) {
  for (const panel of Object.keys(keepers.panels)) drillRows(panel, keepers, 4000, ['unlimited - hand', 'legal - hand', 'place - hand', 'place+unlimited - unlimited'])
  games += keepers.rows
}
if (small) {
  games += small.games
  cpuSeconds += small.cpuSeconds
  const exp: Record<string, string> = { 'legal:legal': '+0.08 (+0.05 to +0.11): a win, as in 07', 'legal:free': '+0.03 to +0.08', 'unlimited:free': '+0.03 to +0.08', 'unlimited:legal': 'not registered separately' }
  for (const [arm, a] of Object.entries(small.arms) as [string, any][]) {
    const [w, leg] = arm.split(':')
    rows.push({ policy: names[w].policy, preset: names[w].preset, format: '3v3',
      condition: `whole 3v3 minutes, the finisher on every player of one side against a hand-written side, both ends, ${leg === 'free' ? 'no leg limit (how the game plays)' : "07's legal leg for every player"}, ${a.openings} fresh openings`,
      metric: 'goal difference per game', unit: 'openings', n: a.openings, baseline: 0, candidate: a.goalDifference.mean, diff: a.goalDifference.mean,
      ci95: a.goalDifference.ci95, boot95: a.goalDifference.boot95, verdict: words(a.goalDifference.verdict), registered: exp[arm],
      kpis: { 'goals per game': [a.ordinarySides.perGame, a.learnedSide.perGame], 'goals per shot': [a.ordinarySides.goalsPerShot, a.learnedSide.goalsPerShot],
        'shots per game': [+(a.ordinarySides.shots / (2 * a.openings)).toFixed(3), +(a.learnedSide.shots / (2 * a.openings)).toFixed(3)],
        'contact bursts per side-game': [+(a.ordinarySides.bursts / (2 * a.openings)).toFixed(2), +(a.learnedSide.bursts / (2 * a.openings)).toFixed(2)] } })
  }
}
const eleven48 = read('logs/eleven-48.json') // the registered matches plus 144 beyond the registration
if (eleven) {
  games += (eleven48 ?? eleven).games
  cpuSeconds += (eleven48 ?? eleven).cpuSeconds
  const label: Record<string, keyof typeof names> = { finisher: 'unlimited', 'finisher-legal': 'legal', place: 'place', 'place+finisher': 'place+unlimited' }
  const exp: Record<string, string> = { finisher: 'about +0.2 to +0.5 goals per 90; most likely no clear difference with a positive point estimate',
    'finisher-legal': 'not registered separately', place: '0 to +0.2, a null', 'place+finisher': 'no better than the finisher alone' }
  for (const [arm, a] of Object.entries(eleven.arms) as [string, any][]) {
    const n = names[label[arm]]
    const kp = (x: string) => [a.baseline[x], a.candidate[x]]
    rows.push({ policy: n.policy, preset: n.preset, format: '11v11',
      condition: `full 90-minute matches, the change on the game's intensity side against the game's possession side, both sides of each opening, ${a.openings} fresh openings`,
      metric: 'goals per 90', unit: 'matches', n: a.openings, baseline: a.baseline.goalsPer90, candidate: a.candidate.goalsPer90, diff: a.goalsPer90.mean,
      ci95: a.goalsPer90.ci95, boot95: a.goalsPer90.boot95, verdict: words(a.goalsPer90.verdict), registered: exp[arm],
      kpis: { 'sign test p': a.goalsPer90.signP, 'goals per shot': [a.goalsPerShot.hand, a.goalsPerShot.arm], 'goals per shot difference, bootstrap 95%': a.goalsPerShot.boot95,
        'goal difference per 90 (paired diff and 95% interval)': [a.goalDifferencePer90.mean, ...a.goalDifferencePer90.ci95],
        'shots per 90 (paired diff and 95% interval)': [a.shotsPer90.mean, ...a.shotsPer90.ci95],
        'shots on target share': kp('onTargetShare'), 'shots against': kp('shotsAgainst'), 'contact bursts': kp('contactBursts'), 'repeat strikes': kp('repeatStrikes') } })
  }
}
if (eleven?.stack) for (const [key, x] of Object.entries(eleven.stack) as [string, any][]) {
  const a = eleven.arms['place+finisher'], f = eleven.arms.finisher
  rows.push({ policy: names['place+unlimited'].policy, preset: names['place+unlimited'].preset, format: '11v11',
    condition: `full 90-minute matches, the game's intensity side against its possession side, both sides of each opening, ${x.openings} fresh openings, against: the finisher alone (unlimited weights). Do 07 and 09 stack?`,
    metric: 'goals per 90', unit: 'matches', n: x.openings, baseline: f.candidate.goalsPer90, candidate: a.candidate.goalsPer90, diff: x.goalsPer90.mean,
    ci95: x.goalsPer90.ci95, boot95: x.goalsPer90.boot95, verdict: words(x.goalsPer90.verdict), registered: 'no better than the finisher alone',
    kpis: { comparison: key, 'sign test p': x.goalsPer90.signP, 'goal difference per 90 (paired diff and 95% interval)': [x.goalDifferencePer90.mean, ...x.goalDifferencePer90.ci95],
      'shots on target per 90 (paired diff and 95% interval)': [x.onTargetPer90.mean, ...x.onTargetPer90.ci95], 'shots on target share': [f.candidate.onTargetShare, a.candidate.onTargetShare] } })
}
// Drill CPU: 425 s for the familiar run and the keeper panels' logged shard times.
cpuSeconds += 425 + 1096
writeFileSync(here('results.json'), JSON.stringify({ group: 'finishing', seedBlock: [1130000000, 1130999999], games, cpuHours: +(cpuSeconds / 3600).toFixed(2),
  note: 'Drill rows count chances as games. Differences are candidate minus baseline: per 100 chances (drill), per game (3v3) or per 90 minutes (11v11). Intervals are normal 95%; boot95 is the percentile bootstrap.',
  rows }, null, 1) + '\n')
console.log(rows.length, 'rows')
