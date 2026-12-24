// Paired analysis of the rows play.ts wrote, by the rules registered in EVAL.md.
// From the repository root:
//   node --no-warnings research/rl/evals/eleven/analyze.ts results   # results.json, summary.json, per-seed.json
//   node --no-warnings research/rl/evals/eleven/analyze.ts best      # apply the registered best rule, write specs
//   node --no-warnings research/rl/evals/eleven/analyze.ts clips     # clips.json by the registered rule
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { summarize, verdict, type Summary } from '../../core/stats.ts'
import type { TeamSpec } from '../../core/spec.ts'
import { conditions, make, specPath } from './specs.ts'
import { full, opening, seeds, transfer } from './jobs.ts'

const here = 'research/rl/evals/eleven'
const rowsDir = 'artifacts/rl-evals/evals-eleven/rows'
type Side = 'possession' | 'pressing'
type Row = any

export function loadRows(dir = rowsDir) {
  const rows = new Map<string, Row>()
  if (!existsSync(dir)) return rows
  for (const name of readdirSync(dir).sort()) if (name.endsWith('.jsonl'))
    for (const line of readFileSync(join(dir, name), 'utf8').split('\n')) if (line.trim()) {
      try { const r = JSON.parse(line); rows.set(r.key, r) } catch {}
    }
  return rows
}

const mean = (x: number[]) => x.length ? x.reduce((a, b) => a + b, 0) / x.length : NaN
const sum = (x: number[]) => x.reduce((a, b) => a + b, 0)

// Every measure for one team of one match (a full row or a snapshot).
export function measures(r: Row, t: 0 | 1) {
  const m = r.metrics[t], o = r.metrics[1 - t], f = r.flags[t], k = r.skills[t], ko = r.skills[1 - t]
  const minutes = r.seconds / 60
  const aim = [...k.passAimError, ...k.shotAimError]
  return {
    gd: r.score[t] - r.score[1 - t], goals: r.score[t], conceded: r.score[1 - t],
    shots: m.shots, shotsAgainst: o.shots, onTarget: k.onTarget, onTargetAgainst: ko.onTarget,
    onTargetRate: k.shots ? k.onTarget / k.shots : NaN, shotDistance: mean(k.shotDistance),
    passes: m.passes, direct: m.direct, completed: m.completed, completedLength: mean(k.completedLength),
    directLength: mean(k.directLength), turnovers: m.turnovers, recoveries: m.recoveries,
    recoveryDistance: mean(k.recoveryX), highRecoveries: k.recoveryX.filter((x: number) => x > 70).length,
    regains5: k.regains5, regainRate: m.turnovers ? k.regains5 / m.turnovers : NaN,
    possession: m.possession, territory: m.territory, finalThird: m.finalThird,
    keeperSaves: k.saves, shotsSaved: k.saved,
    aimError: mean(aim), passAimError: mean(k.passAimError), shotAimError: mean(k.shotAimError),
    matesSeen: k.kickChoices ? k.matesSeen / k.kickChoices : NaN, passOptions: k.kickChoices ? k.passOptions / k.kickChoices : NaN,
    contactBursts: f.contactBursts, burstsPerPossessionMinute: f.contactBursts / Math.max(1e-9, m.possession * minutes),
    repeatStrikes: f.repeatStrikes, concentrated: f.concentrated.length, outside: f.outside,
    coach: r.coach?.[t] ?? 0,
  }
}
export type Measures = ReturnType<typeof measures>
export const names = Object.keys(measures({ metrics: [{}, {}], flags: [{ concentrated: [] }, { concentrated: [] }],
  skills: [0, 1].map(() => ({ passAimError: [], shotAimError: [], shotDistance: [], completedLength: [], directLength: [], recoveryX: [] })),
  score: [0, 0], seconds: 60 } as Row, 0)) as (keyof Measures)[]
// Lower is better for these; every verdict is stated in the better direction.
export const lowerBetter = new Set(['shotsAgainst', 'onTargetAgainst', 'conceded', 'turnovers', 'aimError', 'passAimError',
  'shotAimError', 'contactBursts', 'burstsPerPossessionMinute', 'repeatStrikes', 'concentrated', 'outside'])

