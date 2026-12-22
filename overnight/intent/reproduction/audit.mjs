import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { TICK_HZ as hz } from '../../../src/types.ts'
import { match } from '../../../src/eleven/match.ts'
import { baseline, panel, distance } from './evaluate.mjs'

// The audit used overlapping pairs of whole-second displacements, not
// instantaneous body yaw. Keep a second, less speed-selective denominator.
export function turns(frames, pitch) {
  const counts = { eligible: 0, sharp: 0, broad: 0, reverse: 0, supportOnly: 0, supportSharp: 0 }
  for (let t = hz; t + hz < frames.length; t += hz) {
    const f = [frames[t - hz], frames[t], frames[t + hz]]
    if (f.some(s => s.restart || Math.abs(s.ball.x) > pitch.length / 2 || Math.abs(s.ball.y) > pitch.width / 2)) continue
    if (distance(f[0].ball, f[1].ball) <= 1 || distance(f[1].ball, f[2].ball) <= 1) continue
    for (const [i, p] of f[1].players.entries()) {
      if (p.keeper || f.some(s => distance(s.ball, s.players[i]) <= 5 ||
          s.players.some(q => !q.keeper && q.id !== p.id && distance(q, s.players[i]) < 3))) continue
      const a = f[0].players[i], b = f[2].players[i]
      const u = distance(a, p), v = distance(p, b)
      if (Math.min(u, v) < 1) continue
      const cos = ((p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y)) / (u * v)
      counts.broad++
      if (cos <= -Math.SQRT1_2) counts.reverse++
      if (Math.min(u, v) < 3 || Math.max(u, v) >= 5) continue
      counts.eligible++
      if (cos <= .5) counts.sharp++
      if (frames.slice(t - hz, t + hz + 1).every(s => s.intents[i].action === 'support')) {
        counts.supportOnly++
        if (cos <= .5) counts.supportSharp++
      }
    }
  }
  return counts
}

function audit(game, simulate, seconds) {
  const counts = { held: 0, oldBall: 0, clearSlowLoss: 0, crowded: 0, obstructed: 0, nearbyBall: 0,
    supportTicks: 0, supportSpeedSum: 0 }
  const examples = []
  const samples = [...simulate(game, { seconds, observe(v, intent) {
    if (intent.action === 'support' && !v.restart) {
      counts.supportTicks++
      counts.supportSpeedSum += Math.hypot(v.self.vx, v.self.vy)
    }
    if (intent.reason !== 'Finish my run into the passing lane.') return
    const { self, ball, others } = v, point = intent.target
    assert(ball && !v.restart && intent.action === 'support')
    counts.held++
    if (ball.age > .45) counts.oldBall++
    if (distance(self, ball) < 5) counts.nearbyBall++
    const closest = ally => Math.min(...others.filter(p => (p.team === self.team) === ally).map(p => distance(p, ball) + 2 * p.age))
    const own = Math.min(closest(true), distance(self, ball)), rival = closest(false)
    if (rival < 1.5 && rival + 1 < own && !ball.age && Math.hypot(ball.vx, ball.vy) <= 3) counts.clearSlowLoss++
    if (others.some(p => Math.min(distance(p, self), distance(p, point)) + 2 * p.age < 2)) counts.crowded++
    const x = point.x - self.x, y = point.y - self.y
    for (const p of others) {
      const ratio = ((p.x - self.x) * x + (p.y - self.y) * y) / (x * x + y * y)
      if (ratio <= 0 || ratio >= 1) continue
      const miss = Math.hypot(p.x - self.x - x * ratio, p.y - self.y - y * ratio) + 2 * p.age
      if (miss >= 1) continue
      counts.obstructed++
      if (!examples.length) examples.push({ tick: v.tick, id: self.id, other: p.id, miss, ratio, metres: distance(self, point) })
      break
    }
  } })]
  const frames = samples.map(s => s.frame)
  const receptions = []
  let pass
  for (const { events } of samples) for (const e of events) {
    if (e.kind === 'control') continue
    if (pass && ['touch', 'strike'].includes(e.kind) && e.team === pass.team && e.player !== pass.player) {
      const t = e.decisionTick, i = frames[t].players.findIndex(p => p.id === e.player)
      const p = frames[t].players[i], q = frames[t].players.filter(r => r.team !== p.team).sort((a, b) => distance(p, a) - distance(p, b))[0]
      const before = frames[Math.max(0, t - hz / 2)].players
      const gap = distance(p, q), prior = distance(before[i], before.find(r => r.id === q.id))
      const supports = frames.slice(Math.max(t - 3 * hz, 0), pass.decisionTick)
        .filter(f => f.intents[i].action === 'support' && f.players[i].speed >= 1)
      receptions.push({ id: e.player, tick: t, from: pass.player, strike: pass.decisionTick, action: e.action,
        opponent: q.id, gap, prior, supportingTicks: supports.length, closed: gap < 3 && gap < prior && !!supports.length,
        held: supports.filter(f => f.intents[i].reason === 'Finish my run into the passing lane.').length })
    }
    pass = e.kind === 'strike' && e.action === 'pass' ? e : undefined
  }
  return { counts: { ...counts, ...turns(frames, game.pitch), receptions: receptions.length,
    closed: receptions.filter(r => r.closed).length }, examples, receptions }
}

if (import.meta.main) {
  const [group, variant, path, duration = '36'] = process.argv.slice(2)
  const seconds = Number(duration)
  assert(seconds === 36 || (seconds === 72 && group === 'dev'))
  assert(['stock', 'candidate'].includes(variant))
  const simulate = variant === 'stock' ? (await import(baseline)).match : match
  const rows = panel(group).map(({ game, setting }) =>
    ({ seed: game.seed, direction: game.homeDirection, setting, ...audit(game, simulate, seconds) }))
  const total = Object.fromEntries(Object.keys(rows[0].counts).map(k => [k, rows.reduce((s, r) => s + r.counts[k], 0)]))
  total.meanSupportSpeed = total.supportSpeedSum / total.supportTicks
  if (path) writeFileSync(path, JSON.stringify({ seconds, total, rows }) + '\n')
  console.log(JSON.stringify(total))
}
