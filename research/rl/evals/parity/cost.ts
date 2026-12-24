// What a learned team costs at run time. Each 11v11 preset plays both sides
// (22 learned players, the worst case) on a fresh seed, with every player's
// decision timed through the match's own `wrap` hook. The hand-written team is
// timed the same way, so a preset's cost is its time per decision minus that.
// Also: simulated seconds per wall second for the whole match (the worker must
// stay above 1 to play live), and the same for a 3v3 minute.
//   node research/rl/evals/parity/cost.ts [--seconds 60] [--rounds 3] [--out research/rl/evals/parity/cost.json]
import { writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { parseArgs } from 'node:util'
import { match, reference } from '../../../../src/eleven/match.ts'
import type { Tune } from '../../../../src/eleven/decisions.ts'
import { learnedOptions, withLearned } from '../../../../src/learned/eleven.ts'
import { watchLearned } from '../../../../src/learned/small.ts'
import { check, type Descriptor, type Format } from '../../../../src/learned/types.ts'
import { forward, type Mlp } from '../../../../src/learned/mlp.ts'
import { presetNames, readPreset } from './presets.ts'

const { values: v } = parseArgs({ options: {
  seconds: { type: 'string', default: '60' }, seed: { type: 'string', default: '1160000400' }, rounds: { type: 'string', default: '3' },
  out: { type: 'string' },
} })
const seconds = Number(v.seconds), seed = Number(v.seed)
type Clock = { ms: number, calls: number }

// Time every decision without changing it.
const timed = (tune: Tune | undefined, clock: Clock): Tune => (support, options, player) => {
  const built = tune ? tune(support, options, player) : { support, options }
  const inner = built.wrap
  return { ...built, wrap: decide => {
    const d = inner ? inner(decide) : decide
    return ((...args: Parameters<typeof d>) => {
      const started = performance.now()
      const out = d(...args)
      clock.ms += performance.now() - started
      clock.calls++
      return out
    }) as typeof d
  } }
}

function eleven(d: Descriptor | undefined) {
  const fixture = withLearned({ ...reference(seed), halfSeconds: seconds / 2 }, [d, d])
  const tune = learnedOptions(fixture.learned).tune
  const clock: Clock = { ms: 0, calls: 0 }
  const started = performance.now()
  for (const _ of match(fixture, { tune: [timed(tune?.[0], clock), timed(tune?.[1], clock)] })) { /* play */ }
  const wall = performance.now() - started
  return { usPerDecision: 1000 * clock.ms / clock.calls, decisionsPerSecond: clock.calls / seconds,
    decideShare: clock.ms / wall, speed: seconds / (wall / 1000) }
}
function small(d: Descriptor | undefined) {
  const started = performance.now()
  watchLearned(seed, 60, [d, d])
  return { speed: 60 / ((performance.now() - started) / 1000) }
}
const stack = (format: Format, names: string[], extra: Partial<Descriptor>) =>
  check({ name: 'stack', label: 'Stack', ...extra, modules: names.flatMap(n => readPreset(format, n)!.modules!) }, format)
const everything11 = stack('11v11', ['pass-value', 'release-timing', 'press-or-cover', 'offball', 'gaze', 'league-dna', 'finisher'],
  { brain: { lookAround: true, placeContact: true } })
const everything3 = stack('3v3', ['league-champion', 'pass-value', 'release-timing', 'press-or-cover', 'offball', 'gaze', 'finisher'],
  { brain: { lookAround: true } })

// The machine's load drifts, so every configuration plays `rounds` times, interleaved, and keeps its best round.
const rounds = Number(v.rounds)
const configs: [string, Descriptor | undefined][] = [['hand-written', undefined],
  ...presetNames('11v11').map(n => [n, readPreset('11v11', n)] as [string, Descriptor | undefined]), ['stack of every module', everything11]]
const runs = new Map<string, ReturnType<typeof eleven>[]>()
for (let r = 0; r < rounds; r++) for (const [name, d] of configs) {
  const run = eleven(d)
  runs.set(name, [...runs.get(name) ?? [], run])
  console.log(`round ${r + 1} 11v11 ${name.padEnd(22)} ${run.usPerDecision.toFixed(1)} us/decision ${run.speed.toFixed(1)}x real time load ${loadavg()[0].toFixed(1)}`)
}
const best = (name: string) => {
  const list = runs.get(name)!
  return { usPerDecision: Math.min(...list.map(r => r.usPerDecision)), speed: Math.max(...list.map(r => r.speed)),
    decisionsPerSecond: list[0].decisionsPerSecond, decideShare: Math.min(...list.map(r => r.decideShare)) }
}
const base = best('hand-written')
const rows: Record<string, unknown>[] = configs.map(([name]) => {
  const b = best(name)
  return { format: '11v11', preset: name, ...b, overheadUs: b.usPerDecision - base.usPerDecision, rounds: runs.get(name)!.map(r => +r.usPerDecision.toFixed(1)) }
})
for (const [name, d] of [['hand-written', undefined], ['stack of every module', everything3]] as const) {
  const speed = Math.max(...Array.from({ length: rounds }, () => small(d).speed))
  rows.push({ format: '3v3', preset: name, speed })
}

// The networks alone: microseconds per evaluation of each frozen network, with the portable tanh.
const nets: [string, Mlp][] = []
for (const name of ['pass-value', 'release-timing', 'press-or-cover', 'offball', 'gaze', 'finisher']) {
  const params = readPreset('11v11', name)!.modules![0].params as { net?: Mlp, nets?: Mlp[] }
  nets.push([name, params.net ?? params.nets![0]])
}
const networks = nets.map(([name, net]) => {
  const width = net.layers[0].w[0].length, inputs = Array.from({ length: 64 }, (_, i) => Array.from({ length: width }, (_, j) => Math.sin(i * 7 + j)))
  let sink = 0, n = 0
  const started = performance.now()
  while (performance.now() - started < 300) for (const x of inputs) { sink += forward(net, x)[0]; n++ }
  return { module: name, shape: [width, ...net.layers.map(l => l.b.length)].join('-'), usPerEvaluation: 1000 * (performance.now() - started) / n, sink }
})
for (const r of rows) console.log(r)
for (const r of networks) console.log(r)
if (v.out) writeFileSync(v.out, JSON.stringify({ seed, seconds, rounds, node: process.version, load: loadavg()[0], rows,
  networks: networks.map(({ sink: _, ...r }) => r) }, null, 1) + '\n')