// The registered own skill measure of each condition.
export const skill: Record<string, keyof Measures> = {
  '01-evolved-plan': 'shots', '10-look-around': 'direct', '09-place-contact': 'aimError', '06-gaze': 'matesSeen',
  '02-pass-value': 'gd', '03-release-timing': 'gd', '04-press-or-cover': 'regains5', '05-offball': 'gd', '08-league-dna': 'gd',
  best: 'gd', 'best-skills': 'gd', 'shoot-more': 'gd',
}
// Stacks are built from components by stackSpec; each has a spec and a game preset per side.
export const stacks: Record<string, { label: string, files: Record<Side, string> }> = {
  best: { label: 'Best', files: { possession: 'best', pressing: 'best-pressing' } },
  'best-skills': { label: 'Best skills', files: { possession: 'best-skills', pressing: 'best-skills-pressing' } },
}
const isControl = (id: string) => !!conditions.find(c => c.id === id)?.control
const team = (side: Side) => (side === 'possession' ? 0 : 1) as 0 | 1

// Baseline and candidate measures on each seed that has both.
export function pairs(rows: Map<string, Row>, condition: string, side: Side, seconds: number) {
  const out: { seed: number, base: Measures, cand: Measures, row: Row, ref: Row }[] = []
  // An opening is a match of that length or the snapshot of a full match at that time (identical by the identity check).
  const at = (key: string, id: string) => {
    if (seconds === full) return rows.get(`${key}:${full}`)
    const whole = rows.get(`${key}:${full}`), snap = whole?.snapshots?.[seconds]
    return rows.get(`${key}:${seconds}`) ?? (snap && { ...snap, seconds, side: whole.side, condition: id,
      moments: whole.moments.map((m: any) => ({ shots: m.shots.filter((x: number[]) => x[0] <= seconds),
        direct: m.direct.filter((x: number[]) => x[0] <= seconds), recoveries: m.recoveries.filter((x: number[]) => x[0] <= seconds),
        goals: m.goals.filter((g: number) => g <= seconds) })) })
  }
  for (const seed of seeds) {
    const cand = at(`${condition}:${side}:${seed}`, condition)
    const ref = at(`reference:reference:${seed}`, 'reference')
    if (!cand || !ref) continue
    out.push({ seed, base: measures(ref, team(side)), cand: measures(cand, team(side)), row: cand, ref })
  }
  return out
}

const round = (x: number, d = 3) => Number.isFinite(x) ? +x.toFixed(d) : null
const brief = (s: Summary) => ({ n: s.n, mean: round(s.mean), ci95: s.ci95.map(x => round(x)), boot95: s.boot95.map(x => round(x)),
  gained: s.gained, equal: s.equal, lost: s.lost, verdict: verdict(s) })
// Paired summary of one measure: per seed candidate minus baseline (NaN seeds dropped).
function paired(diffs: number[]) {
  const d = diffs.filter(Number.isFinite)
  return d.length >= 2 ? summarize(d) : undefined
}
const better = (name: string, v: string) => !lowerBetter.has(name) ? v : v === 'win' ? 'loss' : v === 'loss' ? 'win' : v
// Measures with no better direction: they describe the play (a keeper with less to do, a shorter pass).
export const neutral = new Set(['keeperSaves', 'shotsSaved', 'shotDistance', 'completedLength', 'directLength', 'coach', 'passes', 'passOptions'])
const label = (name: string, v: string) => neutral.has(name) ? (v === 'win' ? 'higher' : v === 'loss' ? 'lower' : 'no clear difference')
  : better(name, v) === 'win' ? 'better' : better(name, v) === 'loss' ? 'worse' : 'no clear difference'

export function analyse(rows: Map<string, Row>, condition: string, sides: Side[], seconds: number) {
  const bySide = Object.fromEntries(sides.map(side => [side, pairs(rows, condition, side, seconds)])) as Record<Side, ReturnType<typeof pairs>>
  const block = (list: { seed: number, d: Record<string, number>, base: Record<string, number>, cand: Record<string, number> }[]) => {
    const out: Record<string, unknown> = {}
    for (const name of names) {
      const s = paired(list.map(x => x.d[name]))
      if (!s) continue
      const v = verdict(s)
      out[name] = { baseline: round(mean(list.map(x => x.base[name]).filter(Number.isFinite))),
        candidate: round(mean(list.map(x => x.cand[name]).filter(Number.isFinite))), ...brief(s), verdict: v === 'null' ? 'no clear difference' : v,
        better: label(name, v) }
    }
    return out
  }
  const result: Record<string, unknown> = {}
  const perSide: Record<string, { seed: number, d: Record<string, number>, base: Record<string, number>, cand: Record<string, number> }[]> = {}
  for (const side of sides) {
    perSide[side] = bySide[side].map(({ seed, base, cand }) => ({ seed, base, cand,
      d: Object.fromEntries(names.map(n => [n, (cand[n] as number) - (base[n] as number)])) }))
    result[side] = { n: perSide[side].length, measures: block(perSide[side]), totals: totals(bySide[side]) }
  }
  if (sides.length === 2) {
    const both = seeds.filter(seed => sides.every(side => perSide[side].some(x => x.seed === seed)))
    const pooled = both.map(seed => {
      const parts = sides.map(side => perSide[side].find(x => x.seed === seed)!)
      const avg = (key: 'd' | 'base' | 'cand') => Object.fromEntries(names.map(n => [n, mean(parts.map(p => p[key][n]))]))
      return { seed, d: avg('d'), base: avg('base'), cand: avg('cand') }
    })
    result.pooled = { n: pooled.length, measures: block(pooled) }
    perSide.pooled = pooled
  }
  return { result, perSide }
}

