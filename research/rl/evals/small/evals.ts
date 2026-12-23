// The registered small-format evaluations (EVAL.md). Each command plays what
// it needs through the resumable store and writes a summary under results/.
//   node research/rl/evals/small/evals.ts panel|long|league|leg [--count N]
// `panel` is evaluations 1, 4 (panel part) and 5. `league` is evaluation 3 and
// the head-to-head part of 4. `long` is evaluation 2. `leg` replays 07's check.
// Research only.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { fitElo } from '../../core/ladder.ts'
import { makeRng } from '../../core/rng.ts'
import { mean, summarize, verdict } from '../../core/stats.ts'
import type { GameResult, SmallSpec, TeamRecord } from './game.ts'
import { heldOut, m, paired, pairedFinite, playArm, quantiles, r4, range, ratio, type Arm, type Side } from './lib.ts'
import { byId, handWritten, learnedPolicies, shootAnywhere, type Policy } from './policies.ts'
import { runGames } from './pool.ts'

const here = import.meta.dirname
const { positionals, values: v } = parseArgs({ allowPositionals: true, options: { count: { type: 'string' }, dev: { type: 'boolean' } } })
const command = positionals[0]
// --dev: plumbing test on development seeds, written to ignored artifacts/ only.
const devDir = resolve(here, '../../../../artifacts/rl-evals/evals-small/dev')
const first = (seed: number) => v.dev ? 1_120_500_000 + (seed - 1_120_000_000) / 100 : seed
const target = (name: string) => v.dev ? resolve(devDir, name) : resolve(here, name)
const out = (name: string, data: unknown) => {
  const path = target('results/' + name)
  mkdirSync(resolve(path, '..'), { recursive: true })
  writeFileSync(path, JSON.stringify(data, null, 1) + '\n')
  console.error('wrote ' + path)
}
const best: Policy = { id: 'best', experiment: 'evals-small', label: 'Best 3v3 stack', path: 'research/rl/evals/small/specs/best.json',
  spec: JSON.parse(readFileSync(resolve(here, 'specs/best.json'), 'utf8')), skill: 'goal difference' }
// The selection rule kept no step, so `best` is the champion's spec under another label. It plays the
// champion's games: the label is not part of play, and replaying them would only cost time.
const champion = byId('league-champion')
const sameAsChampion = JSON.stringify({ ...best.spec, label: '' }) === JSON.stringify({ ...champion.spec, label: '' })
if (sameAsChampion) best.spec = champion.spec
const arms: Policy[] = [handWritten, shootAnywhere, ...learnedPolicies, best]
const leagueEntries: Policy[] = sameAsChampion ? arms.filter(p => p.id !== 'best') : arms

