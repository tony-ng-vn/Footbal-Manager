import { degrees, delta, gap, hit, hz, named, norm, onBall, playerIntent, stop } from './passage.mjs'

export const label = e => e && { at: e.time, id: e.player, team: e.team, kind: e.kind, action: e.action }
const group = (list, e) => list.some(q => q !== e && hit(q) && q.time === e.time)
const positive = i => i.action === 'pass' && i.swing > 0 && i.aim
const lossAtExit = (all, end, us) => end && (end.kind === 'goal' ? end.team !== us :
  end.kind === 'offside' || end.kind === 'second-touch' ? end.team === us :
  all.find(e => e.time >= end.time && e.kind === 'restart')?.team === 1 - us)

function chain(frames, id, t, aim) {
  let tick = t
  while (tick > 0) {
    const i = playerIntent(frames[tick - 1], id)
    if (!positive(i) || i.aim.x !== aim.x || i.aim.y !== aim.y || named(i) !== named(playerIntent(frames[t], id))) break
    tick--
  }
  return tick
}

function movement(run, a, b) {
  const t = Math.floor(b.time * hz)
  if (t < 12 || a.time > (t - 12) / hz) return
  const l = run.frames[t - 12], r = run.frames[t - 4]
  const p = f => f.players.find(x => x.id === b.player)
  const v = delta(p(l), p(r)), w = delta(l.ball, r.ball)
  const angle = degrees(v, w)
  return { angle, mps: norm(v) / .4, ballMps: norm(w) / .4,
    run: norm(v) < .4 ? 'slow' : angle < 30 ? 'following' : angle > 150 ? 'opposite' : 'across' }
}

// An event label alone is insufficient. Compare the continuous request,
// actual impulse, immediate next foot, and later control/action independently.
export function score(run, feed) {
  const { events, frames, posts } = run
  const a = events[feed.i]
  const rest = events.slice(feed.i + 1)
  const b = rest.find(e => hit(e) || stop(e))
  const received = !!(b && hit(b) && b.player === feed.mate && b.time - a.time <= 3 &&
    !group(events, a) && !group(events, b) && !rest.some(e => stop(e) && e.time === b.time))
  const at = received ? b.time : a.time
  const start = received ? events.indexOf(b) + 1 : feed.i + 1
  const follow = events.slice(start).filter(e => e.time <= at + 4)
  const dead = follow.findIndex(stop)
  const live = dead < 0 ? follow : follow.slice(0, dead)
  const play = live.find(onBall)
  const control = live.find(e => e.kind === 'control')
  const opponent = live.find(e => e.team !== a.team && onBall(e))
  const contested = !!play && group(events, play)
  const lost = !!(play ? !contested && play.team !== a.team : dead >= 0 && lossAtExit(follow, follow[dead], a.team))
  const followUp = play ? contested ? 'contest' : lost ? 'opponent' : 'us' : dead >= 0 ? 'whistle' : 'unknown'
  const row = { received, first: label(b), control: label(control), next: label(play), opponent: label(opponent),
    end: dead >= 0 ? label(follow[dead]) : undefined, followUp, lost,
    unknown: followUp === 'unknown', censored: (frames.length - 1) / hz + 1e-8 < at + 4,
    redirected: false, bandWin: false, retained: false }
  if (!received) return row
  const c = live.find(hit)
  const { incident, afterStep, request, tick, swing, prepared, single } = b.c
  const length = gap(a.position, b.position), average = length / (b.time - a.time)
  const band = length >= 8 && length < 16 && average >= 6 && average < 14
  const begin = positive(request) ? chain(frames, b.player, tick, request.aim) : undefined
  const target = named(request)
  const chosen = request.chosenAt ?? begin
  const fresh = begin !== undefined && chosen > a.c.tick && chosen <= begin && begin < tick &&
    frames.slice(chosen, begin).every(frame => {
      const i = playerIntent(frame, b.player)
      return i.action === 'pass' && !i.swing && i.chosenAt === chosen && named(i) === target &&
        i.aim?.x === request.aim.x && i.aim?.y === request.aim.y
    }) &&
    frames[begin].boots[frames[begin].players.findIndex(p => p.id === b.player)].swing === 0
  const firstTime = !!(a.commanded && a.c.single && onBall(b) && positive(request) && target && fresh &&
    single && prepared && swing > 0 && norm(incident) >= 4 && norm(afterStep) >= 4 &&
    !posts.some(e => e.time >= a.time && e.time <= b.time))
  const to = c && gap(b.position, c.position)
  const clean = !!(c && c.team === b.team && c.player !== b.player && !group(events, c) &&
    c.time - b.time <= 3 && !follow.some(e => stop(e) && e.time <= c.time) &&
    !posts.some(e => e.time >= b.time && e.time <= c.time))
  const returned = clean && c.player === a.player
  const angle = degrees(incident, afterStep)
  const chord = c && degrees(delta(a.position, b.position), delta(b.position, c.position))
  const corner = x => x >= 45 && x < 135
  const directed = firstTime && clean && c.player === target && !returned && to >= 4
  const redirected = directed && corner(angle) && corner(chord)
  const acted = !!(redirected && play && play.player === c.player && !contested &&
    (!control || control.time >= play.time || control.player === c.player))
  const retained = !!(redirected && (acted || control && control.player === c.player && (!play || control.time < play.time)))
  return { ...row, ...movement(run, a, b), length, average, band, incident: norm(incident), exit: norm(afterStep),
    tick, speed: b.speed, prepared, swing, cone: b.c.cone, plant: b.c.plant, target, begin, fresh, firstTime,
    second: label(c), to, angle, chord, returned, directed, redirected, bandWin: band && redirected, acted, retained }
}

const sum = (rows, key) => rows.reduce((n, r) => n + (r[key] ? 1 : 0), 0)
const count = (rows, key) => {
  const out = {}
  for (const r of rows) out[r[key] ?? 'none'] = (out[r[key] ?? 'none'] ?? 0) + 1
  return out
}
export function summary(pairs) {
  const metrics = ['received', 'band', 'firstTime', 'directed', 'redirected', 'bandWin', 'retained',
    'acted', 'opponent', 'lost', 'unknown', 'censored']
  const changed = pairs.filter(p => p.change !== undefined)
  const out = { n: pairs.length, attempts: changed.length, restart: sum(pairs, 'restart'),
    declines: count(pairs, 'why'), outcomes: count(changed, 'outcome') }
  for (const k of metrics) {
    const a = pairs.map(r => r.base), b = pairs.map(r => r.alt ?? r.base)
    const gain = pairs.filter(r => r.alt?.[k] && !r.base[k]).length
    const loss = pairs.filter(r => r.base[k] && r.alt && !r.alt[k]).length
    out[k] = [sum(a, k), sum(b, k), gain, loss]
  }
  return out
}
