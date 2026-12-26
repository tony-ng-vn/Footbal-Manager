import { registerHooks } from 'node:module'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { match as stock, reference, type Fixture } from '../../src/eleven/match.ts'
import { TICK_HZ } from '../../src/types.ts'
import type { Adjustment, CoachView, Plan } from '../../src/eleven/coaching.ts'
import type { MatchFrame } from '../../src/small-match/model.ts'
import { collector } from '../rl/core/metrics.ts'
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

export function fixture(seed: number, swap: boolean) {
  const game = reference(seed)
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

export function intervene(plan: Plan, proposal: Adjustment, arm: string) {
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

export function branch(game: Fixture, arm: string) {
  // A fork always starts from kickoff. Never seek the viewer or clone just the bodies.
  assert(game.halfSeconds > 540, 'This opening pilot must finish before halftime')
  assert(menu.includes(arm))
  const plan = game.teams[0].plan
  const hash = createHash('sha256')
  const box = visits(game.pitch)
  let proposal: Adjustment | undefined
  const views: CoachView[] = []
  wrappers.set(plan, coach => ({
    plan: coach.plan,
    observe(view) {
      if (proposal) return
      views.push(view)
      proposal = coach.observe(view)
      if (!proposal) return
      intervene(coach.plan, proposal, arm)
      if (arm === 'accept') return proposal
    }
  }))
  let stats = collector(game.pitch)
  const windows = []
  let prefix = ''
  try {
    for (const sample of replay(game, { seconds: 120 + 420 })) {
      const { frame, events } = sample
      if (!proposal) {
        hash.update(JSON.stringify(sample))
        box.read(frame, game.homeDirection)
        if (frame.tick >= 120 * TICK_HZ) return null
        continue
      }
      const elapsed = (frame.tick - proposal.tick) / TICK_HZ
      if (elapsed === 0) {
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
