// Cost of each frozen policy in Node: time per learned decision, weights
// size and the overhead per simulated minute. Every timed game is also
// checked against an untimed run of the same spec and seed, so the timing
// wrapper cannot have changed what happened.
// Research only. Run from the repository root:
//   node research/rl/evals/audit/perf.ts [--n3 8] [--n11 1] [--seconds11 120] [--out file]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { TICK_HZ } from '../../../../src/types.ts'
import { play } from '../../core/arena.ts'
import { forward, type Mlp } from '../../core/mlp.ts'
import { forward as gameForward } from '../../../../src/learned/mlp.ts'
import { readSpec, type Env, type TeamSpec } from '../../core/spec.ts'
import { clocks, reset } from './timed.ts'

const { values: v } = parseArgs({ options: {
  n3: { type: 'string', default: '8' }, n11: { type: 'string', default: '1' }, seconds11: { type: 'string', default: '120' },
  out: { type: 'string' },
} })
// Audit seed sub-block: performance uses these offsets.
const SEED3 = 1_140_300_000, SEED11 = 1_140_310_000
const X = 'research/rl/experiments/'

const policies: { id: string, env: Env, spec: string, baseline: TeamSpec }[] = [
  { id: '02 pass value', env: '3v3', spec: X + '02-pass-choice-value/specs/final.json', baseline: { label: 'hand-written' } },
  { id: '03 release timing', env: '3v3', spec: X + '03-release-timing-ppo/specs/final.json', baseline: { label: 'hand-written' } },
  { id: '04 press or cover', env: '3v3', spec: X + '04-press-or-cover/specs/final.json', baseline: { label: 'hand-written' } },
  { id: '05 off-ball', env: '3v3', spec: X + '05-offball-mappo/specs/final.json', baseline: { label: 'hand-written' } },
  { id: '06 learned gaze', env: '3v3', spec: X + '06-learned-gaze/specs/final.json', baseline: { label: 'hand-written' } },
  { id: '08 league champion', env: '3v3', spec: X + '08-selfplay-league/specs/final.json', baseline: { label: 'hand-written' } },
  { id: '03 release timing', env: '11v11', spec: X + '03-release-timing-ppo/specs/final-11v11.json', baseline: { label: 'possession', plan: 'possession' } },
  { id: '04 press or cover', env: '11v11', spec: X + '04-press-or-cover/specs/final-11v11.json', baseline: { label: 'possession', plan: 'possession' } },
  { id: '05 off-ball', env: '11v11', spec: X + '05-offball-mappo/specs/transfer-11v11.json', baseline: { label: 'possession', plan: 'possession' } },
  { id: '06 learned gaze', env: '11v11', spec: X + '06-learned-gaze/specs/final11.json', baseline: { label: 'possession', plan: 'possession' } },
  { id: '08 league DNA', env: '11v11', spec: X + '08-selfplay-league/specs/transfer-11v11.json', baseline: { label: 'possession', plan: 'possession' } },
]

const timed = (s: TeamSpec): TeamSpec => ({ ...s, label: s.label + ' (timed)', modules: (s.modules ?? []).map(m =>
  ({ hook: m.hook, module: 'research/rl/evals/audit/timed.ts', params: { module: m.module, params: m.params } })) })

function nets(x: unknown, out: Mlp[] = []): Mlp[] {
  if (x && typeof x === 'object') {
    if (Array.isArray((x as Mlp).layers) && (x as Mlp).layers.every(l => Array.isArray(l.w))) out.push(x as Mlp)
    else for (const y of Object.values(x)) nets(y, out)
  }
  return out
}
const count = (n: Mlp) => n.layers.reduce((a, l) => a + l.b.length + l.w.reduce((s, r) => s + r.length, 0), 0)
// One network evaluation on a fixed input, many times: microseconds each, the
// fastest of five batches because the machine is shared. `run` is the research
// forward or the game's own (src/learned, portable tanh for browser parity).
function bench(n: Mlp, run: (n: Mlp, x: number[]) => number[] = forward) {
  const input = Array.from({ length: n.layers[0].w[0].length }, (_, i) => Math.sin(i + 1))
  let sink = 0, best = Infinity
  for (let i = 0; i < 20000; i++) sink += run(n, input)[0]
  for (let batch = 0; batch < 5; batch++) {
    const reps = 40000, started = performance.now()
    for (let i = 0; i < reps; i++) sink += run(n, input)[0]
    best = Math.min(best, (performance.now() - started) * 1000 / reps)
  }
  return { us: best, sink }
}
// Do the research and game forwards give the same bits on varied inputs?
function agree(n: Mlp) {
  const width = n.layers[0].w[0].length
  for (let k = 0; k < 2000; k++) {
    const x = Array.from({ length: width }, (_, i) => 2.5 * Math.sin(k * 7.13 + i * 1.37))
    const a = forward(n, x), b = gameForward(n, x)
    if (a.some((y, i) => !Object.is(y, b[i]))) return false
  }
  return true
}
const same = (a: Awaited<ReturnType<typeof play>>, b: Awaited<ReturnType<typeof play>>) =>
  JSON.stringify([a.score, a.metrics, a.flags]) === JSON.stringify([b.score, b.metrics, b.flags])

