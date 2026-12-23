// Replay the original trials from a pinned snapshot even as the working motor changes.
// All instrumentation stays in memory and outside the production controller.
import { registerHooks } from 'node:module'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { relative } from 'node:path'
import assert from 'node:assert/strict'
const pin = '6572c2fa'
const originals = new Map()
function get(path) {
  if (!originals.has(path))
    originals.set(path, execFileSync('git', ['show', pin + ':' + path], { encoding: 'utf8' }))
  return originals.get(path)
}
function sub(s, k, v) {
  assert.equal(s.split(k).length, 2, k)
  return s.replace(k, v)
}
let changes = [],
  mode,
  observations = []
globalThis.hold = (view, cmd) => {
  const c = changes[0]
  return mode === 'hold' &&
    c &&
    c.id === view.self.id &&
    view.tick < c.tick + 10 &&
    !view.restart &&
    !view.recovering &&
    (!view.justTouched || c.view.justTouched)
    ? c.choice
    : cmd
}
globalThis.amend = (view, cmd, choice, gait, initial, best) => {
  const change = {
    tick: view.tick,
    id: view.self.id,
    gait: { ...gait },
    initial,
    best,
    view: structuredClone(view),
    cmd,
    choice,
  }
  changes.push(change)
  return mode === 'continuous' || (mode === 'once' && changes.length === 1) ? choice : cmd
}
let current,
  checks = []
globalThis.checkHit = (id, dot, strike, spent) => {
  if (current && mode === 'yaw' && id === 'away-3' && current === 170)
    checks.push({ id, dot, strike, spent })
}
globalThis.recordState = (tick, ball, boots, players, ankles, spent, intents) => {
  current = tick
  observations[tick] = structuredClone({
    ball,
    boots,
    players,
    ankles: [...ankles],
    spent: [...spent],
    intents,
  })
}
// Borrow the original limited yaw implementation including angular state.
const yaw = get('research/foundation/turn.ts')
  .split('const replace = move')[1]
  .split('`')[1]
  .replace('${turn}', 'p.facing += limit(wrap(intent.facing - p.facing), TURN * DT)')
