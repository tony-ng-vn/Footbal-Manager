// Where to look. A learned module for the brain's `attention` hook.
//
// Every few observations a player picks one thing to look at from a short
// list. The game's own gaze motor then turns the eyes and head towards it
// (105 degrees from the torso, 400 degrees per second) and the game's own
// sensor decides what that reveals. The module reads only the private
// belief it is handed. It never sees a player or a ball the sensor did not.
import { categorical, check, forward, type Mlp } from '../../core/mlp.ts'
import type { ModuleFactory } from '../../core/spec.ts'
import type { Action, Belief } from '../../../../src/small-match/model.ts'

export const options = ['ahead', 'ball', 'staleMate', 'staleOpponent', 'nearOpponent', 'left', 'right'] as const
export const observationSize = 29
const groups: Record<Action, number> = { receive: 0, chase: 1, carry: 2, pass: 2, shoot: 2, support: 3, cover: 4, press: 4,
  scan: 5, hold: 5 }
const reach = 105 * Math.PI / 180
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))

export type GazeParams = {
  net?: Mlp // observation -> one logit per option. Without it the module looks ahead (torso vision)
  fixed?: number // diagnostics: always hold this option
  rule?: number[] // small rule: 6 action groups x 7 options, then 7 urgency rates (see `ruleLogits`)
  every?: number // observations between choices, default 5 (a quarter second)
  safe?: boolean // default true: a look away from the ball stops where the ball would leave the view cone
  trace?: boolean // diagnostics: record every observation as [gaze offset, ball stale, ball missing, mates fresh, opponents fresh]
}

// Half-angle of the view cone the player can count on at this running
// speed. The sensor's cosine threshold is -0.35 + ability + 0.07 * speed.
// Abilities span about -0.12 to 0.07, so 0.1 is a cautious allowance.
const coneHalf = (speed: number) => Math.acos(clamp(-.25 + .07 * speed, -1, 1)) - 6 * Math.PI / 180

// A table of preferences by current action plus an urgency that grows with
// the time since each thing was last looked at. Interpretable and small
// enough for an evolution strategy.
export function ruleLogits(rule: readonly number[], group: number, since: readonly number[]) {
  const n = options.length
  return options.map((_, k) => rule[group * n + k] + rule[6 * n + k] * since[k])
}

export const create: ModuleFactory = (params: GazeParams | undefined, ctx) => {
  const net = params?.net && check(params.net, observationSize, options.length)
  const rule = params?.rule
  if (rule && rule.length !== 7 * options.length) throw new RangeError('Expected 49 rule numbers')
  const fixed = params?.fixed, every = params?.every ?? 5, safe = params?.safe ?? true
  const mates = ctx.env === '3v3' ? 2 : 10, rivals = ctx.env === '3v3' ? 3 : 11
  const half = ctx.pitch.length / 2
  // This player's own memory of its looking.
  const last = options.map(() => -1e9)
  let choice = 0, decided = -1e9

  function target(view: Belief, k: number): number | undefined {
    const { self, ball, others } = view
    if (k === 0) return
    const toBall = ball && Math.atan2(ball.y - self.y, ball.x - self.x)
    if (k === 1) return toBall
    let bearing: number | undefined
    if (k === 5) bearing = self.facing + reach
    else if (k === 6) bearing = self.facing - reach
    else {
      let best: Belief['others'][number] | undefined, score = -Infinity
      for (const p of others) {
        const mate = p.team === self.team
        if (mate !== (k === 2)) continue
        const d = Math.hypot(p.x - self.x, p.y - self.y)
        // Stalest first, nearer on ties. The nearest opponent ignores age.
        const s = k === 4 ? -d : p.age > 0 ? p.age - 1e-3 * d : -Infinity
        if (s > score) { score = s; best = p }
      }
      if (!best) return toBall
      bearing = Math.atan2(best.y - self.y, best.x - self.x)
    }
    if (safe && toBall !== undefined) {
      const room = coneHalf(Math.hypot(self.vx, self.vy))
      bearing = toBall + clamp(wrap(bearing - toBall), -room, room)
    }
    return bearing
  }

  return {
    attention(view, action) {
      const { self, ball, others, tick } = view
      const group = groups[action]
      let freshMates = 0, knownMates = 0, oldestMate = 0, freshRivals = 0, knownRivals = 0, oldestRival = 0, nearest = 10
      let staleMate = false, staleRival = false
      for (const p of others) {
        if (p.team === self.team) {
          knownMates++
          if (p.age <= .25) freshMates++
          if (p.age > 0) staleMate = true
          oldestMate = Math.max(oldestMate, p.age)
        } else {
          knownRivals++
          if (p.age <= .25) freshRivals++
          if (p.age > 0) staleRival = true
          oldestRival = Math.max(oldestRival, p.age)
          nearest = Math.min(nearest, Math.hypot(p.x - self.x, p.y - self.y))
        }
      }
      const offset = wrap((view.gaze ?? self.facing) - self.facing)
      if (params?.trace) ctx.record({ agent: self.id, tick, act: [choice], logp: 0,
        obs: [offset, ball ? Number(ball.age > 0) : 0, Number(!ball), freshMates / mates, freshRivals / rivals] })
      if (tick - decided >= every || tick < decided) {
        decided = tick
        const since = last.map(t => clamp((tick - t) / 20, 0, 2) / 2)
        const mask = [1, Number(!!ball), Number(staleMate), Number(staleRival), Number(knownRivals > 0), 1, 1]
        if (fixed !== undefined) choice = mask[fixed] ? fixed : 0
        else if (net || rule) {
          const speed = Math.hypot(self.vx, self.vy)
          const dx = ball ? ball.x - self.x : 0, dy = ball ? ball.y - self.y : 0, d = Math.hypot(dx, dy)
          const bearing = ball ? wrap(Math.atan2(dy, dx) - self.facing) : 0
          const closing = ball && d > 0 ? -(ball.vx * dx + ball.vy * dy) / d : 0
          const obs = [0, 0, 0, 0, 0, 0,
            Number(!!ball), ball ? ball.age / .85 : 1, Math.min(d, 40) / 20, Math.cos(bearing), Math.sin(bearing),
            clamp(closing / 10, -1, 1), speed / 6, offset / reach,
            freshMates / mates, knownMates / mates, oldestMate / 1.5,
            freshRivals / rivals, knownRivals / rivals, oldestRival / 1.5, nearest / 10,
            ...since, ctx.sign * self.x / half]
          obs[group] = 1
          const logits = net ? forward(net, obs) : ruleLogits(rule!, group, since)
          const picked = categorical(logits, ctx.rng, ctx.explore && !!net, mask)
          choice = picked.choice
          if (net && !params?.trace) ctx.record({ agent: self.id, tick, obs, act: [choice], logp: picked.logp, mask })
        } else choice = 0
      }
      last[choice] = tick
      const bearing = target(view, choice)
      return bearing === undefined || !Number.isFinite(bearing) ? undefined : bearing
    },
  }
}
