// A separate contact oracle for one straight run or a glancing flight.
// In these fixtures the planar distance has one minimum and height never
// rises. Minimize separation, then bracket the *first* joint overlap.
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { DT } from '../../../src/physics/types.ts'
import { rng } from '../../../src/random.ts'
import { bootHeight } from '../../../src/small-match/ankle.ts'
import { contactDistance as radius } from '../../../src/small-match/model.ts'
import { advance } from '../../../src/small-match/turf.ts'
import { runner, request } from '../../contact/drills.ts'

const v = (x = 0, y = 0, z = 0) => ({ x, y, z })
const field = { surface: 'dry', wind: v() }
function at({ ball }, seconds) {
  const copy = { position: { ...ball.position }, velocity: { ...ball.velocity }, spin: { ...ball.spin } }
  advance(copy, field, seconds)
  return copy
}
function reference(row) {
  function gap(t) {
    const p = at(row, t).position
    return Math.hypot(p.x - row.speed * t, p.y) - radius
  }
  let lo = 0, hi = DT
  for (let i = 0; i < 64; i++) {
    const third = (hi - lo) / 3
    if (gap(lo + third) <= gap(hi - third)) hi -= third
    else lo += third
  }
  const inRange = t => gap(t) <= 0 && at(row, t).position.z <= bootHeight
  if (!inRange(hi)) return
  lo = 0
  for (let i = 0; i < 48; i++) {
    const t = (lo + hi) / 2
    if (inRange(t)) hi = t
    else lo = t
  }
  return hi
}

function run(solve, row, sign = 1, delay = 0, swing = row.swing) {
  const ball = at(row, delay)
  // Half turn changes both horizontal signs. Vertical spin is unchanged.
  for (const vec of Object.values(ball)) { vec.x *= sign; vec.y *= sign }
  const start = { x: sign * row.speed * delay, y: 0, phase: 0, swing: 0, plant: -1 }
  const end = { ...start, x: start.x + sign * row.speed * DT, swing }
  const player = runner(end.x - sign * .4, 0, sign === 1 ? 0 : Math.PI, row.speed)
  const intent = request(player, player.facing, row.swing ? 9 : 0)
  const spent = new Set()
  const out = solve(ball, [player], [intent], { start: [start], end: [end], spent }, 0)
  const c = out.contacts[0]
  if (!c) return
  const t = delay + DT * c.fraction
  return { t, vx: sign * out.ball.velocity.x, vy: sign * out.ball.velocity.y, kind: c.kind,
    spent: spent.size, count: out.contacts.length, z: c.incident.position.z,
    gap: Math.hypot(sign * c.position.x - row.speed * t, c.position.y) - radius }
}

function sample(kind, random) {
  if (kind === 'weak' || kind === 'incoming') {
    const speed = 2 + 4 * random()
    const vx = kind === 'weak' ? speed * (.25 + .55 * random()) : -4 - 9 * random()
    const x = radius + (speed - vx) * DT * (.05 + 1.1 * random())
    return { speed, swing: .1 + .35 * random(), ball: { position: v(x), velocity: v(vx), spin: v() } }
  }
  const speed = 6 + 12 * random(), down = .5 + 2 * random()
  const x = speed * (.003 + .005 * random())
  const tight = kind === 'tangent'
  const y = radius + (random() - .7) * (tight ? .0003 : .018)
  const z = bootHeight + down * (tight ? -.002 : .010 * random())
  return { speed: 0, swing: 0, ball: { position: v(x, y, z), velocity: v(-speed, 0, -down),
    spin: v(0, 0, tight ? 160 * random() - 80 : 0) } }
}

export function controls(first, original, candidate) {
  return ['weak', 'incoming', 'descent', 'tangent'].map(kind => {
    const totals = { kind, cases: 0, expected: 0, baselineMiss: 0, baselineFalse: 0,
      rescues: 0, losses: 0, misses: 0, false: 0, differentPassive: 0, baselineDifferentPassive: 0,
      mirrorErrors: 0, wrongKindOrSpent: 0, repeats: 0, gapOver1um: 0, aboveBoot: 0, splitLoss: 0,
      maxEarlyUs: 0, maxLateUs: 0, maxSplitUs: 0 }
    for (let seed = first; seed < first + 4; seed++) {
      const random = rng(seed)
      for (let i = 0; i < 96; i++) {
        const row = sample(kind, random), truth = reference(row)
        const old = run(original, row), now = run(candidate, row)
        const mirror = run(candidate, row, -1)
        totals.cases++
        if (truth !== undefined) totals.expected++
        if (!old && truth !== undefined) totals.baselineMiss++
        if (old && truth === undefined) totals.baselineFalse++
        if (!old && now && truth !== undefined) totals.rescues++
        if (old && !now && truth !== undefined) totals.losses++
        if (!now && truth !== undefined) totals.misses++
        if (now && truth === undefined) totals.false++
        if (Boolean(now) !== (truth !== undefined)) totals.example ??= { seed, i, row, truth, now }
        if (!isDeepStrictEqual(old, run(original, row, 1, 0, 0))) totals.baselineDifferentPassive++
        if (!isDeepStrictEqual(now, run(candidate, row, 1, 0, 0))) totals.differentPassive++
        if (Boolean(now) !== Boolean(mirror) || (now && (now.t !== mirror.t || now.vx !== mirror.vx ||
          now.vy !== mirror.vy || now.kind !== mirror.kind))) totals.mirrorErrors++
        if (!now) continue
        if (now.kind !== 'touch' || now.spent) totals.wrongKindOrSpent++
        if (now.count !== 1) totals.repeats++
        if (now.gap > 1e-6) totals.gapOver1um++
        if (now.z > bootHeight) totals.aboveBoot++
        if (truth === undefined) continue
        totals.maxEarlyUs = Math.max(totals.maxEarlyUs, (truth - now.t) * 1e6)
        totals.maxLateUs = Math.max(totals.maxLateUs, (now.t - truth) * 1e6)
        const shifted = run(candidate, row, 1, truth * .37)
        if (!shifted) totals.splitLoss++
        else totals.maxSplitUs = Math.max(totals.maxSplitUs, Math.abs(shifted.t - now.t) * 1e6)
      }
    }
    assert.equal(totals.cases, 384)
    return totals
  })
}
