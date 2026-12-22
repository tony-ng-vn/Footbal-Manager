import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { capture, reference } from './passage.ts'
import { development, seconds } from './motion.ts'
import { score } from './danger.ts'

const scorer = createHash('sha256')
for (const name of ['bench', 'danger', 'motion', 'passage']) {
  scorer.update(readFileSync(new URL('./' + name + '.ts', import.meta.url)))
}
const version = scorer.digest('hex')

// Only two public panels. No flag generates reserved final acceptance cases.
export function panel(split: string) {
  assert.ok(split === 'development' || split === 'validation', 'Use development or validation')
  const dev = split === 'development'
  const seeds = dev ? development : [9858100, 9858101, 9858102, 9858103]
  return (dev ? ['reference'] : ['compact', 'advanced']).flatMap(opponent =>
    seeds.flatMap(seed => (dev ? [1] : [1, -1]).map(direction => {
      const f = reference(seed)
      f.homeDirection = direction === 1 ? 1 : -1
      if (!dev) Object.assign(f.teams[1].plan, opponent === 'compact'
        ? { line: -3, press: .4 } : { line: 5, press: .95 })
      const key = [opponent, seed, direction].join('/')
      const input = createHash('sha256').update(JSON.stringify(f)).digest('hex')
      return { key, opponent, seed, direction, input, f }
    })))
}

export function collect(split: string) {
  const rows = panel(split).map(({ f, ...id }) => {
    const passage = capture(f)
    return { ...id, digest: passage.digest, ...score(passage) }
  })
  return { version, split, seconds, rows }
}
export type Report = ReturnType<typeof collect>
type Row = Report['rows'][number]
type Identity = Pick<Row, 'key' | 'input' | 'seed' | 'direction' | 'opponent'>
type Response = Row['responses'][number]

const assisted = (r: Response) => r.entered !== null && (r.gainMetres ?? 0) > 0
const rate = (n: number, total: number) => total ? n / total : null
function median(values: number[]) {
  if (!values.length) return null
  values.sort((a, b) => a - b)
  return (values[(values.length - 1) >> 1] + values[values.length >> 1]) / 2
}

export function summary(rows: Row[]) {
  const sum = (fn: (r: Row) => number) => rows.reduce((s, r) => s + fn(r), 0)
  const total = (fn: (r: Row) => number, denominator: (r: Row) => number) =>
    ({ count: sum(fn), windows: sum(denominator), rate: rate(sum(fn), sum(denominator)) })
  // The two directions are paired repeats of one opening, not independent seeds.
  const seeds = [...new Set(rows.map(r => r.seed))]
  const bySeed = (n: (r: Row) => number, d: (r: Row) => number) => {
    const values = seeds.map(seed => {
      const group = rows.filter(r => r.seed === seed)
      return rate(group.reduce((s, r) => s + n(r), 0), group.reduce((s, r) => s + d(r), 0))
    })
    return values.includes(null) ? null : median(values as number[])
  }
  const responses = rows.flatMap(r => r.responses)
  const statuses = (status: string) => responses.filter(r => r.status === status).length
  const chances = responses.length - statuses('already') - statuses('far')
  const time = (selected: Response[]) => ({ count: selected.length, rate: rate(selected.length, chances),
    medianSeconds: median(selected.map(r => r.seconds!)) })
  return {
    seeds: seeds.length, runs: rows.length,
    audit: total(r => r.audit.turns, r => r.audit.isolated),
    medianAudit: bySeed(r => r.audit.turns, r => r.audit.isolated),
    quiet: total(r => r.context.quiet.turns, r => r.context.quiet.windows),
    returns: total(r => r.starts.returns, r => r.starts.windows),
    medianReturns: bySeed(r => r.starts.returns, r => r.starts.windows),
    contactFlips: sum(r => r.contactFlips), losses: responses.length, chances,
    already: statuses('already'), far: statuses('far'), censored: statuses('censored'), misses: statuses('miss'),
    entry: time(responses.filter(r => r.entered !== null)), assisted: time(responses.filter(assisted))
  }
}

const groups = (report: Report) => [...new Set(report.rows.map(r => r.opponent))]
const select = (report: Report, opponent: string) => report.rows.filter(r => r.opponent === opponent)

// Only align the same event key. After trajectories diverge we can compare
// openings, but matching turnovers merely by their ordinal would be misleading.
function shared(before: Row[], after: Row[]) {
  const key = (r: Response) => [r.previous, r.winner, r.runner, r.loss, r.initial].join('/')
  const times: number[] = []
  let gained = 0, lost = 0, unmatchedBefore = 0, unmatchedAfter = 0
  before.forEach((row, i) => {
    const next = new Map(after[i].responses.map(r => [key(r), r]))
    for (const p of row.responses) {
      const q = next.get(key(p))
      if (!q) { unmatchedBefore++; continue }
      next.delete(key(p))
      if (assisted(p) && assisted(q)) times.push(q.seconds! - p.seconds!)
      else if (assisted(p)) lost++
      else if (assisted(q)) gained++
    }
    unmatchedAfter += next.size
  })
  return { bothAssisted: times.length, medianDelay: median(times), gained, lost, unmatchedBefore, unmatchedAfter }
}

export function compare(before: Report, after: Report) {
  for (const data of [before, after]) {
    assert.equal(data.version, version, 'Scorer changed')
    assert.equal(data.seconds, seconds)
    assert.equal(data.split, before.split)
    const identity = ({ key, input, seed, direction, opponent }: Identity) =>
      [key, input, seed, direction, opponent]
    assert.deepEqual(data.rows.map(identity), panel(data.split).map(identity), 'Different or missing openings')
  }
  return groups(before).map(opponent => {
    const x = select(before, opponent), y = select(after, opponent)
    const a = summary(x), b = summary(y), pairs = shared(x, y)
    const halved = (old: number | null, now: number | null) =>
      old !== null && old > 0 && now !== null && now <= old / 2
    const timely = (old: typeof a.entry, now: typeof b.entry) =>
      old.rate !== null && now.rate !== null && now.rate >= old.rate &&
      old.medianSeconds !== null && now.medianSeconds !== null && now.medianSeconds <= old.medianSeconds + .2 + 1e-9
    const checks = {
      retention: b.returns.windows >= .8 * a.returns.windows && b.chances >= .8 * a.chances,
      quiet: a.quiet.rate !== null && b.quiet.rate !== null && b.quiet.rate <= a.quiet.rate,
      commitment: halved(a.medianReturns, b.medianReturns) && b.returns.rate! < a.returns.rate!,
      entry: timely(a.entry, b.entry), assisted: timely(a.assisted, b.assisted),
      sharedResponse: pairs.medianDelay === null ? null : pairs.medianDelay <= .2 + 1e-9
    }
    return { opponent, before: a, after: b, pairs, auditHalved: halved(a.medianAudit, b.medianAudit),
      checks, passed: !Object.values(checks).includes(false) }
  })
}

if (import.meta.main) {
  const [mode, ...files] = process.argv.slice(2)
  if (mode === 'compare') {
    assert.equal(files.length, 2, 'Supply original and candidate JSON')
    const [a, b] = files.map(file => JSON.parse(readFileSync(file, 'utf8')))
    const result = compare(a, b)
    console.log(JSON.stringify(result, null, 2))
    if (result.some(group => !group.passed)) process.exitCode = 1
  } else {
    assert.equal(files.length, 0)
    const result = collect(mode)
    const summaries = Object.fromEntries(groups(result).map(group => [group, summary(select(result, group))]))
    console.log(JSON.stringify({ ...result, summaries }, null, 2))
  }
}
