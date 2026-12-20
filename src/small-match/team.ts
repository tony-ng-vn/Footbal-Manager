import { sin, cos, atan2 } from './angles.ts'
import { mustReturn } from './rules/boundary.ts'
import { field, type Point, type Restart, type Support } from './model.ts'

export type SupportProfile = {
  range: number // preferred passing distance in metres
  depth: number // fraction of the way from the ball back to our goal
}
export const defaultProfile = Object.freeze({ range: 7, depth: .42 })

const half = field.length / 2
const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(x, limit))
function distance(a: Point, b: Point) {
  const dx = a.x - b.x, dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}
const between = (a: Point, b: Point, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
const inside = (p: Point) => ({ x: clamp(p.x, half - 1), y: clamp(p.y, field.width / 2 - 1) })
const ahead = (p: Point & { vx: number, vy: number }) => ({ x: p.x + .25 * p.vx, y: p.y + .25 * p.vy })
const directions = Array.from({ length: 16 }, (_, i) => ({
  x: cos(i * Math.PI / 8), y: sin(i * Math.PI / 8)
}))

// Shortest gap to a proposed pass or run, including its destination.
function clearance(a: Point, b: Point, p: Point) {
  const dx = b.x - a.x, dy = b.y - a.y
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)
  return distance(p, between(a, b, Math.max(0, Math.min(t, 1))))
}

type Estimate = Point & {
  id: string, number: number, ally: boolean, uncertainty: number, expected?: Point
}
const reach = (p: Estimate, to: Point) => distance(p, to) + p.uncertainty

type Situation = {
  origin: Point, runners: Estimate[], attack: boolean, sign: number,
  range: number, lead?: Estimate, restart?: Restart
}

function destination(here: Estimate, focus: Point, situation: Situation) {
  const { origin, runners, attack, sign, range, lead, restart } = situation
  const peer = runners.find(p => p.ally && p !== here && p !== lead)
  const progress = .3 + .28 * (peer ? clamp((here.x - peer.x) * sign / 4, 1) : 0)
  const nearby = runners.filter(p => p !== here && distance(here, p) < 3)
  let best = -Infinity
  let target = inside(here)
  function consider(point: Point) {
    const to = inside(point)
    if (restart?.kind === 'kickoff' && sign * to.x > -.5) to.x = -sign * .5
    const pass = distance(origin, to)
    if (pass < (restart ? (attack ? 2 : 3) : 1.5) || (attack && pass > 13)) return
    let value = attack
      ? sign * (to.x - origin.x) * progress - .7 * Math.abs(pass - range) - .38 * distance(here, to)
      : -distance(to, focus) - .22 * distance(here, to)
    for (const p of runners) {
      if (p === here) continue
      const space = p.expected ?? p
      let pressure = (p.ally ? 4 : 1.2) - distance(to, space)
      if (attack && p !== lead) pressure = Math.max(pressure, 2 - clearance(origin, to, space))
      value -= 2 * Math.max(0, pressure - p.uncertainty)
    }
    for (const p of nearby) {
      value -= 3 * Math.max(0, Math.min(distance(here, p), 1) - clearance(here, to, p) - p.uncertainty)
    }
    // Keep the first option when boundary clipping leaves a rounding tie.
    if (value > best + 1e-9) { best = value; target = to }
  }
  consider(here)
  if (!attack) consider(focus)
  const radii = attack ? [range, .65 * range] : [2.5, 5]
  for (const d of directions) {
    for (const r of radii) consider({ x: focus.x + sign * d.x * r, y: focus.y + d.y * r })
  }
  return target
}

export function makeSupport(profile: SupportProfile = defaultProfile): Support {
  const { range, depth } = profile
  if (!(range >= 4 && range <= 12 && depth > 0 && depth < 1)) throw new RangeError('Invalid support profile')

  return ({ self, others, ball, restart, restrictedPlayer }) => {
    const seen = restart?.spot ?? (ball && ball.age < 1 ? ball : undefined)
    if (!seen) {
      return { action: 'scan', target: inside(self), facing: self.facing + Math.PI / 2, swing: 0,
        reason: 'Look for the ball before committing to a run.' }
    }
    const sign = self.team === 0 ? 1 : -1
    const goal = { x: -sign * half, y: 0 }
    // Sightings already estimate the present. Look a quarter second ahead
    // and give old observations less influence on the race and on open space.
    const origin = ball && !restart ? ahead(ball) : seen
    const runners: Estimate[] = [...others.filter(p => p.age < 1), { ...self, age: 0 }].map(p => ({
      ...ahead(p), id: p.id, number: p.number, ally: p.team === self.team, uncertainty: p.age * 3
    })).sort((a, b) => reach(a, origin) - reach(b, origin) || (a.id < b.id ? -1 : 1))
    // The brain only delegates off-ball work. The likely pursuer is another player.
    const eligible = (p: Estimate) => p.id !== restrictedPlayer && (!restart || p.id === restart.taker)
    const lead = runners.find(p => p.ally && p.id !== self.id && eligible(p))
    const rival = runners.find(p => !p.ally && eligible(p))
    const attack = restart ? restart.team === self.team
      : !!lead && reach(lead, origin) < (rival ? reach(rival, origin) : 6)

    // Predict where a better placed teammate could go first. Each player
    // does this locally, so different sightings can still lead to mistakes.
    const available = runners.filter(p => p.ally && p !== lead)
    const situation = { origin, runners, attack, sign, range, lead, restart }
    const threats = runners.filter(p => !p.ally && p !== rival)
      .sort((a, b) => reach(a, goal) - reach(b, goal))
    const screen = between(origin, goal, depth)
    let focus = attack ? origin : screen
    let reason = attack
      ? (restart ? 'Offer a pass from the restart.' : `Open a passing lane for #${lead?.number}.`)
      : 'Screen the shot toward our goal.'
    for (;;) {
      available.sort((a, b) => reach(a, focus) - reach(b, focus))
      const next = available.shift()!
      // Cover the reachable side of the shooting angle even if a teammate
      // standing on the other side has gone out of sight.
      if (focus === screen) {
        focus = { x: screen.x, y: screen.y + clamp(next.y - screen.y, depth * field.goalWidth / 2) }
      }
      const target = destination(next, focus, situation)
      if (next.id === self.id) {
        // Turn and run back instead of backpedalling the length of the pitch.
        const returning = restart && mustReturn(restart, self)
        const face = returning ? target : seen
        return { action: attack ? 'support' : 'cover', target, swing: 0,
          reason: returning ? 'Return to our half for kickoff.' : reason,
          facing: atan2(face.y - self.y, face.x - self.x) }
      }
      next.expected = target
      if (!attack) {
        const free = threats.shift()
        focus = free ? between(free, goal, .2) : between(screen, goal, .45)
        reason = free ? `Cover #${free.number} behind the first defender.` : 'Back up the first defender.'
      }
    }
  }
}

export const support = makeSupport()
