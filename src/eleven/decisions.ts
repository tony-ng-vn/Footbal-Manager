import { atan2 } from '../small-match/angles.ts'
import { makeBrain } from '../small-match/player.ts'
import { attacks } from '../small-match/rules/boundary.ts'
import type { Belief, Brain, Direction, Intent, Point, Runner, Team } from '../small-match/model.ts'
import type { Ground } from './formation.ts'
import type { Plan, Role } from './coaching.ts'

const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(x, high))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const angle = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x)
export type Ability = { peripheral: number, lead: number }
export type Observe = (belief: Belief, intent: Intent) => void

// Narrow the angle by advancing on the line between ball and goal centre.
// With more space behind our line the keeper can offer a deeper passing outlet.
function guard({ self, ball, restart }: Belief, sign: Direction, pitch: Ground): Intent {
  const goal = -sign * pitch.length / 2
  const depth = Math.max(0, sign * (ball!.x - goal))
  const range = Math.hypot(depth, ball!.y)
  const step = clamp(range * .2, 1.1, 10)
  const target = { x: goal + sign * step * depth / (range || 1),
    y: clamp(step * ball!.y / (range || 1), -pitch.goalWidth * .45, pitch.goalWidth * .45) }
  return { action: 'cover', facing: angle(self, ball!), target, swing: 0,
    reason: restart ? 'Stay between the restart and the goal.' : 'Narrow the angle while keeping the goal covered.' }
}

// Estimate possession, cover and pressure afresh from this player's own sightings.
// Neither a referee event nor the private state of a teammate is available here.
function support(view: Belief, role: Role, plan: Plan, sign: Direction, pitch: Ground): Intent {
  const { self, others, restart } = view
  const ball = view.ball!
  if (self.keeper) return guard(view, sign, pitch)
  const half = pitch.length / 2, side = pitch.width / 2
  let ally = distance(self, ball), enemy = Infinity, cover = 0
  let mark: Belief['others'][number] | undefined
  let nearest = Infinity
  for (const p of others) {
    // Roughly walking speed times age for a lost track, in metres.
    const reach = distance(p, ball) + 2 * p.age
    if (p.team === self.team) {
      ally = Math.min(ally, reach)
      if (!p.keeper && sign * (p.x - self.x) < -1 && distance(p, self) < 16 && p.age < .6) cover++
    } else {
      enemy = Math.min(enemy, reach)
      const gap = distance(self, p) + 2 * p.age
      if (gap < nearest && p.age < .8) { nearest = gap; mark = p }
    }
  }
  const attacking = restart ? restart.team === self.team : ally < enemy
  const kickoff = restart?.kind === 'kickoff'
  const anchor = kickoff ? role.home : attacking ? role.attack : role.defend
  const forward = sign * ball.x
  const back = ['back', 'invert', 'overlap', 'pivot'].includes(role.duty)
  // Anchor the block around play, with less displacement for the last line.
  const slide = back ? .54 : .7
  let x = anchor[0] * half + (kickoff ? 0 : slide * forward + plan.line)
  let y = anchor[1] * side * (kickoff ? 1 : plan.width)
  let action: Intent['action'] = attacking ? 'support' : 'cover'
  let reason = attacking ? 'Offer a passing angle from my role.' : 'Stay goal-side and screen the central lane.'
  if (kickoff) {
    reason = 'Return to my own half and leave room for kickoff.'
    x = Math.min(x, -.8)
    if (!attacking && Math.hypot(x, y) < pitch.circle + .7) x = -pitch.circle - .7
  } else if (attacking) {
    if (role.duty === 'wing' || role.duty === 'overlap') reason = 'Keep the outside lane available for a switch.'
    if (role.duty === 'nine' || role.duty === 'inside') reason = 'Occupy the last line and threaten space beyond it.'
    if (role.duty === 'invert' && (enemy < 4 && forward < 0 || !cover)) {
      x = role.defend[0] * half + slide * forward
      y = role.defend[1] * side
      reason = 'Hold the back line until the inside lane is safe.'
    }
    if (role.duty === 'pivot' || role.duty === 'eight' || role.duty === 'false-nine') {
      x -= plan.support
      y += .22 * (ball.y * sign - y)
      reason = role.duty === 'false-nine' ? 'Drop into the space between lines.' : 'Show between opponents for a short exit.'
    }
    if (mark && nearest < 4) {
      // Move away from a seen marker, even when assigned a wide lane.
      y += sign * clamp((self.y - mark.y) * 1.5, -3, 3)
    }
  } else {
    y += .36 * (ball.y * sign - y)
    const gap = distance(self, ball)
    if (!restart && cover && gap < 4 + 9 * plan.press && enemy < 3.5 && ally > 1.5) {
      x = forward - 2
      y = ball.y * sign + .25 * (y - ball.y * sign)
      action = 'press'
      reason = 'Close the ball with a teammate covering behind me.'
    } else if (mark && nearest < 8 && sign * mark.x < forward + 3) {
      x = Math.min(x + 4, sign * (mark.x + .45 * mark.vx) - 1.4)
      y = sign * (mark.y + .45 * mark.vy)
      reason = 'Track the runner on the goal side of the passing lane.'
    }
  }
  const target = { x: sign * clamp(x, -half + 1, half - 1), y: sign * clamp(y, -side + 1, side - 1) }
  const facing = angle(self, ball)
  return { action, target, facing, swing: 0, reason }
}

// A role sets priorities. The common brain still chooses, turns, approaches,
// winds up and receives. The same effective boot and ball solver decide contact.
export function squadBrain(team: Team, home: Direction, pitch: Ground, plan: Plan,
  abilities: ReadonlyMap<number, Ability>, observe?: Observe): Brain {
  const sign = attacks(team, home)
  const roles = new Map(plan.roles.map(r => [r.number, r]))
  function contest(view: Belief, p: Runner) {
    if (!p.keeper) return true
    const b = view.ball!
    const goalDistance = pitch.length / 2 + sign * b.x
    // Challenge close to goal, or when the observed ball is entering that area.
    return (goalDistance < 13 && Math.abs(b.y) < 16) || distance(p, b) < 3
      || (sign * b.vx < -4 && goalDistance < 20 && Math.abs(b.y) < pitch.goalWidth)
  }
  return () => {
    let decide: ReturnType<Brain>
    return sight => {
      if (!decide) {
        const role = roles.get(sight.self.number)!
        const profile = abilities.get(role.number)
        decide = makeBrain(view => support(view, role, plan, sign, pitch), {
          pitch, homeDirection: home, ...profile, contest, record: observe,
          value(view, option, metres, risk, pressure) {
            if (option.action === 'pass') {
              // Reduce the short game's linear reward for distance. A long lane
              // trades progress for travel time, danger and uncertainty.
              const forward = sign * (option.aim.x - view.ball!.x)
              return -(.62 - .21 * plan.direct) * forward - .095 * metres
                - 2 * risk + 2.5 * pressure - Math.max(0, metres - 32) * .5
            }
            if (option.action === 'shoot') return .18 * Math.min(metres, 20)
            return 0
          }
        })()
      }
      return decide(sight)
    }
  }
}
