import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { TICK_HZ as hz } from '../../../src/types.ts'
import { attacks } from '../../../src/small-match/rules/boundary.ts'
import { match, reference } from '../../../src/eleven/match.ts'

export const baseline = pathToFileURL(resolve('artifacts/intent/baseline/src/eleven/match.ts'))
export const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
const mean = a => a.length ? a.reduce((s, n) => s + n, 0) / a.length : null
const rate = (n, d) => d ? n / d : null
const round = x => x === null ? null : +x.toFixed(5)

function fixture(seed, setting, direction = 1) {
  const game = reference(seed)
  const [home, away] = game.teams
  game.homeDirection = direction
  if (setting === 'swap') [home.plan, away.plan] = [away.plan, home.plan]
  if (setting === 'roles') {
    // Keep the individuals and abilities. Exchange the wide back and winger duties.
    const a = home.plan.roles.find(r => r.number === 2), b = home.plan.roles.find(r => r.number === 7)
    ;[a.number, b.number] = [b.number, a.number]
  }
  if (setting === 'compact') Object.assign(away.plan, { width: .8, line: -2, press: .45 })
  if (setting === 'wide') Object.assign(away.plan, { width: 1.12, direct: .85, press: .95 })
  return { game, setting }
}

export function panel(group) {
  if (group === 'dev') return [
    fixture(83167, 'stock'), fixture(2201, 'stock'),
    fixture(9853000, 'stock', -1), fixture(9853001, 'roles'),
    fixture(9853002, 'swap'), fixture(9853003, 'swap', -1),
    fixture(9853004, 'compact'), fixture(9853005, 'wide', -1),
  ]
  if (group === 'validation') return [fixture(9853100, 'roles', -1), fixture(9853101, 'swap'),
    fixture(9853102, 'compact', -1), fixture(9853103, 'wide')]
  assert.equal(group, 'final')
  return Array.from({ length: 12 }, (_, i) => [1, -1].map(direction =>
    fixture(9853200 + i, (i >> 1) % 2 ? 'wide' : 'compact', direction))).flat()
}

// The evaluator reads true positions and control events after the match.
// None of the qualifying conditions or labels is supplied to the player.
export function supportRuns(frames) {
  const runs = []
  for (const [i, player] of frames[0].players.entries()) {
    if (player.keeper) continue
    for (let t = 0; t + hz < frames.length; t++) {
      const f = frames[t], p = f.players[i], intent = f.intents[i], target = intent.target
      if (f.restart || intent.action !== 'support' || p.speed < 3 || distance(p, f.ball) <= 5) continue
      const gap = distance(p, target)
      if (gap < 2.5 || f.players.some(q => q !== p && distance(p, q) < 3)) continue
      const ux = (target.x - p.x) / gap, uy = (target.y - p.y) / gap
      if (p.vx * ux + p.vy * uy < p.speed * Math.SQRT1_2) continue
      const projection = (from, to) => (to.x - from.x) * ux + (to.y - from.y) * uy
      let reason = 'continuing', elapsed = hz
      for (let k = 1; k <= hz; k++) {
        const next = frames[t + k], q = next.players[i], request = next.intents[i]
        if (distance(q, target) <= 1) reason = 'arrived'
        else if (next.restart || request.action !== 'support') reason = 'changedJob'
        else if (projection(q, request.target) <= -.5) reason = 'cancelled'
        else continue
        elapsed = k
        break
      }
      runs.push({ id: p.id, tick: t, reason, elapsed, progress: projection(p, frames[t + elapsed].players[i]),
        metres: projection(p, frames[t + hz].players[i]) })
      t += hz - 1
    }
  }
  return runs
}

