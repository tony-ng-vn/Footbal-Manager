import { registerHooks } from 'node:module'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { match as stock, reference, type Fixture } from '../../src/eleven/match.ts'
import { TICK_HZ } from '../../src/types.ts'
import type { Adjustment, CoachView, Plan } from '../../src/eleven/coaching.ts'
import type { MatchFrame } from '../../src/small-match/model.ts'
import { collector } from '../rl/core/metrics.ts'
import { windowSampler, endSecond } from './windows.ts'
import { observe, signals, type Reading, type Signals } from './observations.ts'
import { wrappers } from './coach.ts'

// Keep the original module cached separately for parity and all other consumers.
async function instrument() {
  const url = new URL('../../src/eleven/match.ts?pilot', import.meta.url).href
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (context.parentURL === url && specifier === './coaching.ts')
        return { url: new URL('./coach.ts', import.meta.url).href, shortCircuit: true }
      return next(specifier, context)
    }
  })
  try { return (await import(url)).match as typeof stock }
  finally { hook.deregister() }
}

export const replay = await instrument()

export function fixture(seed: number, swap: boolean, reverse = false) {
  const game = reference(seed)
  if (reverse) game.teams.reverse()
  if (swap) {
    const roster = game.teams[1].roster
    const a = roster.find(p => p.number === 7)!, b = roster.find(p => p.number === 11)!
    for (const k of ['peripheral', 'lead'] as const) [a[k], b[k]] = [b[k], a[k]]
  }
  return game
}

export function parity(game: Fixture) {
  const copy = structuredClone(game)
  let observed = 0
  wrappers.set(copy.teams[0].plan, coach => ({
    plan: coach.plan,
    observe(view) { observed++; return coach.observe(view) }
  }))
  const digest = (run: typeof stock, fixture: Fixture) => {
    const hash = createHash('sha256')
    for (const sample of run(fixture)) hash.update(JSON.stringify(sample))
    return hash.digest('hex')
  }
  assert.equal(digest(stock, game), digest(replay, copy))
  assert(observed > 0, 'Coach hook did not run')
}

const steps = { press: .12, direct: .12, width: .08 }
const keys = Object.keys(steps) as (keyof typeof steps)[]
export const menu = ['hold', 'accept', ...keys.flatMap(k => [k + '+', k + '-'])]

type Offer = Pick<Adjustment, 'tick' | 'key' | 'before' | 'after'>

export function intervene(plan: Plan, proposal: Offer, arm: string) {
  assert(menu.includes(arm))
  if (arm === 'accept') return
  plan[proposal.key] = proposal.before
  if (arm === 'hold') return
  const key = keys.find(k => arm.startsWith(k))!
  const target = plan[key] + (arm.endsWith('+') ? 1 : -1) * steps[key]
  assert(target >= (key === 'width' ? .8 : 0) && target <= (key === 'width' ? 1.2 : 1))
  plan[key] = target
}

type BoxFrame = Pick<MatchFrame, 'control' | 'ball' | 'restart'> & {
  players: Pick<MatchFrame['players'][number], 'id' | 'team'>[]
}

export function visits(pitch: Fixture['pitch']) {
  let active: number | undefined
  const entries = [0, 0]
  return {
    entries,
    read(frame: BoxFrame, sign: number) {
      const { x, y } = frame.ball
      const depth = Math.abs(x)
      if (frame.restart || depth < pitch.length / 2 - pitch.boxDepth ||
        depth > pitch.length / 2 || Math.abs(y) > pitch.boxWidth / 2) {
        active = undefined
        return
      }
      const team = sign * x > 0 ? 0 : 1
      if (active !== team && frame.control && frame.players.some(p => p.id === frame.control && p.team === team)) {
        entries[team]++
        active = team
      }
    }
  }
}

