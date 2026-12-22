import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { TICK_HZ as hz } from '../../../src/types.ts'
import { attacks } from '../../../src/small-match/rules/boundary.ts'
import { match } from '../../../src/eleven/match.ts'
import { baseline, panel, distance, losses } from './evaluate.mjs'

// Retrospective only. A controller never receives a ground truth control label.
// Require the actual winner and ball to be in this player's fresh view together,
// close and moving together. Geography alone does not imply a known loss.
export function response(game, simulate) {
  const observed = []
  const samples = [...simulate(game, { seconds: 36, observe(view) {
    const { self, others, ball, tick } = view
    if (self.keeper || !ball || ball.age || view.restart) return
    for (const p of others) {
      if (p.age || p.team === self.team || distance(p, ball) >= .85 || Math.hypot(p.vx - ball.vx, p.vy - ball.vy) >= 1.6) continue
      const row = observed[tick] ??= new Map()
      const seen = row.get(self.id) ?? []
      seen.push(p.id)
      row.set(self.id, seen)
    }
  } })]
  const { events, recovery } = losses(game, samples)
  return recovery.map(({ id, tick }) => {
    const { id: winner, losing } = events.find(e => e.tick === tick)
    const i = samples[0].frame.players.findIndex(p => p.id === id)
    const sign = attacks(losing, game.homeDirection)
    let seen
    for (let t = tick; t <= tick + hz; t++) {
      const f = samples[t].frame
      if (f.control !== winner) break
      if (observed[t]?.get(id)?.includes(winner)) { seen = t; break }
    }
    const row = { id, tick, winner, seen }
    if (seen === undefined) return row
    let defend, react
    for (let t = seen; t <= seen + hz; t++) {
      const f = samples[t].frame, intent = f.intents[i], p = f.players[i]
      if (['press', 'cover', 'chase'].includes(intent.action)) defend ??= t - seen
      if (defend !== undefined || (intent.action === 'support' && sign * (intent.target.x - p.x) < -.5))
        react ??= t - seen
    }
    return { ...row, defend, react, atSight: samples[seen].frame.intents[i].action }
  })
}

export function summarize(rows) {
  const visible = rows.filter(r => r.seen !== undefined)
  return { total: rows.length, visible: visible.length, stillSupporting: visible.filter(r => r.atSight === 'support').length,
    defensiveByTwoTicks: visible.filter(r => r.defend <= 2).length,
    defendingOrTrackingByTwoTicks: visible.filter(r => r.react <= 2).length,
    delayed: visible.filter(r => !(r.react <= 2)).length }
}

if (import.meta.main) {
  const [group, mode, path] = process.argv.slice(2)
  assert(['stock', 'candidate'].includes(mode))
  const simulate = mode === 'stock' ? (await import(baseline)).match : match
  const rows = panel(group).flatMap(({ game, setting }) =>
    response(game, simulate).map(r => ({ seed: game.seed, direction: game.homeDirection, setting, ...r })))
  const total = summarize(rows)
  if (path) writeFileSync(path, JSON.stringify({ total, rows }) + '\n')
  console.log(total)
}
