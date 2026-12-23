// Node 24+. Run from the repo root with node research/foundation/turn.ts.
// Research-only perturbation. Instrument in memory so the actual motor still
// owns stance, velocity, the heading alignment test, swing and boot position.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { DT } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import type { Intent, Runner } from '../../src/small-match/model.ts'
import type { MatchSample } from '../../src/eleven/match.ts'
const { abs, atan2, sin, cos, hypot, PI } = Math
const wrap = (a: number) => atan2(sin(a), cos(a))
const decision = Math.round(1 / (TICK_HZ * DT))
const turn = 'p.facing += limit(wrap(intent.facing - p.facing), TURN * DT)'
const face = 'facing: around || ball.age ? bearing : facing,'
const hook = registerHooks({
  load(url, context, next) {
    const move = url.endsWith('/src/small-match/movement.ts')
    if (!move && !url.endsWith('/src/small-match/player.ts')) return next(url, context)
    const source = readFileSync(fileURLToPath(url), 'utf8')
    const token = move ? turn : face
    assert.equal(source.split(token).length, 2, 'Review source change before rerun')
    const replace = move
      ? `
      if (!cap) { ${turn} }
      else {
        const error = wrap(intent.facing - p.facing)
        const old = rates.get(p) ?? 0
        // A discrete braking envelope. Reserve one integration step.
        const v = Math.sqrt((cap * DT / 2)**2 + 2 * cap * Math.abs(error)) - cap * DT / 2
        const goal = Math.sign(error) * Math.min(TURN, v)
        const rate = grounded && !plant ? old : old + limit(goal - old, cap * DT)
        rates.set(p,rate)
        p.facing += rate * DT
      }
      `
      : `facing: soften && !ball.age && d < 2
        ? bearing + turn * Math.min(1, Math.max(0,(1.25 - Math.abs(turn))/.5))
        : around || ball.age ? bearing : facing,`
    const state = move
      ? 'let cap=0, grounded=false; const rates=new WeakMap(); export function setCap(n,g){cap=n; grounded=g}'
      : 'let soften=false; export function setSoft(v){soften=v}'
    return {
      format: 'module-typescript',
      shortCircuit: true,
      source: source.replace(token, replace) + '\n' + state,
    }
  },
})
const { match, reference } = await import('../../src/eleven/match.ts')
const { motor, setCap } =
  (await import('../../src/small-match/movement.ts')) as typeof import('../../src/small-match/movement.ts') & {
    setCap: (n: number, g: boolean) => void
  }
const { setSoft } = (await import('../../src/small-match/player.ts')) as unknown as {
  setSoft: (v: boolean) => void
}
hook.deregister()
const player = 'home-9'
const run = (seed: number) => Array.from(match(reference(seed), { seconds: 11 }))
const original = run(42)
const ix = original[0].frame.players.findIndex((p) => p.id === player)
const trace = original.slice(176, 193).map(({ frame: f }, i) => {
  const p = f.players[ix],
    d = f.intents[ix],
    b = f.ball
  const bearing = atan2(b.y - p.y, b.x - p.x)
  return {
    t: f.tick / TICK_HZ,
    speed: p.speed,
    heading: wrap(p.facing),
    request: d.facing,
    action: d.action,
    target: d.target,
    aim: d.aim,
    chosenAt: d.chosenAt,
    plant: f.boots[ix].plant,
    bearing,
    turnGap: d.aim ? wrap(atan2(d.aim.y - b.y, d.aim.x - b.x) - bearing) : undefined,
    rate: wrap(original[177 + i].frame.players[ix].facing - p.facing) * TICK_HZ,
  }
})
const stats = (samples: MatchSample[]) => {
  let peak = 0,
    flips = 0,
    travel = 0,
    error = 0,
    n = 0
  for (let k = 1; k < samples.length; k++) {
    const f = samples[k - 1].frame
    f.players.forEach((p, i) => {
      const q = samples[k].frame.players[i]
      const rate = wrap(q.facing - p.facing) * TICK_HZ
      if (k >= 2) {
        const prior = wrap(p.facing - samples[k - 2].frame.players[i].facing) * TICK_HZ
        if (Math.min(abs(rate), abs(prior)) > 4 && rate * prior < 0) flips++
        peak = Math.max(peak, abs(rate - prior) * TICK_HZ)
      }
      error += abs(wrap(q.facing - f.intents[i].facing))
      travel += hypot(q.x - p.x, q.y - p.y)
      n++
    })
  }
  return {
    flips,
    peak,
    travel,
    meanError: error / n,
    events: samples.flatMap((s) =>
      s.events
        .filter((e) => e.kind === 'strike' || e.kind === 'touch')
        .map((e) => [e.time, e.kind, e.player]),
    ),
  }
}
// Same start and command tape for each actuator. No teammates or ball physics.
function replay(commands: Intent[], initial: Runner, phase = 0, plant: -1 | 0 | 1 = -1) {
  const p = { ...initial }
  const step = motor(new Map([[p.id, { phase, plant, preparationSteps: 0, swing: 0 }]]))
  let omega = 0,
    peak = 0,
    rotation = 0,
    firstPower: number | null = null,
    flight = 0,
    airAccel = 0,
    peakSpeed = 0,
    peakAccel = 0
  const headings: number[] = []
  for (const [k, d] of commands.entries()) {
    const { facing, vx, vy } = p
    const [boot] = step([p], [d])
    const rate = wrap(p.facing - facing) / DT
    if (k) peak = Math.max(peak, abs(rate - omega) / DT)
    peakSpeed = Math.max(peakSpeed, abs(rate))
    peakAccel = Math.max(peakAccel, hypot(p.vx - vx, p.vy - vy) / DT)
    if (!plant) {
      flight += abs(rate) * DT
      if (k) airAccel = Math.max(airAccel, abs(rate - omega) / DT)
    }
    plant = boot.plant
    omega = rate
    rotation += abs(rate) * DT
    if (boot.swing > 0 && firstPower === null) firstPower = (k + 1) * DT
    if ((k + 1) % decision === 0) headings.push(wrap(p.facing))
  }
  assert(peakSpeed <= 6 + 1e-6 && peakAccel <= 9 + 1e-6)
  return { peak, peakSpeed, peakAccel, rotation, firstPower, flight, airAccel, headings }
}
const start = original[176].frame,
  boot = start.boots[ix]