registerHooks({
  load(url, ctx, next) {
    if (!url.startsWith('file:')) return next(url, ctx)
    const path = relative(process.cwd(), fileURLToPath(url))
    if (!path.startsWith('src/') && !path.endsWith('/live-plan.ts')) return next(url, ctx)
    let s = get(path)
    if (path.endsWith('live-plan.ts')) {
      s = s.split('function run(seed:')[0] + 'enabled=true;export {match,reference,play}'
      s = sub(
        s,
        'foundationProbe: probe',
        'foundationProbe: (view,cmd)=>globalThis.hold(view,probe(view,cmd))',
      )
      s = sub(s, 'choice = cmd', 'choice = cmd, initial=best')
      s = sub(
        s,
        'return choice',
        'return choice===cmd?cmd:globalThis.amend(view,cmd,choice,gait,initial,best)',
      )
      s = sub(s, "readFileSync(new URL(url), 'utf8')", 'globalThis.pinned(url)')
      s = sub(
        s,
        'source: source.replace(',
        'source: source.replace("const frame: MatchFrame =", "globalThis.recordState(tick,ball,boots,players,ankles,spent,intents); const frame: MatchFrame =").replace(',
      )
    }
    if (path.endsWith('/small-match/rules/contact.ts')) {
      s = sub(
        s,
        'const swing = Math.min(12, boot.swing)',
        'if(players.length>1)globalThis.checkHit(p.id,normal.x*fx+normal.y*fy,strike,spent.has(i));const swing = Math.min(12, boot.swing)',
      )
    }
    if (path.endsWith('/small-match/movement.ts')) {
      s = sub(s, 'p.facing += limit(wrap(intent.facing - p.facing), TURN * DT)', yaw)
      s += '\nlet cap=0,grounded=true;const rates=new WeakMap();export function setCap(n){cap=n}'
    }
    return { source: s, format: 'module-typescript', shortCircuit: true }
  },
})
globalThis.pinned = (url) => get(relative(process.cwd(), fileURLToPath(url)))
const { match, reference, play } = await import('./live-plan.ts')
const { motor } = await import('../../src/small-match/movement.ts')
const { RADIUS } = await import('../../src/physics/types.ts')
assert.equal(RADIUS, 0.11)
const { stepBall } = await import('../../src/small-match/rules/contact.ts')
function forecast(c, truth) {
  const world = observations[c.tick],
    i = world.players.findIndex((p) => p.id === c.id)
  const p = { ...world.players[i] },
    step = motor(new Map([[p.id, { ...c.gait }]])),
    spent = new Set()
  const observed = c.view.ball
  let ball =
    truth === true
      ? structuredClone(world.ball)
      : {
          position: { x: observed.x, y: observed.y, z: 0 },
          velocity: { x: observed.vx, y: observed.vy, z: 0 },
          spin: { x: 0, y: 0, z: 0 },
        }
  if (truth === 'velocity') ball.velocity = { ...world.ball.velocity }
  if (truth === 'roll') ball.spin = { x: -observed.vy / 0.11, y: observed.vx / 0.11, z: 0 }
  if (truth === 'spin') ball.spin = { ...world.ball.spin }
  let start = [{ ...world.boots[i] }]
  for (let k = 0; k < 60; k++) {
    const end = step([p], [c.choice]),
      r = stepBall(ball, [p], [c.choice], { start, end, spent }, p.team)
    if (r.contacts.length)
      return {
        time: c.tick / 20 + (k + r.contacts[0].fraction) / 120,
        kind: r.contacts[0].kind,
        velocity: r.ball.velocity,
      }
    start = end
    ball = r.ball
  }
  return null
}
const { setCap } = await import('../../src/small-match/movement.ts')
const { hypot, abs, cos, sin, atan2 } = Math
function trace(id, at) {
  const state = observations[at],
    i = state.players.findIndex((p) => p.id === id),
    p = state.players[i],
    cmd = state.intents[i],
    boot = state.boots[i],
    b = state.ball
  return {
    t: at / 20,
    action: cmd.action,
    reason: cmd.reason,
    aim: cmd.aim,
    across: cmd.aim
      ? abs(
          (cmd.aim.x - b.position.x) * (b.position.y - p.y) -
            (cmd.aim.y - b.position.y) * (b.position.x - p.x),
        ) / hypot(cmd.aim.x - b.position.x, cmd.aim.y - b.position.y)
      : null,
    request: cmd.swing,
    headingError: abs(atan2(sin(p.facing - cmd.facing), cos(p.facing - cmd.facing))),
    speed: hypot(p.vx, p.vy),
    swing: boot.swing,
    plant: boot.plant,
    gap: hypot(boot.x - b.position.x, boot.y - b.position.y) - 0.21,
    velocity: b.velocity,
    spent: state.spent.includes(i),
    loaded: state.ankles.some(([j]) => j === i),
  }
}
function run(seed, n, m, seconds) {
  mode = m
  current = undefined
  checks = []
  changes = []
  observations = []
  setCap(m === 'yaw' ? 120 : 0)
  const events = (
    n === 6
      ? play(seed, seconds).events
      : Array.from(match(reference(seed), { seconds })).flatMap((s) => s.events)
  ).filter((e) => ['touch', 'strike'].includes(e.kind))
  const repeats = events.filter(
    (e, i) => i && e.player === events[i - 1].player && e.time - events[i - 1].time < 0.1,
  )
  const bursts = repeats.filter(
    (e) => Math.floor(e.time * 20) === Math.floor(events[events.indexOf(e) - 1].time * 20),
  )
  const c = changes[0],
    t = c?.tick
  const window = c ? events.filter((e) => e.time >= t / 20 && e.time < (t + 15) / 20) : []
  const focus = c
    ? Array.from({ length: Math.min(16, observations.length - t) }, (_, i) => trace(c.id, t + i))
    : []
  const peak =
    events
      .map((e) => events.filter((f) => Math.floor(e.time * 20) === Math.floor(f.time * 20)))
      .sort((a, b) => b.length - a.length)[0] ?? []
  const at = peak.length ? Math.floor(peak[0].time * 20) : 0
  const pressure = [...new Set(peak.map((e) => e.player))].map((id) =>
    Array.from({ length: Math.min(5, observations.length - at + 1) }, (_, i) => trace(id, at - 1 + i)),
  )
  const first = c && {
    forecast: forecast(c, false),
    truth: forecast(c, true),
    velocity: forecast(c, 'velocity'),
    spin: forecast(c, 'spin'),
    roll: forecast(c, 'roll'),
    tick: t,
    id: c.id,
    cmd: c.cmd,
    choice: c.choice,
    measured: c.view.ball,
    actual: observations[t].ball,
    gait: c.gait,
    initial: Number.isFinite(c.initial) ? c.initial : 'no contact',
    best: c.best,
  }
  const nearby = events.filter((e) => e.time >= at / 20 - 0.1 && e.time <= at / 20 + 0.15)
  return {
    seed,
    n,
    m,
    nearby,
    checks: [...checks],
    changes: changes.length,
    first,
    window,
    focus,
    events: events.length,
    repeats: repeats.length,
    sameDecision: bursts.length,
    passive: repeats.filter((e) => e.kind === 'touch').length,
    peak,
    pressure,
  }
}
const report = []
for (const n of [6, 22])
  for (const seed of [42, 83167, 940731]) {
    const stock = run(seed, n, 'stock', 45)
    report.push(stock)
    if (stock.first) {
      const once = run(seed, n, 'once', Math.min(45, Math.ceil(stock.first.tick / 20) + 1))
      assert.deepEqual(once.first, stock.first)
      report.push(once)
      report.push(run(seed, n, 'hold', Math.min(45, Math.ceil(stock.first.tick / 20) + 1)))
    }
    report.push(run(seed, n, 'continuous', 45))
  }
for (const seed of [42, 96777]) for (const m of ['stock', 'yaw']) report.push(run(seed, 22, m, 11))
console.log(JSON.stringify(report, (_, v) => (typeof v === 'number' ? +v.toFixed(6) : v), 2))
