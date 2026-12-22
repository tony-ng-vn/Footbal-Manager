// Team DNA: a dozen interpretable numbers that set the levers the 3v3
// hand-written team already has. Each gene corrects an existing choice. No
// gene moves a player or the ball, and every gene at its default leaves the
// game's own team unchanged (checked in check.ts).
//
// One module serves three kinds of team:
//   { dna }                       one fixed style
//   { styles, switchAt }          a scripted opponent that changes style at a time
//   { styles, picker }            an adaptive team: a touchline coach picks a style
//
// In 11v11 only the on-ball genes apply (shoot, pass, direct), as a
// correction to the squad's own option values. Positions there come from
// the coach's plan and roles, so the off-ball genes have no counterpart.
import { readFileSync } from 'node:fs'
import { TICK_HZ } from '../../../../src/types.ts'
import { makeSupport } from '../../../../src/small-match/team.ts'
import { trackBall } from '../../../../src/small-match/perception/gaze.ts'
import type { Belief, Intent, Point, Support } from '../../../../src/small-match/model.ts'
import type { CoachView } from '../../../../src/eleven/coaching.ts'
import type { Hooks, ModuleFactory } from '../../core/spec.ts'

type Gene = { name: string, default: number, lo: number, hi: number }
export const genes: Gene[] = JSON.parse(readFileSync(new URL('./genes.json', import.meta.url), 'utf8')).genes
export type Dna = Record<string, number>
export const defaults: Dna = Object.fromEntries(genes.map(g => [g.name, g.default]))

// The coach scores each style as a linear function of a few running
// averages of the touchline sample and keeps the current style unless
// another clearly leads. Counts and territory only.
export type Picker = {
  weights: number[][] // one row per style: [bias, us, them, progress, pressure, behind]
  memory?: number // seconds over which samples are averaged, default 8
  margin?: number // lead needed to change style, default 0.25
  dwell?: number // seconds to keep a style before changing again, default 4
}
export type Params = { dna?: Dna, styles?: Dna[], names?: string[], switchAt?: number, picker?: Picker }
export const featureNames = ['bias', 'us', 'them', 'progress', 'pressure', 'behind']

type Coach = { tick: number, since: number, style: number, seen: number, f: number[] }
// One coach per team per match, shared by its three players. The touchline
// function is created once per team per match by the arena.
const coaches = new WeakMap<object, Coach>()

function clean(dna: Dna | undefined): Dna {
  const out = { ...defaults }
  for (const g of genes) {
    const value = dna?.[g.name]
    if (value === undefined) continue
    if (!Number.isFinite(value) || value < g.lo - 1e-9 || value > g.hi + 1e-9) throw new RangeError(`Gene ${g.name} out of range: ${value}`)
    out[g.name] = value
  }
  for (const key of Object.keys(dna ?? {})) if (!(key in defaults)) throw new RangeError('Unknown gene ' + key)
  return out
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(limit, x))