// Pooled totals for ratios that are noisy per seed.
function totals(list: ReturnType<typeof pairs>) {
  const t = (key: 'base' | 'cand', row: 'ref' | 'row', side: 0 | 1 | undefined = undefined) => {
    const pick = (x: typeof list[number]) => { const r = x[row]; const k = side ?? (x.row.side === 'possession' ? 0 : 1); return r.skills[k] }
    const shots = sum(list.map(x => pick(x).shots)), on = sum(list.map(x => pick(x).onTarget))
    const aims = list.flatMap(x => [...pick(x).passAimError, ...pick(x).shotAimError]).sort((a: number, b: number) => a - b)
    const shotAims = list.flatMap(x => pick(x).shotAimError).sort((a: number, b: number) => a - b)
    return { shots, onTarget: on, onTargetRate: round(shots ? on / shots : NaN), saved: sum(list.map(x => pick(x).saved)),
      goals: sum(list.map(x => x[key].goals)), conceded: sum(list.map(x => x[key].conceded)),
      medianAimError: round(aims[Math.floor(aims.length / 2)] ?? NaN, 4), medianShotAimError: round(shotAims[Math.floor(shotAims.length / 2)] ?? NaN, 4) }
  }
  return { baseline: t('base', 'ref'), candidate: t('cand', 'row') }
}

function allConditions(rows: Map<string, Row>) {
  const out: { id: string, sides: Side[], seconds: number }[] = []
  const have = (id: string, side: Side, seconds: number) => seeds.some(seed => rows.has(`${id}:${side}:${seed}:${seconds}`) ||
    rows.get(`${id}:${side}:${seed}:${full}`)?.snapshots?.[seconds])
  for (const id of [...conditions.map(c => c.id), ...Object.keys(stacks)]) for (const seconds of [full, opening]) {
    const sides = (['possession', 'pressing'] as Side[]).filter(side => have(id, side, seconds))
    if (sides.length) out.push({ id, sides, seconds })
  }
  return out
}

// The length a condition is judged and shown at: full matches when every seed of every side has one,
// else the 15-minute openings when those are complete (Amendment 2), else none yet.
export function judgedLength(rows: Map<string, Row>, id: string, sides: Side[]) {
  const complete = (seconds: number) => sides.every(side => pairs(rows, id, side, seconds).length === seeds.length)
  // The transfer conditions stay judged on their openings even after follow-up 1 completes 02's and 06's full matches.
  if (transfer.includes(id)) return complete(opening) ? opening : undefined
  return complete(full) ? full : complete(opening) ? opening : undefined
}

const registered: Record<string, string> = {
  '01-evolved-plan:possession': 'goal difference +1.0 per 90 (likely win); shots +3.5 per 90 (win)',
  '10-look-around:possession': 'goal difference +0.4 per 90 (interval including zero); direct receptions +40 per 90 (win)',
  '10-look-around:pressing': 'goal difference 0; direct receptions +12 per 90 (probably a win)',
  '09-place-contact:possession': 'goal difference 0, leaning negative; aim error down about 0.03 rad (win)',
  '09-place-contact:pressing': 'goal difference 0; aim error down about 0.03 rad (win)',
  '06-gaze:possession': 'goal difference +0.1 per 15 minutes (interval including zero); teammates seen down about 1 (loss)',
  '06-gaze:pressing': 'goal difference 0; teammates seen down (loss)',
  '02-pass-value': 'goal difference 0 per 15 minutes (no clear difference); shots up, passes collapse',
  '03-release-timing': 'goal difference 0 (no clear difference); direct receptions slightly up',
  '04-press-or-cover': 'goal difference 0; press regains 0 ± 1 per 15 minutes (no clear difference)',
  '05-offball': 'goal difference 0 (no clear difference)',
  '08-league-dna': 'goal difference a loss, about -0.3 per 15 minutes',
  'best:possession': 'goal difference +1.2 per 90, at least 01\'s gain', 'best:pressing': 'goal difference 0 to +0.3 per 90',
}

