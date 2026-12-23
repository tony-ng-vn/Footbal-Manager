// 08 · Team DNA: a dozen interpretable numbers that set levers the 3v3
// hand-written team already has (support range and depth, pushing up,
// width, the line, shooting range, pass preference, directness, patience,
// pressing distance, ball tracking). Every gene at its default is the game's
// own team. In 11v11 only the on-ball genes apply (shoot, pass, direct).
// Port of research/rl/experiments/08-selfplay-league/dna.ts for a fixed style
// ({ dna }) or a scripted change of style ({ styles, switchAt }). The adaptive
// picker needs research's touchline view and is not available here.
import { TICK_HZ } from '../../types.ts'
import { makeSupport } from '../../small-match/team.ts'
import { trackBall } from '../../small-match/perception/gaze.ts'
import type { Belief, Intent, Point, Support } from '../../small-match/model.ts'
import type { Factory, Hooks } from '../types.ts'

type Gene = { name: string, default: number, lo: number, hi: number }
// research/rl/experiments/08-selfplay-league/genes.json, without its notes. tests/learned.test.ts keeps them equal.
export const genes: Gene[] = [
  { name: 'range', default: 7, lo: 4, hi: 12 },
  { name: 'depth', default: 0.42, lo: 0.08, hi: 0.92 },
  { name: 'push', default: 0, lo: -8, hi: 8 },
  { name: 'width', default: 0, lo: -0.5, hi: 1 },
  { name: 'line', default: 0, lo: -6, hi: 8 },
  { name: 'shoot', default: 0, lo: -8, hi: 20 },
  { name: 'pass', default: 0, lo: -3, hi: 3 },
  { name: 'direct', default: 0, lo: -0.6, hi: 1.2 },
  { name: 'wait', default: 0, lo: 0, hi: 1.5 },
  { name: 'space', default: 1.2, lo: 0.4, hi: 4 },
  { name: 'press', default: 24, lo: 2, hi: 24 },
  { name: 'gaze', default: 0, lo: 0, hi: 1 },
]
export type Dna = Record<string, number>
const defaults: Dna = Object.fromEntries(genes.map(g => [g.name, g.default]))
export type Params = { dna?: Dna, styles?: Dna[], names?: string[], switchAt?: number }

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

export const create: Factory = (params: Params, ctx) => {
  const small = ctx.env === '3v3'
  const list = (params.styles ?? [params.dna]).map(clean)
  if (!list.length) throw new RangeError('Supply dna or styles')
  const styles = list.map(dna => ({ dna, support: makeSupport({ range: dna.range, depth: dna.depth }) as Support }))
  const { switchAt } = params
  // The adaptive team's coach reads research's touchline view, which the game does not hand to learned teams.
  if ((params as { picker?: unknown }).picker) throw new RangeError('team-dna: the adaptive picker runs in research only')
  if (styles.length > 1 && switchAt === undefined) throw new RangeError('team-dna: several styles need switchAt')
  const { sign, pitch } = ctx, half = pitch.length / 2, wide = pitch.width / 2
  const goal = { x: sign * half, y: 0 }

  // Which style applies at this tick. A fixed team has one.
  function now(tick: number) {
    if (styles.length === 1) return styles[0]
    if (switchAt !== undefined) return styles[tick >= switchAt * TICK_HZ ? 1 : 0]
    return styles[0]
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