const tape = original.slice(176, 193).flatMap((s) => Array<Intent>(decision).fill(s.frame.intents[ix]))
const variants = []
for (const [cap, grounded] of [
  [0, false],
  [60, false],
  [120, false],
  [240, false],
  [120, true],
  [240, true],
] as const) {
  setCap(cap, grounded)
  setSoft(false)
  const locked = replay(tape, start.players[ix], boot.phase, boot.plant)
  const drills = []
  for (const speed of [0, 3, 6])
    for (const degrees of [45, -90, 165])
      for (const pivot of speed === 0 ? [false, true] : [false]) {
        const facing = (degrees * PI) / 180
        const body = { ...start.players[ix], x: 0, y: 0, vx: speed, vy: 0, facing: 0 }
        const request: Intent = {
          target: { x: !pivot ? 20 * cos(facing) : 0, y: !pivot ? 20 * sin(facing) : 0 },
          swing: 6,
          action: 'pass',
          facing,
          reason: 'isolated turn',
        }
        const { headings, ...metrics } = replay(Array(120).fill(request), body)
        drills.push({ speed, degrees, pivot, ...metrics, missAtHalf: abs(wrap(headings[9] - facing)) })
      }
  for (const soften of [false, true]) {
    setSoft(soften)
    const matches = [42, 96777].map((seed) => {
      const samples = run(seed)
      if (!cap && !soften && seed === 42) assert.deepEqual(original, samples)
      if (cap === 120 && grounded && !soften && seed === 96777) assert.deepEqual(samples, run(seed))
      return { seed, ...stats(samples) }
    })
    variants.push({ cap, grounded, soften, matches, ...(!soften ? { locked, drills } : {}) })
  }
}
const baseline = variants[0].drills!
const controls = variants
  .filter((v) => v.drills)
  .map((v) => {
    const maxDelay = Math.max(
      ...v.drills!.map((d, i) => (d.firstPower ?? Infinity) - baseline[i].firstPower!),
    )
    const maxAir = Math.max(...v.drills!.map((d) => d.airAccel))
    assert(Number.isFinite(maxDelay))
    if (v.grounded) assert(maxAir < 1e-6)
    if (v.cap) assert(v.locked!.peak <= v.cap + 1e-6)
    return {
      cap: v.cap,
      grounded: v.grounded,
      maxDelay,
      maxAir,
      withinOneTick: maxDelay <= 1 / TICK_HZ + 1e-8,
    }
  })
console.log(
  JSON.stringify({ trace, variants, controls }, (_, v) => (typeof v === 'number' ? +v.toFixed(6) : v), 2),
)