const kpiNames: [keyof Measures, string][] = [['shots', 'shots'], ['onTarget', 'shots on target'], ['shotDistance', 'shot distance (m)'],
  ['shotsAgainst', 'shots against'], ['direct', 'direct receptions'], ['completed', 'completed passes'],
  ['completedLength', 'completed pass length (m)'], ['turnovers', 'turnovers'], ['recoveries', 'ball recoveries'],
  ['recoveryDistance', 'recovery distance from own goal (m)'], ['highRecoveries', 'recoveries in the final third'],
  ['regains5', 'press regains within 5 s'], ['territory', 'territory'], ['finalThird', 'time in the final third'],
  ['possession', 'possession'], ['keeperSaves', 'saves by own keeper'], ['shotsSaved', 'own shots saved by their keeper'],
  ['aimError', 'aim error (rad)'], ['matesSeen', 'teammates seen at a kick choice'], ['contactBursts', 'contact bursts'],
  ['burstsPerPossessionMinute', 'contact bursts per minute of possession']]

export function results(rows: Map<string, Row>) {
  const out: any[] = [], summary: Record<string, unknown> = {}, perSeed: Record<string, unknown> = {}
  let games = 0, cpu = 0
  for (const r of rows.values()) { games++; cpu += r.ms / 3.6e6 }
  for (const { id, sides, seconds } of allConditions(rows)) {
    const { result, perSide } = analyse(rows, id, sides, seconds)
    const unit = seconds === full ? '90' : '15 minutes'
    summary[`${id}:${seconds}`] = result
    perSeed[`${id}:${seconds}`] = Object.fromEntries(Object.entries(perSide).map(([side, list]) =>
      [side, list.map(x => ({ seed: x.seed, gd: round(x.d.gd), [skill[id]]: round(x.d[skill[id]], 4) }))]))
    for (const side of [...sides, ...(sides.length === 2 ? ['pooled'] : [])]) {
      const block = (result as any)[side]
      const gd = block.measures.gd
      if (!gd) continue
      const own = block.measures[skill[id]]
      const kpis: Record<string, unknown> = {}
      for (const [name, label] of kpiNames) if (block.measures[name]) {
        const m = block.measures[name]
        kpis[`${label} per ${unit}`.replace(/ per (90|15 minutes)$/, ['possession', 'territory', 'finalThird', 'shotDistance',
          'completedLength', 'recoveryDistance', 'aimError', 'matesSeen', 'burstsPerPossessionMinute'].includes(name) ? '' : ` per ${unit}`)] =
          { baseline: m.baseline, candidate: m.candidate, diff: m.mean, ci95: m.ci95, boot95: m.boot95, verdict: m.better }
      }
      const c = conditions.find(x => x.id === id)
      out.push({ policy: id, preset: c?.preset ?? (stacks[id] && side !== 'pooled' ? stacks[id].files[side as Side] : id), format: '11v11', status: gd.n < seeds.length ? `partial: ${gd.n} of ${seeds.length} seeds` : 'complete',
        judged: seconds === judgedLength(rows, id, sides),
        condition: `${seconds === full ? 'full 90-minute matches' : '15-minute openings'} of the reference fixture, ` +
          (side === 'pooled' ? 'both sides pooled per seed' : side === 'possession'
            ? 'policy on the possession side (home) against the reference pressing side'
            : 'policy on the pressing side (away) against the reference possession side'),
        metric: `goal difference per ${unit}`, unit: 'matches', n: gd.n, baseline: gd.baseline, candidate: gd.candidate, diff: gd.mean,
        ci95: gd.ci95, boot95: gd.boot95, verdict: gd.verdict, gained: gd.gained, lost: gd.lost,
        ownSkill: own && { measure: skill[id], baseline: own.baseline, candidate: own.candidate, diff: own.mean, ci95: own.ci95,
          boot95: own.boot95, verdict: own.better },
        registered: registered[`${id}:${side}`] ?? registered[id] ?? '', kpis })
    }
  }
  return { file: { group: 'eleven', seedBlock: [1110000000, 1110999999], games, cpuHours: round(cpu, 2), rows: out }, summary, perSeed }
}

// The registered rule for `best` (EVAL.md). Returns the decision and writes the specs.
const groups = [['06-gaze', '10-look-around', '08-league-dna'], ['02-pass-value', '08-league-dna'], ['03-release-timing', '08-league-dna'],
  ['05-offball', '08-league-dna']]
