// Command line for the shared RL tools. Run from the repository root:
//   node research/rl/core/cli.ts <play|paired|ladder|record|bench|seeds> [options]
// See research/rl/README.md for worked examples.
import { parseArgs } from 'node:util'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { play } from './arena.ts'
import { ladder, type Entry } from './ladder.ts'
import { paired } from './paired.ts'
import { panel11, panel3 } from './plans.ts'
import { defaultWorkers, runJobs } from './pool.ts'
import { record, recordClips, save, type RecordRequest } from './record.ts'
import { experiments, range, seeds as owned, type Experiment, type Split } from './seeds.ts'
import { readSpec, specArg, type Env, type TeamSpec } from './spec.ts'

const [command, ...rest] = process.argv.slice(2)
const { values: v } = parseArgs({ args: rest, allowPositionals: false, options: {
  env: { type: 'string', default: '3v3' }, home: { type: 'string' }, away: { type: 'string' },
  candidate: { type: 'string' }, baseline: { type: 'string' }, opponents: { type: 'string' },
  seed: { type: 'string' }, seeds: { type: 'string' }, first: { type: 'string' }, count: { type: 'string' },
  experiment: { type: 'string' }, split: { type: 'string' }, offset: { type: 'string' },
  seconds: { type: 'string' }, half: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' },
  out: { type: 'string' }, config: { type: 'string' }, media: { type: 'string' }, workers: { type: 'string' },
  'head-to-head': { type: 'boolean' }, 'no-cache': { type: 'boolean' }, sample: { type: 'boolean' }, audit: { type: 'boolean' },
  gaze: { type: 'boolean' }, fixtures: { type: 'boolean' },
} })

if (v.fixtures && command !== 'paired') throw new RangeError('--fixtures requires paired')
const env = v.env as Env
if (env !== '3v3' && env !== '11v11') throw new RangeError('--env must be 3v3 or 11v11')
const number = (text: string | undefined, name: string) => {
  if (text === undefined) return undefined
  const n = Number(text)
  if (!Number.isFinite(n)) throw new RangeError(`--${name} must be a number`)
  return n
}
const workers = number(v.workers, 'workers') ?? defaultWorkers()
const seconds = number(v.seconds, 'seconds'), halfSeconds = number(v.half, 'half')

function seedList(config?: { seeds?: number[] | { experiment: Experiment, split: Split, count: number, offset?: number } }) {
  if (Array.isArray(config?.seeds)) return config.seeds
  if (config?.seeds) return owned(config.seeds.experiment, config.seeds.split, config.seeds.count, config.seeds.offset)
  if (v.seeds !== undefined) {
    if (v.seeds.split(',').some(token => !token.trim())) throw new RangeError('Empty seed in --seeds')
    return v.seeds.split(',').map(Number)
  }
  const count = number(v.count, 'count')
  if (v.experiment && v.split && count) return owned(v.experiment as Experiment, v.split as Split, count, number(v.offset, 'offset') ?? 0)
  const first = number(v.first, 'first')
  if (first !== undefined && count && Number.isSafeInteger(count) && count > 0) return Array.from({ length: count }, (_, i) => first + i)
  throw new RangeError('Give --seeds a,b,c or --first N --count M or --experiment ID --split NAME --count M')
}

function opponents(text: string | undefined): TeamSpec[] {
  const panel = env === '3v3' ? panel3 : panel11
  if (!text || text === 'heldout') return panel.heldOut
  if (text === 'none') return []
  if (text === 'familiar') return env === '3v3' ? panel3.familiar : [panel11.possession, panel11.intensity]
  if (text === 'all') return env === '3v3' ? [...panel3.familiar, ...panel3.heldOut] : [panel11.possession, panel11.intensity, ...panel11.heldOut]
  return text.split(',').map(path => readSpec(path))
}

function emit(data: unknown) {
  const text = JSON.stringify(data, null, 1)
  if (v.out) {
    mkdirSync(dirname(resolve(v.out)), { recursive: true })
    writeFileSync(v.out, text + '\n')
    console.error('wrote ' + v.out)
  } else console.log(text)
}

const progress = (label: string) => {
  let last = 0
  return (done: number, total: number) => {
    const now = Date.now()
    if (done === total || now - last > 5000) { last = now; console.error(`${label} ${done}/${total}`) }
  }
}
const need = (text: string | undefined, name: string) => {
  if (!text) throw new RangeError(`--${name} is required`)
  return text
}
const defaultSpec: TeamSpec = env === '3v3' ? panel3.baseline : panel11.possession