// Only public prefix information is visible to the policy. The fixture plan
// is still the initial plan because makeCoach mutates its private clone.
export function summary(game: Fixture, score: number[], views: CoachView[], proposal: Offer) {
  const { tick, ...now } = views.at(-1)!
  const { roles: _, ...plan } = game.teams[0].plan
  function phase(side: 'us' | 'them') {
    const recent = views.filter(v => v.tick > tick - 30 * TICK_HZ &&
      v.possession === side && v.progress < 0).slice(-6)
    return {
      seen: recent.length,
      risk: recent.filter(v => side === 'us' ? v.pressure >= 2 : v.behind > 0).length,
      oldestAgeS: recent.length ? (tick - recent[0].tick) / TICK_HZ : null
    }
  }
  return {
    v: 1, period: 1, secondsLeft: 2 * game.halfSeconds - tick / TICK_HZ, goalDiff: score[0] - score[1],
    plan, baseline: { support: plan.support, line: plan.line }, now, buildUp: phase('us'), defence: phase('them'),
    cooldownS: 0, allowed: ['hold', proposal.key === 'support' ? 'support_plus_3m' : 'line_minus_4m']
  }
}

export type State = ReturnType<typeof summary> & { signals?: Signals, triggered?: boolean }

export function branch(game: Fixture, arm: string, capture?: (state: State) => void, later = false) {
  // A fork always starts from kickoff. Never seek the viewer or clone just the bodies.
  const deadline = later ? endSecond : 120
  assert(game.halfSeconds > deadline + 420 && game.homeDirection === 1 && game.offside)
  assert(menu.includes(arm))
  const plan = game.teams[0].plan
  const hash = createHash('sha256')
  const box = visits(game.pitch)
  let proposal: Offer | undefined
  const sampleWindow = windowSampler(plan, game.seed)
  const history: Reading[] = []
  let active: Plan, triggered = false
  const views: CoachView[] = []
  wrappers.set(plan, coach => ({
    plan: coach.plan,
    observe(view) {
      if (proposal) return
      views.push(view)
      const change = coach.observe(view)
      proposal = later ? sampleWindow(view, coach.plan, change) : change
      if (!proposal) return change
      triggered = !!change
      active = { ...coach.plan, [proposal.key]: proposal.before }
      coach.plan[proposal.key] = proposal.after
      intervene(coach.plan, proposal, arm)
      if (arm === 'accept') return change
    }
  }))
  let stats = collector(game.pitch)
  const windows = []
  let prefix = ''
  try {
    for (const sample of replay(game, { seconds: deadline + 420 })) {
      const { frame, events } = sample
      if (later && views.at(-1)?.tick === frame.tick) history.push(observe(views.at(-1)!, frame))
      if (!proposal) {
        hash.update(JSON.stringify(sample))
        box.read(frame, game.homeDirection)
        if (frame.tick >= deadline * TICK_HZ) return null
        continue
      }
      const elapsed = (frame.tick - proposal.tick) / TICK_HZ
      if (elapsed === 0) {
        const state: State = summary(game, frame.score, views, proposal)
        if (later) {
          const { roles: _, ...current } = active!
          state.plan = current
          state.triggered = triggered
          state.signals = signals(history)
        }
        capture?.(state)
        // The frame already has this tick's new intentions. Hash only pre-action data.
        const { intents: _, ...physical } = frame
        prefix = hash.update(JSON.stringify({ physical, events, views, proposal })).digest('hex')
        box.read(frame, game.homeDirection)
        box.entries.fill(0)
        continue
      }
      stats.frame(frame, game.homeDirection)
      stats.events(events)
      box.read(frame, game.homeDirection)
      if (![60, 180, 300, 420].includes(elapsed)) continue
      const { metrics } = stats.result()
      const [us, them] = metrics
      windows.push({ seconds: elapsed === 420 ? 120 : elapsed,
        territory: us.territory, entries: [...box.entries], shots: [us.shots, them.shots], goals: [us.goals, them.goals] })
      if (elapsed === 300) {
        stats = collector(game.pitch)
        box.entries.fill(0)
      }
      if (elapsed === 420) break
    }
  } finally { wrappers.delete(plan) }
  assert(proposal)
  assert.equal(windows.length, 4)
  return { prefix, proposal, arm, windows }
}