export function losses(game, samples) {
  const events = [], recovery = []
  let last
  for (const { frame, events: batch } of samples) for (const e of batch) {
    if (e.kind === 'restart') last = undefined
    if (e.kind !== 'control' || last === e.team) continue
    const losing = last
    last = e.team
    if (losing === undefined) continue
    const start = frame.tick, end = start + 2 * hz
    events.push({ tick: start, time: e.time, id: e.player, losing })
    if (start < hz || end >= samples.length || samples.slice(start - hz, end + 1).some(s => s.frame.restart)) continue
    for (const [i, p] of frame.players.entries()) {
      if (p.keeper || p.team !== losing || samples[start - hz].frame.intents[i].action !== 'support') continue
      const sign = attacks(losing, game.homeDirection)
      let defend, drop
      for (let tick = start; tick <= end; tick++) {
        const f = samples[tick].frame
        if (['press', 'chase', 'cover'].includes(f.intents[i].action)) defend ??= (tick - start) / hz
        if (sign * (p.x - f.players[i].x) >= 2) drop ??= (tick - start) / hz
      }
      recovery.push({ tick: start, id: p.id, defend, drop })
    }
  }
  return { events, recovery }
}

export function score(game, samples) {
  const runs = supportRuns(samples.map(s => s.frame))
  const { events, recovery } = losses(game, samples)
  const contacts = samples.flatMap(s => s.events).filter(e => e.kind === 'touch' || e.kind === 'strike')
  const receiving = contacts.filter(e => e.action === 'receive')
  const supports = samples.reduce((n, s) => n + s.frame.intents.filter(i => i.action === 'support').length, 0)
  return { runs, events, recovery, supports, receives: receiving.length }
}

export function summary(rows) {
  const runs = rows.flatMap(r => r.runs), recovery = rows.flatMap(r => r.recovery)
  const n = reason => runs.filter(r => r.reason === reason).length
  return {
    openings: rows.length, supportTicks: rows.reduce((s, r) => s + r.supports, 0),
    starts: runs.length, cancelled: n('cancelled'), rate: round(rate(n('cancelled'), runs.length)),
    arrived: n('arrived'), changedJob: n('changedJob'), projectedM: round(mean(runs.map(r => r.metres))),
    beforeCancelM: round(mean(runs.filter(r => r.reason === 'cancelled').map(r => r.progress))),
    losses: rows.reduce((s, r) => s + r.events.length, 0), recoveries: recovery.length,
    defendS: round(mean(recovery.map(r => r.defend ?? 2))), censoredDefend: recovery.filter(r => r.defend === undefined).length,
    dropS: round(mean(recovery.map(r => r.drop ?? 2))), censoredDrop: recovery.filter(r => r.drop === undefined).length,
    receiveContacts: rows.reduce((s, r) => s + r.receives, 0),
  }
}

export function run(group, simulate = match) {
  const results = panel(group).map(({ game, setting }) => {
    const samples = [...simulate(game, { seconds: 36 })]
    assert.equal(samples.length, 36 * hz + 1)
    assert.equal(samples.at(-1).frame.players.length, 22)
    const data = score(game, samples)
    return { seed: game.seed, direction: game.homeDirection, setting, ...data }
  })
  return { group, total: summary(results), rows: results.map(({ seed, direction, setting, ...r }) =>
    ({ seed, direction, setting, ...summary([r]) })),
    plans: Object.fromEntries([...new Set(results.map(r => r.setting))].map(setting =>
      [setting, summary(results.filter(r => r.setting === setting))])) }
}

if (import.meta.main) {
  const [group, variant, path] = process.argv.slice(2)
  assert(['stock', 'candidate'].includes(variant))
  const result = run(group, variant === 'stock' ? (await import(baseline)).match : match)
  if (path) writeFileSync(path, JSON.stringify(result, null, 2) + '\n')
  console.log(JSON.stringify(result.total))
  console.table(result.rows.map(({ seed, setting, direction, starts, cancelled, projectedM, losses, recoveries, defendS, dropS }) =>
    ({ seed, setting, direction, starts, cancelled, projectedM, losses, recoveries, defendS, dropS })))
}