async function measure(p: typeof policies[number], n: number, seconds: number) {
  const spec = readSpec(p.spec), opponent = p.env === '3v3' ? { label: 'hand-written opponent' } : { label: 'intensity', plan: 'intensity' }
  const first = p.env === '3v3' ? SEED3 : SEED11
  const list = nets(spec.modules?.map(m => m.params))
  const weights = { parameters: list.reduce((a, x) => a + count(x), 0), bytes: Buffer.byteLength(JSON.stringify(spec.modules?.map(m => m.params) ?? [])),
    networks: list.length, shapes: list.map(x => [x.layers[0].w[0].length, ...x.layers.map(l => l.b.length)].join('-')) }
  const forwardUs = list.map(x => +bench(x).us.toFixed(3))
  const gameForwardUs = list.map(x => +bench(x, gameForward).us.toFixed(3))
  const gameForwardSameBits = list.every(agree)
  // The machine is shared, so wall-clock timings are inflated whenever the
  // process is descheduled. Each game is deterministic, so repeat it and keep
  // the fastest repetition: hook time by wall clock, whole games by CPU time.
  const cpu = async (s: TeamSpec, seed: number) => {
    const before = process.cpuUsage(), r = await play(p.env, s, opponent, seed, { seconds })
    const used = process.cpuUsage(before)
    return { r, ms: (used.user + used.system) / 1000 }
  }
  let identical = 0, learnedMs = 0, plainMs = 0, ticks = 0, hookMs = 0, baseMs = 0
  const calls = new Map<string, { calls: number, ms: number }>()
  for (let i = 0; i < n; i++) {
    const seed = first + i
    let best: { self: number, hook: number, base: number, clocks: [string, { calls: number, ms: number }][] } | undefined
    let t
    for (let k = 0; k < 3; k++) {
      reset()
      t = await play(p.env, timed(spec), opponent, seed, { seconds })
      let hook = 0, base = 0
      for (const c of clocks.values()) { hook += c.ms; base += c.baseMs }
      if (!best || hook - base < best.self) best = { self: hook - base, hook, base, clocks: [...clocks].map(([key, c]) => [key, { calls: c.calls, ms: c.ms }]) }
    }
    hookMs += best!.hook; baseMs += best!.base
    for (const [key, c] of best!.clocks) {
      const x = calls.get(key) ?? { calls: 0, ms: 0 }
      x.calls += c.calls; x.ms += c.ms
      calls.set(key, x)
    }
    const [u, u2, h, h2] = [await cpu(spec, seed), await cpu(spec, seed), await cpu(p.baseline, seed), await cpu(p.baseline, seed)]
    if (same(t!, u.r) && same(u.r, u2.r)) identical++
    learnedMs += Math.min(u.ms, u2.ms)
    plainMs += Math.min(h.ms, h2.ms)
    ticks += Math.round(seconds * TICK_HZ) + 1
  }
  const players = p.env === '3v3' ? 3 : 11, playerTicks = ticks * players
  const hooks: Record<string, { calls: number, perPlayerTick: number, usPerCall: number }> = {}
  for (const [k, c] of calls) if (c.calls) hooks[k] = { calls: c.calls, perPlayerTick: +(c.calls / playerTicks).toFixed(3), usPerCall: +(c.ms * 1000 / c.calls).toFixed(2) }
  const selfMs = hookMs - baseMs, minutes = n * seconds / 60
  const usPerPlayerTick = selfMs * 1000 / playerTicks
  return {
    id: p.id, env: p.env, spec: p.spec, games: n, secondsEach: seconds, timedRunsIdentical: identical,
    weights, forwardUs, gameForwardUs, gameForwardSameBits, hooks,
    learnedSelfUsPerPlayerTick: +usPerPlayerTick.toFixed(3),
    learnedSelfUsPerHookCall: +(selfMs * 1000 / Object.values(hooks).reduce((a, h) => a + h.calls, 0)).toFixed(3),
    handWrittenInsideHooksUsPerPlayerTick: +(baseMs * 1000 / playerTicks).toFixed(3),
    // A learned 11v11 team on both sides: 22 players at 20 Hz, share of one core.
    elevenCoreShare: +(usPerPlayerTick * 22 * TICK_HZ / 1e6).toExponential(3),
    gameMsPerSimMinute: { learned: +(learnedMs / minutes).toFixed(1), handWritten: +(plainMs / minutes).toFixed(1),
      overhead: +((learnedMs - plainMs) / minutes).toFixed(1) },
  }
}

// 07's finisher is a request-level wrapper, not a TeamSpec hook: it evaluates its network twice
// (with the mirror image) every 4 ticks for the shooting player only. Its network alone:
const finisher = JSON.parse(readFileSync(X + '07-finishing-vs-keeper/weights/final-legal.json', 'utf8')).net as Mlp
const finisherRow = { id: '07 finisher (network only)', shape: [finisher.layers[0].w[0].length, ...finisher.layers.map(l => l.b.length)].join('-'),
  parameters: count(finisher), forwardUs: +bench(finisher).us.toFixed(3), gameForwardUs: +bench(finisher, gameForward).us.toFixed(3),
  gameForwardSameBits: agree(finisher), perDecision: 'two forwards every 4 ticks while the shot plan is active' }
console.error(JSON.stringify(finisherRow))
const rows = []
for (const p of policies) {
  const row = await measure(p, p.env === '3v3' ? Number(v.n3) : Number(v.n11), p.env === '3v3' ? 60 : Number(v.seconds11))
  console.error(`${row.env} ${row.id}: ${row.learnedSelfUsPerPlayerTick} us per player-tick, ${row.timedRunsIdentical}/${row.games} identical`)
  rows.push(row)
}
const out = { node: process.version, seeds: { '3v3': SEED3, '11v11': SEED11 }, finisher: finisherRow, rows }
const text = JSON.stringify(out, null, 1)
if (v.out) { mkdirSync(dirname(v.out), { recursive: true }); writeFileSync(v.out, text + '\n'); console.error('wrote ' + v.out) }
else console.log(text)