export const create: ModuleFactory = (params: Params, ctx) => {
  const small = ctx.env === '3v3'
  const list = (params.styles ?? [params.dna]).map(clean)
  if (!list.length) throw new RangeError('Supply dna or styles')
  const styles = list.map(dna => ({ dna, support: makeSupport({ range: dna.range, depth: dna.depth }) as Support }))
  const { picker, switchAt } = params
  if (picker && (picker.weights.length !== styles.length || picker.weights.some(w => w.length !== featureNames.length)))
    throw new RangeError('The picker needs one row of ' + featureNames.length + ' weights per style')
  const { sign, pitch } = ctx, half = pitch.length / 2, wide = pitch.width / 2
  const goal = { x: sign * half, y: 0 }

  function coach(): Coach | undefined {
    const key = ctx.touchline
    if (!picker || !key) return
    let c = coaches.get(key)
    if (!c) coaches.set(key, c = { tick: -1, since: 0, style: 0, seen: 0, f: featureNames.map(() => 0) })
    const view: CoachView | undefined = key()
    if (!view || view.tick === c.tick) return c
    c.tick = view.tick
    // A running average that starts as a plain mean, so the first samples count fully.
    const rate = Math.max(1 / (picker.memory ?? 8), 1 / ++c.seen)
    const sample = [1, +(view.possession === 'us'), +(view.possession === 'them'), view.progress, view.pressure / 3, view.behind / 3]
    c.f = c.f.map((x, i) => x + rate * (sample[i] - x))
    if (view.tick - c.since < (picker.dwell ?? 4) * TICK_HZ && c.seen > 1) return c
    const scores = picker.weights.map(w => w.reduce((sum, wi, i) => sum + wi * c!.f[i], 0))
    let best = c.style
    for (let k = 0; k < scores.length; k++) if (scores[k] > scores[best]) best = k
    if (best !== c.style && scores[best] - scores[c.style] > (picker.margin ?? .25)) {
      c.style = best
      c.since = view.tick
    }
    return c
  }
  // Which style applies at this tick. A fixed team has one.
  function now(tick: number) {
    if (styles.length === 1) return styles[0]
    if (switchAt !== undefined) return styles[tick >= switchAt * TICK_HZ ? 1 : 0]
    return styles[coach()?.style ?? 0]
  }
  const any = (test: (d: Dna) => boolean) => list.some(test)
  const label = params.names && styles.length > 1 ? (tick: number) => `[${params.names![styles.indexOf(now(tick))]}] ` : undefined

  const hooks: Hooks = !small ? {} : {
    // Off the ball: the hand-written destination, then nudged along the pitch
    // or stretched across it. Restarts keep their regulated positions.
    support(belief: Belief): Intent {
      const { dna, support } = now(belief.tick)
      let intent = support(belief)
      if (!belief.restart) {
        const { x, y } = intent.target
        if (intent.action === 'support' && (dna.push || dna.width))
          intent = { ...intent, target: { x: clamp(x + sign * dna.push, half - 1), y: clamp(y * (1 + dna.width), wide - 1) } }
        else if (intent.action === 'cover' && dna.line)
          intent = { ...intent, target: { x: clamp(x + sign * dna.line, half - 1), y } }
      }
      return label ? { ...intent, reason: label(belief.tick) + intent.reason } : intent
    },
  }
  const prior = ctx.base.options
  if (any(d => d.shoot !== 0 || d.pass !== 0 || d.direct !== 0)) hooks.value = (belief, kick, facts) => {
    const { dna } = now(belief.tick)
    const base = prior.value?.(belief, kick, facts) ?? facts.base
    // The hand-written shot value falls 0.6 per metre from goal.
    if (kick.action === 'shoot') return base + .6 * dna.shoot
    const gain = belief.ball ? distance(belief.ball, goal) - distance(kick.aim, goal) : 0
    return base + (kick.action === 'pass' ? dna.pass : 0) + dna.direct * gain
  }
  if (small && any(d => d.wait > 0)) {
    let asked = -9, since = 0
    hooks.release = (view, plan) => {
      const before = prior.release?.(view, plan) ?? 'go'
      const { dna } = now(view.tick)
      if (before !== 'go' || !(dna.wait > 0) || plan.action !== 'pass') return before
      // An opponent last seen a while ago may have closed in since.
      let nearest = Infinity
      for (const p of view.others) if (p.team !== view.self.team)
        nearest = Math.min(nearest, distance(p, view.self) - 2 * p.age)
      if (nearest <= dna.space) return 'go'
      if (view.tick - asked > 3) since = view.tick
      asked = view.tick
      return (view.tick - since) / TICK_HZ >= dna.wait ? 'go' : 'delay'
    }
  }
  if (small && any(d => d.press < 24)) hooks.contest = (belief, runner) => {
    const before = prior.contest?.(belief, runner) ?? true
    const { dna } = now(belief.tick), { ball } = belief
    if (!before || dna.press >= 24 || !ball) return before
    // A loose ball is always contested. Hold the shape only while an opponent has it at their feet.
    const held = belief.others.some(p => p.team !== belief.self.team && p.age < .5 && distance(p, ball) < 1.2)
    return !held || distance(runner, ball) <= dna.press
  }
  if (small && any(d => d.gaze >= .5)) hooks.attention = (belief, action) =>
    now(belief.tick).dna.gaze >= .5 ? trackBall(belief, action) : prior.attention?.(belief, action)
  return hooks
}
