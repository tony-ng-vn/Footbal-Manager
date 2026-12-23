// Cheap, isolated first-contact planning screen. Simulate candidate requests
// with the real motor on private copies. No future observation enters choose().
import assert from 'node:assert/strict'
import { DT, type Ball } from '../../src/physics/types.ts'
import { OFFSET } from '../../src/possession.ts'
import { motor, type Legs } from '../../src/small-match/movement.ts'
import { stepBall } from '../../src/small-match/rules/contact.ts'
import { roll } from '../../src/small-match/perception/sight.ts'
import {
  approachTime,
  contactDistance,
  type Runner,
  type Boot,
  type Intent,
} from '../../src/small-match/model.ts'
const { cos, sin, hypot, PI } = Math
type Trial = {
  speed: number
  yaw: number
  side: number
  phase: number
  swing: number
  cross: number
  distance: number
}
const body = (speed: number, yaw: number): Runner => ({
  id: 'p',
  team: 0,
  number: 1,
  keeper: false,
  x: 0,
  y: 0,
  vx: speed,
  vy: 0,
  facing: yaw,
})
function start(p: Runner, phase: number) {
  const boot: Boot = {
    phase,
    plant: cos(phase) > 0 ? -1 : 1,
    swing: 0,
    x: p.x + OFFSET * cos(p.facing),
    y: p.y + OFFSET * sin(p.facing),
  }
  const legs: Legs = new Map([[p.id, { ...boot, preparationSteps: 0 }]])
  return { boot, legs }
}
function initial(t: Trial) {
  const p = body(t.speed, t.yaw),
    { legs, boot } = start(p, t.phase)
  const observed = { x: t.distance, y: t.side, vx: -0.65, vy: t.cross }
  let ball: Ball = {
    position: { x: observed.x, y: observed.y, z: 0 },
    velocity: { x: observed.vx, y: observed.vy, z: 0 },
    spin: { x: 0, y: 0, z: 0 },
  }
  return { p, boot, legs, ball }
}
type Snapshot = ReturnType<typeof initial>
type Outcome = { kind: string; error: number | null; time: number; support: number; cost: number }
function target(ball: Ball, lead: number) {
  return roll({ x: ball.position.x, y: ball.position.y, vx: ball.velocity.x, vy: ball.velocity.y }, lead)
}
function simulate(
  t: Trial,
  lead: number,
  disturbance: number,
  update: 'fixed' | 'lead' | 'forecast' = 'fixed',
  state = initial(t),
  steps = 90,
): Outcome {
  const { p, legs, boot } = state
  let { ball } = state
  const move = motor(legs),
    mark = target(ball, lead)
  const cmd: Intent = {
    action: t.swing >= 10 ? 'shoot' : t.swing ? 'pass' : 'receive',
    reason: 'probe',
    swing: t.swing,
    facing: 0,
    target: { x: mark.x - OFFSET, y: mark.y },
  }
  const spent = new Set<number>()
  let before = [boot],
    minGap = Infinity
  for (let k = 0; k < steps; k++) {
    if (k === 12) ball.velocity.y += disturbance
    if (update !== 'fixed' && k > 0 && k % 6 === 0) {
      const revised =
        update === 'lead' ? approachTime : choose(t, { p, legs, ball, boot: before[0] }, steps - k)
      const aim = target(ball, revised)
      cmd.target = { x: aim.x - OFFSET, y: aim.y }
    }
    const end = move([p], [cmd])
    const r = stepBall(ball, [p], [cmd], { start: before, end, spent }, 0)
    ball = r.ball
    minGap = Math.min(
      minGap,
      hypot(end[0].x - ball.position.x, end[0].y - ball.position.y) - contactDistance,
    )
    if (r.contacts.length) {
      const { kind, fraction } = r.contacts[0]
      const error = hypot(ball.velocity.x - t.swing * 1.4, ball.velocity.y)
      return { kind, error, time: (k + fraction) * DT, support: end[0].plant, cost: error }
    }
    before = end
  }
  return { kind: 'miss', time: 0.75, error: null, support: 0, cost: 30 + minGap }
}
function choose(t: Trial, state = initial(t), steps = 90): number {
  const leads = [approachTime, 0, 0.125, 0.375, 0.5, 0.625]
  let best = Infinity,
    plan = approachTime
  for (const lead of leads) {
    const copy = {
      p: { ...state.p },
      legs: new Map([[state.p.id, { ...state.legs.get(state.p.id)! }]]),
      ball: structuredClone(state.ball),
      boot: { ...state.boot },
    }
    const result = simulate(t, lead, 0, 'fixed', copy, steps)
    if (result.cost < best) {
      best = result.cost
      plan = lead
    }
  }
  return plan
}
const rows = []
for (const fresh of [false, true])
  for (const interrupted of [false, true]) {
    for (const speed of fresh ? [1.8, 4.5] : [0, 3])
      for (const yaw of fresh ? [-0.42, 0.42] : [-0.25, 0.25])
        for (const phase of fresh ? [0.9, PI + 0.9] : [0, PI])
          for (const swing of [0, 6, 11])
            for (const side of [-0.35, 0, 0.35])
              for (const cross of [-1.2, 0, 1.2])
                for (const distance of fresh ? [1.45, 2.15] : [1.1, 1.9]) {
                  const t = { speed, yaw, side, phase, swing, cross, distance }
                  const begin = performance.now(),
                    lead = choose(t),
                    ms = performance.now() - begin
                  const disturbance = interrupted ? (phase > PI ? 0.7 : -0.7) : 0
                  const base = simulate(t, approachTime, disturbance),
                    trial = simulate(t, lead, disturbance)
                  assert.deepEqual(trial, simulate(t, lead, disturbance))
                  const refreshed = simulate(t, approachTime, disturbance, 'lead')
                  const replanned = simulate(t, lead, disturbance, 'forecast')
                  rows.push({
                    fresh,
                    interrupted,
                    t,
                    lead,
                    disturbance,
                    base,
                    trial,
                    refreshed,
                    replanned,
                    ms,
                  })
                }
  }
for (const fresh of [false, true])
  for (const interrupted of [false, true])
    for (const swing of [0, 6, 11]) {
      const subset = rows.filter(
        (r) => r.fresh === fresh && r.interrupted === interrupted && r.t.swing === swing,
      )
      for (const mode of ['base', 'trial', 'refreshed', 'replanned'] as const) {
        const out = subset.map((r) => r[mode]),
          hits = out.filter((r) => r.error !== null)
        console.error({
          fresh,
          interrupted,
          swing,
          mode,
          n: out.length,
          hits: hits.length,
          strikes: hits.filter((x) => x.kind === 'strike').length,
          meanError: hits.reduce((v, h) => v + h.error!, 0) / hits.length,
          meanTime: hits.reduce((v, h) => v + h.time, 0) / hits.length,
        })
      }
    }
console.log(JSON.stringify(rows))