export function decideBest(rows: Map<string, Row>) {
  const decision: any[] = []
  // Amendment 2: each component is judged at the length it was played on all 24 seeds
  // (full matches for 01, 10, 09; 15-minute openings for the transfer conditions).
  for (const { id, sides, seconds } of allConditions(rows)) {
    if (stacks[id] || isControl(id) || seconds !== judgedLength(rows, id, sides)) continue
    const { result } = analyse(rows, id, sides, seconds)
    const pooledBlock = (result as any)[sides.length === 2 ? 'pooled' : sides[0]]
    const own = pooledBlock.measures[skill[id]]
    const gdLoss = sides.some(side => (result as any)[side].measures.gd?.verdict === 'loss')
    decision.push({ id, sides, seconds, skill: skill[id], ownVerdict: own?.better, ownDiff: own?.mean,
      gdPooled: pooledBlock.measures.gd?.mean, gdPer90: pooledBlock.measures.gd?.mean * full / seconds,
      gdLossOnASide: gdLoss, qualifies: own?.better === 'better' && !gdLoss })
  }
  let keep = decision.filter(d => d.qualifies).map(d => d.id)
  const dropped: string[] = []
  for (const group of groups) {
    const inGroup = keep.filter(id => group.includes(id))
    if (inGroup.length < 2) continue
    inGroup.sort((a, b) => decision.find(d => d.id === b).gdPer90 - decision.find(d => d.id === a).gdPer90)
    for (const id of inGroup.slice(1)) { keep = keep.filter(k => k !== id); dropped.push(id) }
  }
  keep.sort()
  return { decision, keep, dropped, specs: { possession: stackSpec(keep, 'possession', 'Best'), pressing: stackSpec(keep, 'pressing', 'Best') } }
}

// The reference plan of a side plus every listed component that exists for that style, in the order given.
export function stackSpec(keep: string[], side: Side, label: string): TeamSpec {
  const spec: TeamSpec = { label: `${label} (${side})`, plan: side === 'possession' ? 'possession' : 'intensity' }
  for (const id of keep) {
    const c = conditions.find(x => x.id === id)!
    if (!c.styles.includes(side)) continue
    const { label: _l, plan: _p, modules, brain, ...rest } = make(c, side)
    Object.assign(spec, rest)
    if (brain) spec.brain = { ...spec.brain, ...brain }
    if (modules) spec.modules = [...spec.modules ?? [], ...modules]
  }
  return spec
}

