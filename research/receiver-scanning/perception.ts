// Only the sensor may read the world. Neither the tracker nor an actor gets a Scene.
import { TICK_HZ } from '../../src/types.ts'
import { atan2, cos, sin } from '../../src/small-match/angles.ts'
import { roll } from '../../src/small-match/perception/sight.ts'
import type { Point } from '../../src/small-match/model.ts'

export type Motion = Point & { vx: number, vy: number }
export type Self = Motion & { facing: number }
export type Scene = { self: Self, passer: Point, defender: Point, ball: Point }
export const deg = Math.PI / 180
export const normal = { focus: 30 * deg, edge: 78 * deg, rate: 400 * deg, grain: .2, detail: .005, delayTicks: 0 }
export type Lens = typeof normal
export type Look = -1 | 0 | 1
export const wrap = (a: number) => atan2(sin(a), cos(a))
export const bearing = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x)
export const gap = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
export const clip = (v: number, limit: number) => Math.min(limit, Math.max(-limit, v))
export const reach = 105 * deg

// Combined eye and head direction. A shoulder request is relative to the torso.
// Centre tracks the remembered ball. No correction towards a missing object.
export function glance(gaze: number, facing: number, look: Look, lens: Lens, centre = facing) {
  const angle = wrap(gaze - facing)
  const target = look ? look * reach : clip(wrap(centre - facing), reach)
  return facing + clip(angle + clip(target - angle, lens.rate / TICK_HZ), reach)
}

type Sample = Point & { zone: 'focus' | 'edge' | 'full', grain: number }
type Image = { self: Self, gaze: number, passer?: Sample, defender?: Sample, ball?: Sample }
export type Track = Motion & { seen: Sample, age: number, uncertainty: number }
export type Mind = { self: Self, gaze: number, passer?: Track, defender?: Track, ball?: Track }

function body({ x, y, vx, vy, facing }: Self): Self {
  return { x, y, vx, vy, facing }
}

export function capture({ self, ball, passer, defender }: Scene, gaze: number, lens: Lens): Image {
  const fx = cos(gaze), fy = sin(gaze)
  const central = cos(lens.focus), peripheral = cos(lens.edge)
  function sample(p: Point): Sample | undefined {
    const d = gap(self, p)
    const dot = (p.x - self.x) * fx + (p.y - self.y) * fy
    if (dot < d * peripheral) return
    const clear = dot >= d * central
    const grain = clear ? lens.detail : lens.grain
    return { x: grain * Math.round(p.x / grain), y: grain * Math.round(p.y / grain),
      zone: clear ? 'focus' : 'edge', grain }
  }
  return { self: body(self), gaze, ball: sample(ball), passer: sample(passer), defender: sample(defender) }
}

// The explicit complete-information comparison sees current kinematics only.
export function complete(self: Self, gaze: number, ball: Motion, passer: Motion, defender: Motion): Mind {
  const exact = ({ x, y, vx, vy }: Motion): Track =>
    ({ x, y, vx, vy, seen: { x, y, zone: 'full', grain: 0 }, age: 0, uncertainty: 0 })
  return { self: body(self), gaze, ball: exact(ball), passer: exact(passer), defender: exact(defender) }
}

// Working error scale in metres, without a probability interpretation.
export const uncertaintyAt = (grain: number, age: number) =>
  grain + age * (.35 + 2 * grain) + 2 * age * age

function tracker(isBall: boolean) {
  let last: { tick: number, seen: Sample, estimate: Motion } | undefined
  let focus: { tick: number, seen: Sample } | undefined
  return (tick: number, raw: Sample | undefined, now: number): Track | undefined => {
    if (raw) {
      // Differentiate against a recent, more precise fix if one exists.
      const anchor = focus && tick - focus.tick <= TICK_HZ * .5 ? focus : last
      const dt = anchor ? (tick - anchor.tick) / TICK_HZ : Infinity
      let estimate = { x: raw.x, y: raw.y, vx: 0, vy: 0 }
      if (anchor && last && dt > 0 && dt <= .5) {
        estimate.vx = (raw.x - anchor.seen.x) / dt
        estimate.vy = (raw.y - anchor.seen.y) / dt
        if (raw.zone === 'edge' || anchor.seen.zone === 'edge') {
          const prior = last.estimate
          const delta = (tick - last.tick) / TICK_HZ
          const coast = isBall ? roll(prior, delta) :
            { ...prior, x: prior.x + prior.vx * delta, y: prior.y + prior.vy * delta }
          // Do not turn a rounding boundary into a sudden change of course.
          if (raw.zone === 'edge' && gap(raw, coast) < raw.grain * .8) estimate = coast
          else {
            estimate.vx = .55 * coast.vx + .45 * estimate.vx
            estimate.vy = .55 * coast.vy + .45 * estimate.vy
          }
        }
      }
      if (raw.zone === 'focus') focus = { tick, seen: { ...raw } }
      last = { tick, seen: { ...raw }, estimate }
    }
    if (!last) return
    const age = (now - last.tick) / TICK_HZ
    if (age > (isBall ? .85 : 1.5)) { last = undefined; return }
    const { seen, estimate } = last
    const { x, y, vx, vy } = estimate
    const t = Math.min(age, .5)
    const prediction = isBall ? roll(estimate, age)
      : { x: x + vx * t, y: y + vy * t, vx, vy }
    const uncertainty = uncertaintyAt(seen.grain, age)
    return { ...prediction, seen: { ...seen }, age, uncertainty }
  }
}

export function memory(delayTicks = 0, freshDefenderOnly = false) {
  const ball = tracker(true), defender = tracker(false), passer = tracker(false)
  const pending: { tick: number, image: Image }[] = []
  return (now: number, current: Image): Mind => {
    // The opening pose has already been observed. Delay new external samples,
    // but preserve current proprioception. Predict from capture time, not delivery.
    let image: Image | undefined = current, tick = now
    if (delayTicks && now > 0) {
      pending.push({ tick: now, image: current })
      const ready = pending[0].tick <= now - delayTicks ? pending.shift() : undefined
      image = ready?.image
      tick = ready?.tick ?? now
    }
    const rival = defender(tick, image?.defender, now)
    // A newly delivered sample can already be old because of visual latency.
    // Mask only missing measurements in the no-memory control.
    return { self: { ...current.self }, gaze: current.gaze, ball: ball(tick, image?.ball, now),
      defender: freshDefenderOnly && !image?.defender ? undefined : rival,
      passer: passer(tick, image?.passer, now) }
  }
}