// Skill measures computed for every arm, so a policy's own measure can be read beside the control's.
type Probe = { kind: 'paired', f: (s: Side) => number, finite?: boolean } | { kind: 'ratio', num: (s: Side) => number, den: (s: Side) => number }
const t = (f: (x: TeamRecord) => number) => (s: Side) => f(s.mine)
const probes: Record<string, Probe> = {
  'goals per game': { kind: 'paired', f: m.goals },
  'goals conceded per game': { kind: 'paired', f: m.conceded },
  'shots per game': { kind: 'paired', f: m.shots },
  'shots conceded per game': { kind: 'paired', f: m.shotsAgainst },
  'passes per game': { kind: 'paired', f: m.passes },
  'shot share of shots and passes': { kind: 'ratio', num: t(x => x.shots), den: t(x => x.shots + x.passes) },
  'direct receptions per game': { kind: 'paired', f: m.direct },
  'turnovers per game': { kind: 'paired', f: m.turnovers },
  'possession share': { kind: 'paired', f: m.possession },
  'release decisions held': { kind: 'ratio', num: t(x => x.waits), den: t(x => x.releaseCalls) },
  'held-release runs per game': { kind: 'paired', f: t(x => x.waitRuns) },
  'passes and carries lost after the release': { kind: 'ratio', num: t(x => x.lostAfterRelease), den: t(x => x.released) },
  'turnovers won back within 5 s': { kind: 'ratio', num: t(x => x.wonBack5), den: t(x => x.lost) },
  'team centroid along attack (m)': { kind: 'paired', f: m.centroid },
  'rearmost player along attack (m)': { kind: 'paired', f: m.rearmost },
  'fresh teammates when striking (of 2)': { kind: 'ratio', num: t(x => x.freshAtDecision), den: t(x => x.decisions) },
  'teammate sightings fresh': { kind: 'ratio', num: t(x => x.freshTicks), den: t(x => x.mateTicks) },
  'goals per shot': { kind: 'ratio', num: t(x => x.goals), den: t(x => x.shots) },
  'mean shot distance (m)': { kind: 'paired', f: m.shotRange, finite: true },
  'contact bursts per game': { kind: 'paired', f: m.bursts },
  'concentrated-contact games': { kind: 'paired', f: m.concentrated },
}
// Each policy's own skill measures and the registered direction (+1 up is the skill, -1 down, 0 no direction).
const own: Record<string, [string, number][]> = {
  'pass-value': [['shots per game', 1], ['passes per game', -1], ['shot share of shots and passes', 1]],
  'release-timing': [['release decisions held', 1], ['passes and carries lost after the release', -1]],
  'press-or-cover': [['turnovers won back within 5 s', 1]],
  'offball': [['goals conceded per game', -1], ['shots conceded per game', -1], ['team centroid along attack (m)', 1], ['rearmost player along attack (m)', 1]],
  'gaze': [['fresh teammates when striking (of 2)', 1], ['teammate sightings fresh', 1], ['direct receptions per game', 1]],
  'finisher': [['goals per shot', 1]],
  'league-champion': [['mean shot distance (m)', 0]],
  'look-around': [['direct receptions per game', 1], ['fresh teammates when striking (of 2)', 1]],
  'shoot-from-anywhere': [['shots per game', 1]],
  'best': [['goals per game', 1], ['goals conceded per game', -1]],
}
const measure = (a: Arm, b: Arm, p: Probe) => p.kind === 'ratio' ? ratio(a, b, p.num, p.den)
  : p.finite ? pairedFinite(a, b, p.f) : paired(a, b, p.f)
const allProbes = (a: Arm, b: Arm) => Object.fromEntries(Object.entries(probes).map(([k, p]) => [k, measure(a, b, p)]))
const flagTotals = (a: Arm) => {
  const sides = [...a.values()].flat()
  return { games: sides.length, burstsPerGame: r4(mean(sides.map(m.bursts))), concentratedShare: r4(mean(sides.map(m.concentrated))),
    repeatStrikes: sides.reduce((x, s) => x + s.mine.repeats, 0), furthestOutside: Math.max(...sides.map(s => s.mine.outside)) }
}
// With rotation, opening i (in seed order) meets held-out team i mod 5.
const perOpponent = (a: Arm, b: Arm) => heldOut.map((o, k) => {
  const only = (arm: Arm): Arm => new Map([...arm].filter((_, i) => i % heldOut.length === k))
  return { opponent: o.label, ...paired(only(a), only(b), m.gd) }
})