// Clips by the registered rule (EVAL.md). Skill events are match times of the policy side.
type Event = { t: number, goal: boolean }
function events(row: Row, t: 0 | 1, id: string, goalsOnly = false): Event[] {
  const m = row.moments[t]
  const goals = new Set<number>(m.goals)
  const shots = m.shots.map(([time, , on, goal]: number[]) => ({ t: time, on, goal: !!goal }))
  const pick = (): Event[] => {
    if (goalsOnly) { const g = [...goals].map(time => ({ t: time, goal: true })); return g.length ? g : shots.map((x: any) => ({ t: x.t, goal: x.goal })) }
    if (id === '01-evolved-plan') return shots.map((x: any) => ({ t: x.t, goal: x.goal }))
    if (id === '10-look-around' || id === '06-gaze') return m.direct.map(([time]: number[]) => ({ t: time, goal: false }))
    if (id === '09-place-contact') return shots.filter((x: any) => x.on).map((x: any) => ({ t: x.t, goal: x.goal }))
    if (id === '04-press-or-cover') return m.recoveries.filter((x: number[]) => x[2]).map(([time]: number[]) => ({ t: time, goal: false }))
    const g = [...goals].map(time => ({ t: time, goal: true }))
    return g.length ? g : shots.map((x: any) => ({ t: x.t, goal: x.goal }))
  }
  return pick().sort((a, b) => a.t - b.t)
}
const goalNear = (row: Row, t: 0 | 1, from: number, to: number) => row.moments[t].goals.some((g: number) => g >= from && g <= to)
function densest(list: Event[], row: Row, t: 0 | 1) {
  let best: { from: number, count: number, goal: boolean } | undefined
  for (let i = 0; i < list.length; i++) {
    const from = Math.max(0, list[i].t - 1), to = from + 10
    const count = list.filter(e => e.t >= from && e.t <= to).length, goal = goalNear(row, t, from, to)
    if (!best || count > best.count || (count === best.count && goal && !best.goal)) best = { from, count, goal }
  }
  return best
}
const fmt = (x: number) => +x.toFixed(1)
const describe: Record<string, [string, string]> = {
  '01-evolved-plan': ['shots', 'The evolved plan defends higher and plays forward, so its attacks reach shooting range.'],
  '10-look-around': ['direct receptions', 'Players keep the ball at the edge of their view and refresh the teammate seen longest ago, so passes find a free man.'],
  '09-place-contact': ['shots on target', 'The striker places his contact for the swing\'s deflection, so the ball leaves along the aimed line.'],
  '06-gaze': ['direct receptions', 'The learned gaze decides where each player looks.'],
  '04-press-or-cover': ['press regains', 'After losing the ball, the first pursuer chooses between pressing and covering.'],
  '02-pass-value': ['goals', 'A learned correction to the value of each pass and shot option.'],
  '03-release-timing': ['goals', 'A learned choice between kicking now and waiting a moment.'],
  '05-offball': ['goals', 'A learned offset to where players without the ball stand.'],
  '08-league-dna': ['goals', 'The 3v3 league champion\'s on-ball numbers: shoot early, pass less.'],
  best: ['goals', 'The registered stack of every component that carried its skill into the game.'],
}
export function clips(rows: Map<string, Row>) {
  const out: any[] = []
  for (const { id, sides, seconds } of allConditions(rows)) {
    if (isControl(id) || seconds !== judgedLength(rows, id, sides)) continue // clips only from complete conditions, at the judged length
    const { result } = analyse(rows, id, sides, seconds)
    for (const side of sides) {
      const block = (result as any)[side].measures, own = block[skill[id]], gd = block.gd
      if (!(gd?.better === 'better' || own?.better === 'better')) continue
      const t = team(side), list = pairs(rows, id, side, seconds)
      if (list.length < seeds.length) continue // clips only from complete conditions
      // A win on goal difference alone is shown by goals: rank by goal difference, events are goals.
      const measure = own?.better === 'better' ? skill[id] : 'gd', goalsOnly = measure === 'gd'
      const sign = lowerBetter.has(measure) ? -1 : 1
      const gain = (x: typeof list[number]) => sign * ((x.cand[measure] as number) - (x.base[measure] as number))
      const ranked = list.filter(x => Number.isFinite(gain(x))).sort((a, b) => gain(b) - gain(a) ||
        (b.cand.gd - b.base.gd) - (a.cand.gd - a.base.gd) || a.seed - b.seed)
      const c = conditions.find(x => x.id === id), name = c?.preset ?? id, label = c?.label ?? stacks[id].label
      const preset = stacks[id] ? stacks[id].files[side as Side] : name
      const spec = stacks[id] ? `${here}/specs/${stacks[id].files[side as Side]}.json` : specPath(id, side as Side)
      const ref = { possession: `${here}/specs/reference-possession.json`, pressing: `${here}/specs/reference-pressing.json` }
      const left = { label: 'Hand-written', home: 'hand-written', away: 'hand-written', homeSpec: ref.possession, awaySpec: ref.pressing }
      const right = side === 'possession'
        ? { label, home: preset, away: 'hand-written', homeSpec: spec, awaySpec: ref.pressing }
        : { label, home: 'hand-written', away: preset, homeSpec: ref.possession, awaySpec: spec }
      const [noun0, caption] = describe[id] ?? ['goals', `${label} on the ${side} side.`]
      const noun = goalsOnly ? 'goals' : noun0
      const refFull = (seed: number) => rows.get(`reference:reference:${seed}:${full}`)
      const entry = (kind: string, seed: number, from0: number, to0: number, key: number, rule: string, metric: string) => {
        // A window never crosses half time (2700 s): it is moved to the half its key event is in.
        const half = full / 2, [from, to] = from0 < half && to0 > half ? (key < half ? [half - (to0 - from0), half] : [half, half + (to0 - from0)]) : [from0, to0]
        return {
        id: `eleven-${name}-${side}-${kind}`, format: '11v11', seed, fromSeconds: fmt(from), toSeconds: fmt(to),
        slowmo: `${fmt(Math.max(from, key - 1))}-${fmt(Math.min(to, key + 2))}@0.5`, camera: 'Broadcast', left, right,
        title: `${label} (${side} side): ${kind === 'failure' ? 'a goal conceded' : noun}`,
        caption: kind === 'failure' ? `Where ${label.toLowerCase()} does worse: the goal conceded on its worst seed.` : caption,
        selection: kind, rule, metric, policy: id, side, seconds,
        viewer: { left: `eleven.html?seed=${seed}&tick=${Math.round(from * 20)}`,
          right: `eleven.html?seed=${seed}&home=${right.home}&away=${right.away}&tick=${Math.round(from * 20)}` } }
      }
      const g = (x: number) => measure === 'aimError' ? `${(x * 1000).toFixed(0)} mrad` : measure === 'matesSeen' ? x.toFixed(2) : fmt(x)
      const word = (k: number) => k === 1 ? noun.replace(/^shots/, 'shot').replace(/receptions$/, 'reception')
        .replace(/regains$/, 'regain').replace(/^goals$/, 'goal') : noun
      // A goals clip on a seed where the policy side scored none shows its shots; both halves then count shots.
      const asShots = (row: Row) => goalsOnly && !row.moments[t].goals.length
      const count = (row: Row | undefined, from: number, to: number, shots = false) => !row ? NaN : shots
        ? row.moments[t].shots.filter((x: number[]) => x[0] >= from && x[0] <= to).length
        : events(row, t, id, goalsOnly).filter(e => e.t >= from && e.t <= to).length
      const unit = (k: number, shots: boolean) => shots ? (k === 1 ? 'shot' : 'shots') : word(k)
      // best-case
      for (const x of ranked) {
        const ev = events(x.row, t, id, goalsOnly).filter(e => e.t <= seconds - 10)
        if (!ev.length) continue
        const w = densest(ev, x.row, t)!, inside = ev.filter(e => e.t >= w.from && e.t <= w.from + 10)
        const key = (inside.find(e => e.goal) ?? inside[inside.length - 1]).t
        out.push(entry('best-case', x.seed, w.from, w.from + 10, key,
          `largest paired gain in ${measure} on the eval seeds (${ranked.indexOf(x) ? 'first seed in that ranking with a ' + noun.replace(/s$/, '') : 'rank 1'}); densest 10 s of the policy side's ${noun} in that match`,
          `seed gain ${g(gain(x) * sign)} ${measure} (goal difference ${x.cand.gd - x.base.gd >= 0 ? '+' : ''}${x.cand.gd - x.base.gd}); ${w.count} ${unit(w.count, asShots(x.row))} in this window against ${count(refFull(x.seed), w.from, w.from + 10, asShots(x.row))} for the hand-written side in the same window`))
        break
      }
      // typical: lower median seed, median-in-time event
      const ascending = [...ranked].reverse()
      for (let k = Math.floor((ascending.length - 1) / 2); k < ascending.length; k++) {
        const x = ascending[k], ev = events(x.row, t, id, goalsOnly).filter(e => e.t >= 5 && e.t <= seconds - 5)
        if (!ev.length) continue
        const mid = ev[Math.floor((ev.length - 1) / 2)].t
        out.push(entry('typical', x.seed, mid - 5, mid + 5, mid,
          `median paired gain in ${measure} (lower median of ${ascending.length}${k > Math.floor((ascending.length - 1) / 2) ? ', next seed up with an event' : ''}); 10 s centred on the policy side's median-in-time ${noun.replace(/s$/, '')}`,
          `seed gain ${g(gain(x) * sign)} ${measure} (goal difference ${x.cand.gd - x.base.gd >= 0 ? '+' : ''}${x.cand.gd - x.base.gd}); ${count(x.row, mid - 5, mid + 5, asShots(x.row))} ${unit(count(x.row, mid - 5, mid + 5, asShots(x.row)), asShots(x.row))} in this window against ${count(refFull(x.seed), mid - 5, mid + 5, asShots(x.row))} for the hand-written side`))
        break
      }
      // failure: lowest paired goal difference, first goal conceded
      const worst = [...list].sort((a, b) => (a.cand.gd - a.base.gd) - (b.cand.gd - b.base.gd) || a.seed - b.seed)[0]
      const conceded = worst && worst.row.moments[1 - t].goals.find((g: number) => g >= 8)
      if (worst && worst.cand.gd - worst.base.gd < 0 && conceded !== undefined)
        out.push(entry('failure', worst.seed, conceded - 8, conceded + 2, conceded,
          'lowest paired goal difference on the eval seeds; 8 s before to 2 s after the first goal the policy side concedes',
          `goal difference ${worst.cand.gd - worst.base.gd} against the hand-written side on this seed (${worst.cand.goals}-${worst.cand.conceded} against ${worst.base.goals}-${worst.base.conceded})`))
    }
  }
  return out
}

