// Controlled, already rolling balls. No artificial pass or new release event.
// Vary velocity alone within each layout and use the actual supported brains.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { makeBrain, stream } from './tap.mjs'
import { degrees, delta, fork, gap, hit, hz, named, norm, onBall, play, stop } from './passage.mjs'
import { prepare } from './prepare.ts'
import { drill, rolling, runner } from '../../contact/drills.ts'
import { rng } from '../../../src/random.ts'
import { support } from '../../../src/small-match/team.ts'

function moving({ seed, mirror, pace, velocity, marker, seconds }) {
  const random = rng(seed)
  const randomOffset = () => (random() - .5) * .4
  const x = randomOffset(), y = mirror * (-.55 + randomOffset())
  const receiver = runner(x, y, mirror * 2.2, 0, 0, 7)
  receiver.vx = velocity === 'along' ? 4.5 : 0
  receiver.vy = velocity === 'across' ? mirror * 3.2 : 0
  receiver.speed = Math.hypot(receiver.vx, receiver.vy)
  const players = [
    runner(-11, 0, 0, 0, 0, 8), receiver, runner(-2 + randomOffset(), mirror * 7, -mirror, 0, 0, 9),
    runner(marker ? -1.5 : 7, mirror * 3, -mirror * 2, 0, 1, 4),
    runner(9, -mirror * 4, Math.PI, 0, 1, 5), runner(10, mirror * 7, Math.PI, 0, 1, 6)
  ]
  const { options, from } = drill({ players, seconds, ball: rolling(-5, 0, pace),
    command() { throw Error('Both sides must use the real support policy') } }, seed)
  return stream({ ...options, brains: [makeBrain(support), makeBrain(support)] }, { from })
}

const receiver = 'home-7'
function evaluate(run) {
  const i = run.events.findIndex(e => hit(e) || stop(e))
  const e = run.events[i]
  const received = !!e && hit(e) && e.player === receiver && e.time <= 1.6
  const later = run.events.slice(received ? i + 1 : 0).filter(x => x.time <= (received ? e.time : 0) + 4)
  const dead = later.findIndex(stop)
  const live = dead < 0 ? later : later.slice(0, dead)
  const next = live.find(onBall), control = live.find(x => x.kind === 'control')
  const opponent = live.find(x => x.team === 1 && onBall(x))
  const record = { received, first: e?.player, at: e?.time, control: control?.player, next: next?.player,
    opponent: opponent?.player, lost: next?.team === 1, unknown: !next && dead < 0 }
  if (!received) return record
  const c = e.c, after = live.find(hit)
  const turn = c.exit && degrees(c.incident, c.exit)
  const intended = named(c.request)
  const active = !!(onBall(e) && c.single && c.prepared && c.request.action === 'pass' &&
    c.request.chosenAt < c.tick && c.exit && norm(c.incident) >= 4 && norm(c.exit) >= 4)
  const onward = !!(active && after && after.player === 'home-9' && intended === after.player &&
    gap(after.position, e.position) >= 4 && after.time - e.time <= 3 && turn >= 45 && turn < 135)
  const t = Math.floor(e.time * hz)
  let movement = 'short', speed, angle
  if (t >= 12) {
    const a = run.frames[t - 12], b = run.frames[t - 4]
    const v = delta(a.players[1], b.players[1]), w = delta(a.ball, b.ball)
    speed = norm(v) / .4
    angle = degrees(v, w)
    movement = speed < 1 ? 'slow' : angle <= 30 ? 'following' : angle >= 150 ? 'opposite' : 'across'
  }
  return { ...record, intended, turn, speed, angle, movement, active, onward, after: after?.player,
    mps: norm(c.incident), request: e.action, loaded: c.swing, cone: c.cone, step: c.step, fraction: c.fraction }
}

const pairs = []
for (let seed = 9880000; seed <= 9880003; seed++) for (const velocity of ['rest','across','along'])
  for (const pace of [7, 10]) for (const marker of [false, true]) for (const mirror of [-1, 1]) {
    const game = { seed, mirror, pace, velocity, marker, seconds: 5.6, size: 3 }
    const base = play(game, undefined, undefined, moving)
    const row = { seed, mirror, pace, velocity, marker, base: evaluate(base) }
    const first = base.events.find(e => hit(e) || stop(e))
    const reads = [], arm = prepare({ report: r => reads.push(r) })
    for (let tick = 0; tick <= Math.min(1.6 * hz, first?.c?.tick ?? (first ? first.time * hz - 1 : Infinity)); tick++) {
      const seen = base.receives.get(tick + '/' + receiver)
      if (!seen) continue
      const ask = arm(seen.view, seen.intent, seen.swing)
      if (!ask) continue
      const { alt, hash, reads: applied } = fork(base, { mate: receiver, at: 0 }, { tick, ask }, {}, undefined, moving)
      Object.assign(row, { change: tick, hash, target: named(ask), last: applied.at(-1).why, alt: evaluate(alt) })
      break
    }
    row.gates = [...new Set(reads.map(r => r.why))]
    pairs.push(row)
  }

function report(rows) {
  const count = (list, key) => list.filter(r => r[key]).length
  const result = { n: rows.length, plans: rows.filter(r => r.alt).length }
  for (const side of ['base', 'alt']) {
    const group = rows.map(p => p[side] ?? p.base)
    const counts = Object.fromEntries(['received', 'active', 'onward', 'lost', 'opponent', 'unknown'].map(k => [k,count(group,k)]))
    const movement = {}
    for (const r of group) if (r.movement) movement[r.movement] = (movement[r.movement] ?? 0) + 1
    result[side] = { ...counts, movement }
  }
  return result
}
const groups = {}
for (const key of ['velocity','pace','marker','mirror']) for (const value of new Set(pairs.map(p => p[key]))) {
  groups[key + '=' + value] = report(pairs.filter(p => p[key] === value))
}
assert.equal(pairs.length, 96)
writeFileSync(process.argv[2], JSON.stringify({ all: report(pairs), groups, pairs }) + '\n', { flag: 'wx' })
console.log(report(pairs))
for (const [id, v] of Object.entries(groups)) console.log(id, v.plans, v.base.received, v.alt.received,
  v.alt.active, v.alt.onward, v.base.lost, v.alt.lost, v.alt.movement)