if (command === 'panel') {
  const seeds = range(first(1_122_000_000), Number(v.count ?? 256))
  const played = new Map<string, Arm>()
  // Amendment 1: opening i meets held-out team i mod 5, from both sides.
  for (const p of arms) played.set(p.id, await playArm(p.spec, seeds, heldOut, { rotate: true, label: 'panel ' + p.id }))
  const hw = played.get('hand-written')!, control = played.get('shoot-from-anywhere')!
  const rows = arms.filter(p => p.id !== 'hand-written').map(p => {
    const a = played.get(p.id)!
    const vsHand = { gd: paired(a, hw, m.gd), points: paired(a, hw, (s: Side) => s.gd > 0 ? 3 : s.gd === 0 ? 1 : 0),
      perOpponent: perOpponent(a, hw), probes: allProbes(a, hw) }
    const vsControl = p.id === 'shoot-from-anywhere' ? undefined : { gd: paired(a, control, m.gd), probes: allProbes(a, control) }
    return { policy: p.id, label: p.label, experiment: p.experiment, spec: p.path, own: own[p.id], flags: flagTotals(a), vsHand, vsControl }
  })
  const components = ['offball', 'finisher', 'gaze', 'look-around', 'league-champion', 'pass-value']
  const bestRows = components.map(id => ({ component: id, gd: paired(played.get('best')!, played.get(id)!, m.gd),
    conceded: paired(played.get('best')!, played.get(id)!, m.conceded), goals: paired(played.get('best')!, played.get(id)!, m.goals) }))
  const shotDistances = Object.fromEntries(arms.map(p => [p.id, quantiles([...played.get(p.id)!.values()].flat().flatMap(s => s.mine.shotRange))]))
  out('panel.json', { evaluation: '1, 4 (panel) and 5', seconds: 60, seeds: { first: seeds[0], last: seeds.at(-1), count: seeds.length },
    opponents: heldOut.map(o => o.label), gamesPerArm: seeds.length * 2, arms: arms.map(p => p.id),
    games: (arms.length - (sameAsChampion ? 1 : 0)) * seeds.length * 2, design: 'opening i against held-out team i mod 5, both sides (Amendment 1)', handWrittenFlags: flagTotals(hw), rows, best: bestRows, shotDistances })
} else if (command === 'long') {
  const seeds = range(first(1_123_000_000), Number(v.count ?? 40))
  const played = new Map<string, Arm>()
  for (const p of arms) played.set(p.id, await playArm(p.spec, seeds, heldOut, { seconds: 300, rotate: true, label: 'long ' + p.id }))
  const hw = played.get('hand-written')!
  const inMinute = (times: number[], k: number) => times.filter(x => x >= 60 * k && x < 60 * (k + 1)).length
  const gdMinute = (k: number) => (s: Side) => inMinute(s.mine.goalTimes, k) - inMinute(s.theirs.goalTimes, k)
  const late = (f: (k: number) => (s: Side) => number) => (s: Side) => (f(3)(s) + f(4)(s)) / 2
  const burstMinute = (k: number) => (s: Side) => inMinute(s.mine.burstTimes, k)
  const rows = arms.filter(p => p.id !== 'hand-written').map(p => {
    const a = played.get(p.id)!
    const edge = (f: (s: Side) => number) => paired(a, hw, f)
    const decay = (f: (k: number) => (s: Side) => number) => {
      const x = new Map([...a].map(([seed, list]) => [seed, mean(list.map(late(f))) - mean(list.map(f(0)))]))
      const y = new Map([...hw].map(([seed, list]) => [seed, mean(list.map(late(f))) - mean(list.map(f(0)))]))
      const s = summarize([...x.keys()].map(k => x.get(k)! - y.get(k)!))
      return { mean: r4(s.mean), ci95: s.ci95.map(r4), boot95: s.boot95.map(r4), verdict: verdict(s),
        reading: verdict(s) === 'win' ? 'grows' : verdict(s) === 'loss' ? 'decays' : 'holds' }
    }
    return { policy: p.id, label: p.label,
      gdPerMinute: edge(s => s.gd / 5), byMinute: [0, 1, 2, 3, 4].map(k => edge(gdMinute(k)).mean),
      minute1: edge(gdMinute(0)), minutes45: edge(late(gdMinute)), decay: decay(gdMinute),
      burstsPerMinute: edge(s => s.mine.bursts / 5), burstDrift: decay(burstMinute),
      concentratedShare: { candidate: r4(mean([...a.values()].flat().map(m.concentrated))), baseline: r4(mean([...hw.values()].flat().map(m.concentrated))) } }
  })
  out('long.json', { evaluation: 2, seconds: 300, seeds: { first: seeds[0], last: seeds.at(-1), count: seeds.length },
    opponents: 'held-out team (opening index mod 5), both sides', gamesPerArm: seeds.length * 2, games: (arms.length - (sameAsChampion ? 1 : 0)) * seeds.length * 2, rows })
} else if (command === 'league') {
  const seeds = range(first(1_124_000_000), Number(v.count ?? 48))
  const entries = leagueEntries
  const pairs: [number, number][] = []
  for (let a = 0; a < entries.length; a++) for (let b = a + 1; b < entries.length; b++) pairs.push([a, b])
  const jobs = pairs.flatMap(([a, b], pair) => seeds.flatMap((seed, s) => ([0, 1] as const).map(side => ({ pair, s, side,
    job: { home: entries[side ? b : a].spec, away: entries[side ? a : b].spec, seed, seconds: 60 } }))))
  // Hand-written against itself on the same openings: the left half of every clip.
  const mirror = seeds.map(seed => ({ home: handWritten.spec, away: handWritten.spec, seed, seconds: 60 }))
  const results = await runGames([...jobs.map(j => j.job), ...mirror], 'league')
  const blank = () => pairs.map(([a, b]) => ({ a, b, wins: 0, draws: 0, losses: 0 }))
  const bySeed = seeds.map(blank)
  const record = entries.map(() => ({ games: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 }))
  const h2h = pairs.map(() => new Map<number, number>())
  jobs.forEach(({ pair, s, side }, i) => {
    const r = results[i], [a, b] = pairs[pair]
    const forA = r.score[side], forB = r.score[1 - side], tally = bySeed[s][pair]
    if (forA > forB) tally.wins++; else if (forA === forB) tally.draws++; else tally.losses++
    for (const [who, gf, ga] of [[a, forA, forB], [b, forB, forA]]) {
      const x = record[who]
      x.games++; x.gf += gf; x.ga += ga
      if (gf > ga) x.wins++; else if (gf === ga) x.draws++; else x.losses++
    }
    h2h[pair].set(s, (h2h[pair].get(s) ?? 0) + (forA - forB) / 2)
  })
  // Exactly core/ladder.ts: fit, then 300 resamples of openings with its seeded generator.
  const sum = (picks: number[]) => {
    const total = blank()
    for (const s of picks) bySeed[s].forEach((x, p) => { total[p].wins += x.wins; total[p].draws += x.draws; total[p].losses += x.losses })
    return total
  }
  const all = sum(seeds.map((_, s) => s)), anchor = 0
  const elo = fitElo(entries.length, all, anchor)
  const rng = makeRng('ladder', seeds.length, entries.length)
  const boots = Array.from({ length: 300 }, () => fitElo(entries.length, sum(seeds.map(() => Math.floor(rng.next() * seeds.length))), anchor))
  const bound = (i: number, q: number) => boots.map(b => b[i]).sort((x, y) => x - y)[Math.min(299, Math.floor(q * 300))]
  const round = (x: number) => Math.round(x * 10) / 10
  const showcase = JSON.parse(readFileSync(resolve(here, '../../showcase/ladder.json'), 'utf8'))
  const showcaseId: Record<string, string> = { 'hand-written': 'hand-written', 'league-champion': 'league-champion',
    'shoot-from-anywhere': 'shoot-from-anywhere', 'release-timing': 'release-timing', 'press-or-cover': 'press-or-cover',
    offball: 'off-ball', gaze: 'gaze', 'pass-value': 'pass-choice' }
  const ladder = {
    experiment: 'evals-small', title: 'Every 3v3 team in the Match Lab on one ladder, fresh openings', env: '3v3',
    xLabel: 'Team', anchor: { id: entries[anchor].id, elo: 1000 }, mode: 'roundrobin', seconds: 60,
    seeds: { first: seeds[0], last: seeds.at(-1), count: seeds.length }, games: jobs.length, simulatedMinutes: jobs.length,
    ...(sameAsChampion ? { note: 'best is the league champion unchanged (selection.json), so one entry stands for both' } : {}),
    entries: entries.map((e, i) => {
      const sc = showcase.entries.find((x: { id: string }) => x.id === showcaseId[e.id])
      return { id: e.id, label: e.label, kind: e.id === 'hand-written' ? 'baseline' : e.id === 'best' ? 'final' : e.id === 'shoot-from-anywhere' ? 'opponent' : 'checkpoint',
        step: i, elo: round(elo[i]), lo: round(bound(i, .025)), hi: round(bound(i, .975)), ...record[i], spec: e.path,
        ...(sc ? { showcase: { elo: sc.elo, lo: sc.lo, hi: sc.hi } } : {}) }
    }),
    pairs: all.map((x, p) => {
      const s = summarize([...h2h[p].values()])
      return { a: entries[x.a].id, b: entries[x.b].id, wins: x.wins, draws: x.draws, losses: x.losses,
        gd: { mean: r4(s.mean), ci95: s.ci95.map(r4), boot95: s.boot95.map(r4), verdict: verdict(s), gained: s.gained, equal: s.equal, lost: s.lost } }
    }),
  }
  mkdirSync(resolve(target('ladder.json'), '..'), { recursive: true })
  writeFileSync(target('ladder.json'), JSON.stringify(ladder, null, 1) + '\n')
  console.error('wrote ladder.json')
  // Per-opening clip data: every entry against hand-written from each side, beside hand-written against itself.
  const mirrorResults = results.slice(jobs.length)
  const lean = (r: GameResult, side: 0 | 1) => ({ score: [r.score[side], r.score[1 - side]], mine: pick(r.teams[side]), theirs: pick(r.teams[1 - side]) })
  const pick = (x: TeamRecord) => ({ goalTimes: x.goalTimes, shotTimes: x.shotTimes, directTimes: x.directTimes, wonBackTimes: x.wonBackTimes,
    shots: x.shots, passes: x.passes, direct: x.direct, waits: x.waits, releaseCalls: x.releaseCalls, wonBack5: x.wonBack5, lost: x.lost,
    shotRange: x.shotRange, freshAtDecision: x.freshAtDecision, decisions: x.decisions, centroid: x.centroid })
  const clipData = entries.filter(e => e.id !== 'hand-written').map(e => {
    const k = entries.indexOf(e)
    const pair = pairs.findIndex(([a, b]) => (a === 0 && b === k) || (a === k && b === 0))
    const rows = seeds.flatMap((seed, s) => ([0, 1] as const).map(side => {
      // `side` is the entry's own side in the game.
      const j = jobs.findIndex(x => x.pair === pair && x.s === s && (pairs[pair][0] === k ? x.side === side : x.side === 1 - side))
      return { seed, side, right: lean(results[j], side), left: lean(mirrorResults[s], side) }
    }))
    return { policy: e.id, rows }
  })
  mkdirSync(resolve(here, '../../../../artifacts/rl-evals/evals-small'), { recursive: true })
  writeFileSync(resolve(here, '../../../../artifacts/rl-evals/evals-small', v.dev ? 'dev/league-clip-data.json' : 'league-clip-data.json'), JSON.stringify(clipData))
  out('league.json', { evaluation: 3, ladder: 'ladder.json', games: jobs.length + mirror.length })
} else if (command === 'leg') {
  // Experiment 07's transfer design on fresh openings, every player on the research leg limit.
  const seeds = range(first(1_125_000_000), Number(v.count ?? 200))
  const fin = byId('finisher').spec, hw = handWritten.spec
  const jobs = seeds.flatMap(seed => [{ home: fin, away: hw, seed, seconds: 60, legLimit: true }, { home: hw, away: fin, seed, seconds: 60, legLimit: true },
    { home: hw, away: hw, seed, seconds: 60, legLimit: true }])
  const r = await runGames(jobs, 'leg')
  const gd: number[] = [], goals: number[] = []
  const tot = { learned: { goals: 0, conceded: 0, shots: 0, bursts: 0, concentrated: 0 }, ordinary: { goals: 0, conceded: 0, shots: 0, bursts: 0, concentrated: 0 } }
  seeds.forEach((_, i) => {
    const [home, away, base] = r.slice(3 * i, 3 * i + 3)
    gd.push((home.score[0] - home.score[1] + away.score[1] - away.score[0]) / 2)
    goals.push((home.score[0] - base.score[0] + away.score[1] - base.score[1]) / 2)
    for (const [g, side] of [[home, 0], [away, 1]] as const) {
      const x = tot.learned, tm = g.teams[side]
      x.goals += g.score[side]; x.conceded += g.score[1 - side]; x.shots += tm.shots; x.bursts += tm.bursts; x.concentrated += tm.concentrated
    }
    for (const side of [0, 1] as const) {
      const x = tot.ordinary, tm = base.teams[side]
      x.goals += base.score[side]; x.conceded += base.score[1 - side]; x.shots += tm.shots; x.bursts += tm.bursts; x.concentrated += tm.concentrated
    }
  })
  const pack = (d: number[]) => { const s = summarize(d); return { mean: r4(s.mean), ci95: s.ci95.map(r4), boot95: s.boot95.map(r4), gained: s.gained, equal: s.equal, lost: s.lost, verdict: verdict(s) } }
  out('leg.json', { check: '07 legal-leg transfer on fresh openings', seeds: { first: seeds[0], last: seeds.at(-1), count: seeds.length },
    games: jobs.length, goalDifference: pack(gd), goalsFor: pack(goals), totals: tot,
    conversion: { learned: r4(tot.learned.goals / tot.learned.shots), ordinary: r4(tot.ordinary.goals / tot.ordinary.shots) } })
} else {
  console.error('Usage: evals.ts panel|long|league|leg [--count N]')
  process.exit(2)
}