if (command === 'play') {
  const result = await play(env, v.home ? specArg(v.home) : defaultSpec, v.away ? specArg(v.away) : (env === '3v3' ? defaultSpec : panel11.intensity),
    number(need(v.seed, 'seed'), 'seed')!, { seconds, halfSeconds, audit: v.audit })
  emit(result)
} else if (command === 'paired') {
  const result = await paired({ env, candidate: specArg(need(v.candidate, 'candidate')),
    baseline: v.baseline ? specArg(v.baseline) : defaultSpec, opponents: opponents(v.opponents), seeds: seedList(),
    seconds, halfSeconds, fixtures: v.fixtures, headToHead: v['head-to-head'], workers, cache: !v['no-cache'], progress: progress('paired') })
  emit(result)
} else if (command === 'ladder') {
  // The config holds experiment, title, env, entries [{ id, label, kind, step, spec: "file.json" | {...} }] and seeds.
  const path = need(v.config, 'config'), config = JSON.parse(readFileSync(path, 'utf8'))
  const entries: Entry[] = config.entries.map((e: Entry & { spec: TeamSpec | string }) => typeof e.spec === 'string'
    ? { ...e, specPath: e.spec, spec: readSpec(e.spec, dirname(resolve(path))) } : e)
  emit(await ladder({ ...config, entries, seeds: seedList(config), seconds: config.seconds ?? seconds,
    halfSeconds: config.halfSeconds ?? halfSeconds, sample: config.sample ?? v.sample, workers, cache: !v['no-cache'],
    progress: progress('ladder') }))
} else if (command === 'record') {
  if (v.media) {
    // Only a partial resume supplies a list in this call's scratch directory.
    // A standalone record --media still records the entire manifest.
    const dir = dirname(resolve(v.media)), manifest = JSON.parse(readFileSync(v.media, 'utf8'))
    const out = need(v.out, 'out')
    const list = process.env.FM_RL_RECORD_LIST
    const wanted = list && dirname(list) === out
      ? new Set((JSON.parse(readFileSync(list, 'utf8')) as string[]).map(name => join(out, name))) : undefined
    const outputs: { file: string, request: RecordRequest }[] = []
    for (const clip of manifest.clips) {
      for (const half of ['left', 'right'] as const) {
        const part = clip[half]
        if (!part) continue
        const file = join(out, `${clip.id}.${half}.json.gz`)
        const skip = wanted && !wanted.has(file)
        if (skip && (part.recording || part.replay)) continue
        // Keep reporting invalid match specs even when a recording exists.
        const home = readSpec(part.home, dir), away = readSpec(part.away, dir)
        if (skip) continue
        outputs.push({ file, request: {
          env: clip.env, home, away, seed: clip.seed,
          from: clip.from, to: clip.to, experiment: manifest.experiment, sample: manifest.sample,
          halfSeconds: clip.halfSeconds, label: part.label, caption: clip.caption, focus: clip.focus, gaze: clip.gaze,
        } })
      }
    }
    await recordClips(outputs, (file, replay) => {
      save(file, replay)
      console.error(`wrote ${file} (${replay.frames.length} frames, ${replay.meta.label})`)
    })
  } else {
    const replay = await record({ env, home: v.home ? specArg(v.home) : defaultSpec,
      away: v.away ? specArg(v.away) : (env === '3v3' ? defaultSpec : panel11.intensity), seed: number(need(v.seed, 'seed'), 'seed')!,
      from: number(v.from, 'from') ?? 0, to: number(need(v.to, 'to'), 'to')!, experiment: v.experiment, sample: v.sample, halfSeconds,
      gaze: v.gaze })
    save(need(v.out, 'out'), replay)
    console.error(`wrote ${v.out} (${replay.frames.length} frames)`)
  }
} else if (command === 'bench') {
  // Throughput of plain matches on this machine with the chosen workers.
  const count = number(v.count, 'count') ?? (env === '3v3' ? 24 * workers : 2 * workers)
  const length = seconds ?? (env === '3v3' ? 60 : 300)
  const list = owned('00-smoke', 'train', count, 5000)
  const started = performance.now()
  const results = await runJobs(list.map(seed => ({ env, seed, seconds: length, halfSeconds,
    home: defaultSpec, away: env === '3v3' ? defaultSpec : panel11.intensity })), { workers })
  const wall = (performance.now() - started) / 1000, cpu = results.reduce((a, r) => a + r.ms, 0) / 1000
  emit({ env, workers, games: count, secondsEach: length, wallSeconds: +wall.toFixed(2),
    gamesPerSecond: +(count / wall).toFixed(2), gamesPerSecondPerWorker: +(count / cpu).toFixed(2),
    xRealtimeTotal: +(count * length / wall).toFixed(1), xRealtimePerWorker: +(count * length / cpu).toFixed(1) })
} else if (command === 'seeds') {
  if (v.experiment && v.split && v.count) emit(owned(v.experiment as Experiment, v.split as Split, Number(v.count), number(v.offset, 'offset') ?? 0))
  else emit(Object.fromEntries([...experiments, 'showcase' as const].map(e =>
    [e, Object.fromEntries((['train', 'selection', 'validation', 'final', 'demo'] as Split[]).map(s => [s, range(e, s)]))])))
} else {
  console.error('Usage: node research/rl/core/cli.ts <play|paired|ladder|record|bench|seeds> [options]. See research/rl/README.md')
  process.exit(2)
}
