// Full 11v11 matches the way eleven.html plays them, with skill measures.
// Research only. From the repository root:
//   node --no-warnings research/rl/evals/eleven/play.ts run --plan <plan.json> --shard 0/4 --rows <rows-0.jsonl>
//   node --no-warnings research/rl/evals/eleven/play.ts identity --seed 1110000000 --seconds 120
//
// The match is `run11` from research/rl/core/arena.ts restated, so the skill
// collector and the kick-choice probe can watch every frame without storing
// it. The fixture is `fixture()` from the same file: the possession side at
// home attacking +x first, the opening team from the seed's lowest bit, two
// halves of 45 minutes. With the two reference plans this is `reference(seed)`,
// which the core test pins. `identity` checks this runner against `run11`.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { TICK_HZ } from '../../../../src/types.ts'
import { match } from '../../../../src/eleven/match.ts'
import { regulation } from '../../../../src/eleven/formation.ts'
import type { Tune } from '../../../../src/eleven/decisions.ts'
import { fixture, play11 } from '../../core/arena.ts'
import { collector } from '../../core/metrics.ts'
import { makeRng } from '../../core/rng.ts'
import { build, load, readSpec, type Loaded, type TeamSpec } from '../../core/spec.ts'
import { probe, skillCollector } from './skills.ts'

const brainOf = (spec: TeamSpec) => {
  const options = { ...(spec.lookAround === undefined ? {} : { lookAround: spec.lookAround }), ...spec.brain }
  return Object.keys(options).length ? options : undefined
}

// `snapshots` keeps the score, metrics, flags and skills at those match
// times (seconds), so a full match also yields its own opening.
export async function playEleven(home: TeamSpec, away: TeamSpec, seed: number, seconds?: number, snapshots: number[] = []) {
  const started = process.cpuUsage()
  const teams: [Loaded, Loaded] = [await load(home), await load(away)]
  const game = fixture(home, away, seed)
  const length = seconds ?? 2 * game.halfSeconds
  const metrics = collector(regulation), skills = skillCollector(regulation)
  const counts = skills.result().skills
  const tune = ([0, 1] as const).map((team): Tune => (support, options, { role, sign, plan }) => {
    const loaded = teams[team], brain = brainOf(loaded.spec)
    const built = loaded.factories.length || brain
      ? build(loaded, { support, options: { ...options, ...brain } },
        { env: '11v11', team, sign, pitch: regulation, explore: false, role, plan },
        makeRng(0, seed, team, role.number, sign), undefined)
      : { support, options }
    return probe(built, counts[team])
  }) as [Tune, Tune]
  const coach: [number, number] = [0, 0]
  let score: [number, number] = [0, 0]
  const at = new Map(snapshots.filter(t => t < length).map(t => [Math.round(t * TICK_HZ), t]))
  const snaps: Record<string, unknown> = {}
  for (const s of match(game, { seconds: length, tune })) {
    const direction = s.period === 1 ? game.homeDirection : game.homeDirection === 1 ? -1 : 1
    metrics.frame(s.frame, direction)
    metrics.events(s.events)
    skills.frame(s.frame, direction)
    skills.events(s.events)
    skills.settle(s.frame.tick)
    score = s.frame.score
    for (const c of s.changes) coach[c.team]++
    const t = at.get(s.frame.tick)
    if (t !== undefined) snaps[t] = structuredClone({ score, ...metrics.result(), coach, skills: skills.result().skills })
  }
  const used = process.cpuUsage(started)
  return { seed, seconds: length, labels: [home.label, away.label], score, ...metrics.result(), coach,
    ...skills.result(), snapshots: snaps, ms: Math.round((used.user + used.system) / 1000) }
}

export type Job = { key: string, condition: string, side: 'possession' | 'pressing' | 'reference', seed: number,
  seconds?: number, snapshots?: number[], home: string, away: string }