// The stack against one of its components on the same seeds and side: stack minus component.
export function versus(rows: Map<string, Row>, a: string, b: string, side: Side) {
  // At the longest length both arms have on every seed: full matches, else 15-minute openings (snapshots of full matches count).
  const both = (s: number) => [a, b].every(id => pairs(rows, id, side, s).length === seeds.length)
  const seconds = both(full) ? full : both(opening) ? opening : full
  const A = new Map(pairs(rows, a, side, seconds).map(x => [x.seed, x.cand]))
  const list = pairs(rows, b, side, seconds).filter(x => A.has(x.seed))
  const out: Record<string, unknown> = { n: list.length, seconds }
  for (const name of ['gd', 'goals', 'conceded', 'shots', 'shotsAgainst', 'direct', 'aimError', 'regains5', 'territory', 'possession'] as const) {
    const s = paired(list.map(x => (A.get(x.seed)![name] as number) - (x.cand[name] as number)))
    if (s) out[name] = { [a]: round(mean(list.map(x => A.get(x.seed)![name] as number))), [b]: round(mean(list.map(x => x.cand[name] as number))),
      ...brief(s), better: better(name, verdict(s)) === 'win' ? `${a} better` : better(name, verdict(s)) === 'loss' ? `${b} better` : 'no clear difference' }
  }
  return out
}

