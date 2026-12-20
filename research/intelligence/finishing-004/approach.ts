// One offline counterfactual. The policy can see its own body, its belief and the aim.
// Only the separate evaluator below can see true contacts and future frames.
import { isDeepStrictEqual } from 'node:util'
import { fileURLToPath } from 'node:url'
import { TICK_HZ } from '../../../src/types.ts'
import { OFFSET } from '../../../src/possession.ts'
import { cos, sin } from '../../../src/small-match/angles.ts'
import { contactDistance, type Belief, type Intent } from '../../../src/small-match/model.ts'
import { roll } from '../../../src/small-match/perception/sight.ts'
import { loadActor } from './individual.ts'
import { finishAt, lookAhead, type Actor } from './policy.ts'
import { moments, replayShot, swapApproach, type Moment } from './transfer.ts'

export function adjustStep(view: Belief, intent: Intent, h: number): Intent {
  if (!view.ball || !h) return intent
  const p = view.self, estimate = roll(view.ball, h)
  const reach = OFFSET + contactDistance
  const dx = estimate.x - (p.x + p.vx * h + reach * cos(intent.facing))
  const dy = estimate.y - (p.y + p.vy * h + reach * sin(intent.facing))
  // Match the 9 m/s² steering budget in this build. Change a target, never a velocity.
  const length = Math.hypot(dx, dy)
  if (!length) return intent
  const k = Math.min(1, .5 * 9 * h * h / length)
  return { ...intent, target: { x: intent.target.x + k * dx, y: intent.target.y + k * dy } }
}

export function attempt(shot: Moment, net: Actor, adjust: boolean, inspect?: Parameters<typeof replayShot>[2]) {
  let request = false, aligned = false, prepared = false, hit = false, powered = false
  let stop = -1, contact: number | undefined, nearest = Infinity, maxChange = 0
  let firstRequest: number | undefined, firstReady: number | undefined, maxPrepared = 0
  const { index, tick } = shot.point
  const result = replayShot(shot, (view, aim) => {
    const original = finishAt(view, net, aim)
    if (!adjust) return original
    const h = lookAhead(view, net.forecast)
    const changed = adjustStep(view, original, h)
    const d = Math.hypot(changed.target.x - original.target.x, changed.target.y - original.target.y)
    if (!Number.isFinite(d) || d > .5 * 9 * h * h + 1e-10 ||
        changed.swing !== original.swing || changed.facing !== original.facing)
      throw Error('Intervention changed more than the bounded step')
    maxChange = Math.max(maxChange, d)
    return changed
  }, (replay, through) => {
    inspect?.(replay, through)
    stop = through + 1
    const event = replay.events.find(e => e.kind !== 'control')
    if (event && event.time < stop / TICK_HZ && (event.kind === 'strike' || event.kind === 'touch')) {
      contact = event.time - tick / TICK_HZ
      hit = event.player === shot.first.self.id
      powered = hit && event.kind === 'strike'
    }
    for (const f of replay.frames) {
      if (f.tick >= stop || (event && f.tick / TICK_HZ > event.time)) break
      const p = f.players[index], intent = f.intents[index], boot = f.boots[index]
      if (intent.swing > 0) firstRequest ??= (f.tick - tick) / TICK_HZ
      if (boot.swing > 0) firstReady ??= (f.tick - tick) / TICK_HZ
      maxPrepared = Math.max(maxPrepared, boot.swing)
      request ||= intent.swing > 0
      aligned ||= intent.swing > 0 && boot.plant !== 0 && cos(intent.facing - p.facing) >= cos(.2)
      prepared ||= boot.swing > 0
      nearest = Math.min(nearest, Math.hypot(boot.x - f.ball.x, boot.y - f.ball.y))
    }
  })
  if (stop <= tick || !Number.isFinite(nearest) || (hit && !result.first))
    throw Error('Inconsistent contact window at ' + tick)
  return { request, aligned, prepared, hit, powered, first: result.first, direct: result.direct,
    nearest, duration: (stop - tick) / TICK_HZ, contact, maxChange, firstRequest, firstReady, maxPrepared }
}

function pair(seed: number, shot: Moment, actor: Actor) {
  const { self: p, ball } = shot.first
  if (!ball) throw Error('No ball belief for a shot intention')
  const closing = (p.vx - ball.vx) * (ball.x - p.x) + (p.vy - ball.vy) * (ball.y - p.y) > 0
  const fast = Math.hypot(p.vx, p.vy) > 2
  const base = attempt(shot, actor, false), change = attempt(shot, actor, true)
  return { seed, tick: shot.point.tick, player: p.id, fast, closing, base, change }
}