const [command, ...rest] = process.argv.slice(2)
if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? '')).href) {
  const { values: v } = parseArgs({ args: rest, options: {
    plan: { type: 'string' }, shard: { type: 'string', default: '0/1' }, rows: { type: 'string' },
    seed: { type: 'string' }, seconds: { type: 'string' } } })
  if (command === 'run') {
    const jobs = JSON.parse(readFileSync(v.plan!, 'utf8')) as Job[]
    const [k, n] = v.shard!.split('/').map(Number)
    mkdirSync(dirname(resolve(v.rows!)), { recursive: true })
    // Every rows file beside this one counts as done, so shards can be re-cut.
    const done = new Set<string>(), folder = dirname(resolve(v.rows!))
    if (existsSync(folder)) for (const name of readdirSync(folder)) if (name.endsWith('.jsonl'))
      for (const line of readFileSync(join(folder, name), 'utf8').split('\n'))
        if (line.trim()) try { done.add(JSON.parse(line).key) } catch {}
    const mine = jobs.filter((_, i) => i % n === k && !done.has(jobs[i].key))
    console.error(`shard ${k}/${n}: ${mine.length} to play, ${done.size} already done in ${folder}`)
    for (const job of mine) {
      const r = await playEleven(readSpec(job.home), readSpec(job.away), job.seed, job.seconds, job.snapshots)
      appendFileSync(v.rows!, JSON.stringify({ ...job, ...r }) + '\n')
      console.error(`${new Date().toISOString()} ${job.key} ${r.score.join('-')} ${(r.ms / 1000).toFixed(0)}s`)
    }
  } else if (command === 'identity') {
    // This runner, with the probe on both teams, against the shared arena.
    const seed = Number(v.seed ?? 1110000000), seconds = Number(v.seconds ?? 120)
    const specs: [TeamSpec, TeamSpec][] = [
      [{ label: 'a', plan: 'possession' }, { label: 'b', plan: 'intensity' }],
      [readSpec('research/rl/evals/eleven/specs/10-look-around-possession.json'), { label: 'b', plan: 'intensity' }],
      [{ label: 'a', plan: 'possession' }, readSpec('research/rl/evals/eleven/specs/02-pass-value-pressing.json')],
    ]
    for (const [home, away] of specs) {
      const mine = await playEleven(home, away, seed, seconds)
      const theirs = await play11(home, away, seed, { seconds })
      const same = JSON.stringify([mine.score, mine.metrics, mine.flags, mine.coach]) ===
        JSON.stringify([theirs.score, theirs.metrics, theirs.flags, theirs.coach])
      const direct = mine.skills.map(s => s.direct), passes = mine.skills.map(s => s.passes)
      const agree = JSON.stringify([direct, passes, mine.skills.map(s => s.shots), mine.skills.map(s => s.turnovers)]) ===
        JSON.stringify([theirs.metrics.map(m => m.direct), theirs.metrics.map(m => m.passes), theirs.metrics.map(m => m.shots),
          theirs.metrics.map(m => m.turnovers)])
      console.log(JSON.stringify({ home: home.label, away: away.label, seed, seconds, identical: same, skillsAgree: agree,
        score: mine.score, kickChoices: mine.skills.map(s => s.kickChoices) }))
      if (!same || !agree) process.exitCode = 1
    }
    // A snapshot inside a longer match equals the shorter match.
    const short = await playEleven(specs[0][0], specs[0][1], seed, seconds)
    const long = await playEleven(specs[0][0], specs[0][1], seed, seconds + 30, [seconds])
    const snap = long.snapshots[seconds] as Record<string, unknown>
    const equal = JSON.stringify([short.score, short.metrics, short.flags, short.skills]) ===
      JSON.stringify([snap.score, snap.metrics, snap.flags, snap.skills])
    console.log(JSON.stringify({ snapshotEqualsShorterMatch: equal }))
    if (!equal) process.exitCode = 1
  } else {
    console.error('Usage: play.ts run --plan <jobs.json> --shard k/n --rows <file> | identity --seed N --seconds S')
    process.exit(2)
  }
}