const [command] = process.argv.slice(2)
if (command === 'results') {
  const { file, summary, perSeed } = results(loadRows())
  writeFileSync(join(here, 'results.json'), JSON.stringify(file, null, 1) + '\n')
  const rows = loadRows()
  if (existsSync(join(here, 'best-decision.json'))) {
    const { keep } = JSON.parse(readFileSync(join(here, 'best-decision.json'), 'utf8'))
    const vs: Record<string, unknown> = {}
    for (const id of keep) for (const side of conditions.find(c => c.id === id)!.styles)
      vs[`${id}:${side}`] = versus(rows, 'best', id, side)
    summary['best-vs-components'] = vs
  }
  // Follow-up 1 (EVAL.md): the shoot-more control and the skills-only stack.
  const fu: Record<string, unknown> = {}
  for (const side of ['possession', 'pressing'] as Side[]) {
    for (const [a, b] of [['02-pass-value', 'shoot-more'], ['06-gaze', 'shoot-more'], ['best', 'shoot-more'], ['best', 'best-skills'],
      ['best-skills', '10-look-around'], ['best-skills', 'shoot-more']])
      if (pairs(rows, a, side, opening).length && pairs(rows, b, side, opening).length) fu[`${a} minus ${b}:${side}`] = versus(rows, a, b, side)
    if (side === 'possession' && pairs(rows, 'best-skills', side, full).length) fu[`best-skills minus 01-evolved-plan:${side}`] = versus(rows, 'best-skills', '01-evolved-plan', side)
  }
  summary.followup = fu
  writeFileSync(join(here, 'summary.json'), JSON.stringify(summary) + '\n')
  writeFileSync(join(here, 'per-seed.json'), JSON.stringify(perSeed) + '\n')
  for (const r of file.rows) console.log(`${r.policy.padEnd(18)} ${r.condition.startsWith('full') ? 'full' : '15m '} ${r.condition.includes('pooled') ? 'pooled    ' : r.condition.includes('policy on the possession side') ? 'possession' : 'pressing  '} n=${r.n} gd ${r.baseline}→${r.candidate} diff ${r.diff} [${r.ci95}] ${r.verdict}` +
    (r.ownSkill ? ` | ${r.ownSkill.measure} ${r.ownSkill.baseline}→${r.ownSkill.candidate} diff ${r.ownSkill.diff} [${r.ownSkill.ci95}] ${r.ownSkill.verdict}` : ''))
} else if (command === 'best') {
  const best = decideBest(loadRows())
  writeFileSync(join(here, 'best-decision.json'), JSON.stringify({ decision: best.decision, keep: best.keep, dropped: best.dropped }, null, 1) + '\n')
  if (process.argv.includes('--write')) {
    writeFileSync(join(here, 'specs/best.json'), JSON.stringify(best.specs.possession) + '\n')
    writeFileSync(join(here, 'specs/best-pressing.json'), JSON.stringify(best.specs.pressing) + '\n')
  }
  console.log(JSON.stringify({ decision: best.decision, keep: best.keep, dropped: best.dropped }, null, 1))
} else if (command === 'best-skills') {
  // Follow-up 1: the components best kept, without 02, stacked by the same rule.
  const { keep } = JSON.parse(readFileSync(join(here, 'best-decision.json'), 'utf8')) as { keep: string[] }
  const skills = keep.filter(id => id !== '02-pass-value')
  for (const side of ['possession', 'pressing'] as Side[])
    writeFileSync(join(here, `specs/${stacks['best-skills'].files[side]}.json`), JSON.stringify(stackSpec(skills, side, 'Best skills')) + '\n')
  console.log('best-skills from', skills.join(', '))
} else if (command === 'clips') {
  const list = clips(loadRows())
  writeFileSync(join(here, 'clips.json'), JSON.stringify(list, null, 1) + '\n')
  for (const c of list) console.log(c.id, c.seed, c.fromSeconds, c.toSeconds, c.metric)
} else if (command) {
  console.error('Usage: analyze.ts results | best [--write] | best-skills | clips')
  process.exit(2)
}
export { specPath }