type Pair = ReturnType<typeof pair>
const measures = ['request','aligned','prepared','hit','powered','first','direct'] as const

// Collapse all observations from a single opening, including side swaps,
// into one residual. Empty opening seeds remain in the comparison.
export function paired<T extends { seed: number }>(rows: T[], start: number, games: number, change: (row: T) => number) {
  if (!rows.length || games < 2) throw Error('Need eligible opportunities across an opening panel')
  const n = rows.length
  const diff = rows.map(change)
  const mean = diff.reduce((a, b) => a+b, 0) / n
  const residual = Array<number>(games).fill(0)
  for (const [i, r] of rows.entries()) residual[r.seed-start] += diff[i] - mean
  const half = 1.96 * Math.hypot(...residual) * Math.sqrt(games/(games-1)) / n
  return { rescued: diff.filter(d => d > 0).length, lost: diff.filter(d => d < 0).length,
    changePP: 100*mean, intervalPP: [100*(mean-half), 100*(mean+half)] }
}

function report(rows: Pair[], start: number, games: number) {
  const n = rows.length
  function contrast(key: 'hit' | 'direct') {
    return paired(rows, start, games, r => Number(r.change[key]) - Number(r.base[key]))
  }
  const counts = (side: 'base' | 'change') =>
    Object.fromEntries(measures.map(key => [key, rows.filter(r => r[side][key]).length]))
  return { n, base: counts('base'), change: counts('change'), hit: contrast('hit'), direct: contrast('direct') }
}

export function compareSteps(actor: Actor, start: number, games: number) {
  const rows: Pair[] = [], swapped: Pair[] = []
  let stationary = 0
  for (let seed = start; seed < start + games; seed++) {
    const panel = moments(seed)
    for (const shot of panel) {
      rows.push(pair(seed, shot, actor))
      if (!shot.first.self.vy) { stationary++; continue }
      const other = swapApproach(shot)
      if (other) swapped.push(pair(seed, other, actor))
    }
    if (panel.length && seed === start && !isDeepStrictEqual(rows[0], pair(seed, panel[0], actor)))
      throw Error('Non-repeatable first approach')
  }
  const all = report(rows, start, games)
  const stress = swapped.length ? report(swapped, start, games) : null
  // Explain the original paired result without using it to tune the player.
  const gained = rows.filter(r => r.change.hit && !r.base.hit)
  const lost = rows.filter(r => r.base.hit && !r.change.hit)
  const lostGoals = rows.filter(r => r.base.direct && !r.change.direct)
  const breakdown = {
    gainsPowered: gained.filter(r => r.change.powered).length,
    gainsScoring: gained.filter(r => r.change.direct).length,
    lossesPowered: lost.filter(r => r.base.powered).length,
    lostGoalsBothPowered: lostGoals.filter(r => r.base.powered && r.change.powered).length,
    lostGoalsWithoutFirstContact: lostGoals.filter(r => r.base.hit && !r.change.hit).length,
  }
  const subset = (test: (r: Pair) => boolean) => {
    const group = rows.filter(test)
    return group.length ? report(group, start, games) : null
  }
  return { start, games, all, fast: subset(r => r.fast), slow: subset(r => !r.fast),
    closing: subset(r => r.closing), notClosing: subset(r => !r.closing),
    swapped: stress, noLateralSpeed: stationary, changedPlan: rows.length - stationary - swapped.length, breakdown,
    maxStepChange: Math.max(...rows.map(r => r.change.maxChange)),
    miss: rows.find(r => r.base.request && r.base.prepared && !r.base.hit),
    rescue: gained[0], loss: lost[0],
    passes: all.hit.intervalPP[0] > 0 && all.direct.rescued >= all.direct.lost &&
      stress !== null && stress.hit.rescued >= stress.hit.lost }
}

if (import.meta.main) {
  const mode = process.argv[2] ?? 'development'
  if (!['development','validation','confirm'].includes(mode)) throw Error('Expected development, validation or confirm')
  const record = loadActor(fileURLToPath(new URL('open-play.json', import.meta.url)), 'match')
  const base = mode === 'development' ? compareSteps(record.actor, 1450, 24) : compareSteps(record.actor, 6045000, 64)
  console.log(JSON.stringify(base))
  if (mode === 'confirm' && base.passes) console.log(JSON.stringify(compareSteps(record.actor, 6045100, 64)))
}
