// 03 · When to start the kick (the `release` hook). At the first request to
// swing, a small network chooses between kicking now, holding the swing for one
// look, or holding it and choosing a new kick at the next look. Port of
// research/rl/experiments/03-release-timing-ppo/{release,features,policy}.ts and
// the study features in research/small-match/release/policy.ts, evaluation only.
import { cos, sin } from '../../small-match/angles.ts'
import { arrival } from '../../small-match/perception/reach.ts'
import type { Belief, Intent, Pitch } from '../../small-match/model.ts'
import { TICK_HZ } from '../../types.ts'
import { argmax, check, forward, type Mlp } from '../mlp.ts'
import type { Factory } from '../types.ts'

// The study's features, written for a pass. They read only the aim, the swing
// and the requested facing, which every kick has.
function study(view: Belief, plan: Intent) {
  const { self, ball, others } = view
  if (!ball || !plan.aim) throw Error('Expected a kick with a visible target')
  const { aim } = plan
  const ux = cos(plan.facing), uy = sin(plan.facing)
  const along = (x: number, y: number) => ux * x + uy * y
  const across = (x: number, y: number) => ux * y - uy * x
  const dx = ball.x - self.x, dy = ball.y - self.y
  const x = along(dx, dy), y = across(dx, dy)
  const v = along(self.vx - ball.vx, self.vy - ball.vy)
  const w = across(self.vx - ball.vx, self.vy - ball.vy)
  const d = Math.hypot(aim.x - ball.x, aim.y - ball.y)
  const body = [
    x - 1, Math.abs(y) * 5, v / 4, Math.abs(w) / 3, Math.abs(y - .1 * w) * 3,
    (x - .1 * v - .6) * 2, Math.abs(sin(self.facing - plan.facing)),
    cos(self.facing - plan.facing), along(ball.vx, ball.vy) / 3, Math.abs(across(ball.vx, ball.vy)) / 3,
    plan.swing / 10, d / 12, +view.justTouched,
  ]
  const rivals = others.filter(p => p.team !== self.team)
  const mates = others.filter(p => p.team === self.team)
  const distanceToAim = (p: typeof others[number]) => Math.hypot(p.x - aim.x, p.y - aim.y)
  const mate = mates.sort((a, b) => distanceToAim(a) - distanceToAim(b))[0]
  const pressure = Math.max(0, ...rivals.map(p => 1 - Math.hypot(p.x - ball.x, p.y - ball.y) / 3 - p.age))
  const space = (t: number) => {
    let near = 6, lane = 4, end = 6
    for (const p of rivals) {
      const x = p.x + t * p.vx - ball.x, y = p.y + t * p.vy - ball.y
      const a = along(x, y), b = across(x, y)
      const uncertainty = 3 * p.age
      near = Math.min(near, Math.hypot(x, y) + uncertainty)
      lane = Math.min(lane, Math.hypot(a - Math.min(d, Math.max(0, a)), b) + uncertainty)
      end = Math.min(end, Math.hypot(a - d, b) + uncertainty)
    }
    return [near / 6, lane / 4, end / 6]
  }
  const now = space(0), ahead = space(.25)
  const context = [pressure, rivals.length / 3, ...now, ...ahead,
    ...ahead.map((a, i) => 2 * (a - now[i])), mate ? distanceToAim(mate) / 4 : 1,
    mate?.age ?? 1, mate ? along(mate.vx, mate.vy) / 6 : 0, mate ? Math.abs(across(mate.vx, mate.vy)) / 6 : 0]
  return { body, context }
}

// One player's memory of its own recent release decisions.
type Wait = { since: number, last: number, deferred: boolean, reach: number, lane: number, count: number }
const blank = (): Wait => ({ since: -1, last: -1000, deferred: false, reach: 0, lane: 0, count: 0 })

export const size = 39
const LANE = 16, WAITED = 34, ARRIVAL = 35 // laneNow, waited, rivalArrival
const continuing = (wait: Wait, tick: number) => wait.deferred && tick - wait.last <= 10

function observe(view: Belief, plan: Intent, sign: number, pitch: Pitch, wait: Wait) {
  const { body, context } = study(view, plan)
  const ball = view.ball!
  let reach = 3
  for (const p of view.others) if (p.team !== view.self.team) reach = Math.min(reach, arrival(p, ball) + p.age)
  const waited = continuing(wait, view.tick) ? Math.min(2, (view.tick - wait.since) / TICK_HZ) : 0
  const second = view.tick - wait.last <= 5
  const lane = context[LANE - body.length]
  return [...body, ...context,
    +(plan.action === 'pass'), +(plan.action === 'shoot'), +(plan.action === 'carry'),
    sign * ball.x / (pitch.length / 2), Math.abs(ball.y) / (pitch.width / 2),
    Math.hypot(sign * pitch.length / 2 - ball.x, ball.y) / pitch.length,
    waited, reach / 3,
    +second, second ? 4 * (reach - wait.reach) : 0, second ? 4 * (lane - wait.lane) : 0]
}

function remember(wait: Wait, tick: number, obs: readonly number[], deferred: boolean) {
  if (!deferred) wait.count = 0
  else if (continuing(wait, tick)) wait.count++
  else { wait.since = tick; wait.count = 1 }
  wait.deferred = deferred
  wait.last = tick
  wait.reach = 3 * obs[ARRIVAL]
  wait.lane = obs[LANE]
}

const choices = ['go', 'delay', 'reconsider'] as const
// A threshold rule: wait while the lane is tight and the nearest sighted
// opponent is still at least `arrival` seconds from the ball.
type Rule = { lane: number, arrival: number, wait?: number, defer?: 'delay' | 'reconsider' }
export type Params = { net?: Mlp, rule?: Rule, kicks?: string[], maxWait?: number }

export const create: Factory = (params: Params | undefined, ctx) => {
  const p = params ?? {}
  const net = p.net && check(p.net, size)
  const outputs = net ? net.layers.at(-1)!.b.length : 2
  if (outputs !== 2 && outputs !== 3) throw new RangeError('Expected logits for two or three choices')
  const kicks = new Set(p.kicks ?? ['pass'])
  const maxWait = p.maxWait ?? 1
  const rule = p.rule
  const choose = (obs: readonly number[]) => {
    if (net) return argmax(forward(net, obs))
    const { lane, arrival, wait = maxWait } = rule!
    const defer = obs[LANE] < lane && 3 * obs[ARRIVAL] > arrival && obs[WAITED] < wait - 1e-9
    return defer ? rule!.defer === 'reconsider' ? 2 : 1 : 0
  }
  const wait = blank()
  const base = ctx.base.options.release
  return {
    release(view, plan) {
      const before = base?.(view, plan) ?? 'go'
      if (before !== 'go' || !(net || rule) || !kicks.has(plan.action)) return before
      const obs = observe(view, plan, ctx.sign, ctx.pitch, wait)
      if (!(obs[WAITED] < maxWait - 1e-9)) { // a wait this long must end with a swing
        remember(wait, view.tick, obs, false)
        return 'go'
      }
      const choice = choose(obs)
      remember(wait, view.tick, obs, choice !== 0)
      return choices[choice]
    },
  }
}
