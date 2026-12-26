import { RADIUS } from '../../../src/physics/types.ts'
import { field, type Action, type Point, type Replay, type Runner } from '../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { actor, checkEvents, distance, epsilon, finite, maxBallSpeed, seconds, sides, type Flag } from './events.ts'

export type Finding = { code: string, time: number, player?: string, count: number }

function collect(findings: Finding[]): Flag {
  return (code, time, player) => {
    const same = findings.find(f => f.code === code)
    if (same) same.count++
    else findings.push({ code, time, player, count: 1 })
  }
}

const excess = (p: Point) => Math.max(Math.abs(p.x) - field.length / 2, Math.abs(p.y) - field.width / 2)

type Peak = { player: string, time: number, metres: number }

// A target can change while a player is still moving outwards. Compare the
// target and velocity along the crossed line, including across a whistle.
function approach({ frames }: Replay, peak: Peak) {
  const tick = Math.round(peak.time * TICK_HZ)
  const f = frames[tick], j = actor(f, peak.player)
  const runners: Runner[] = f.players
  const p = runners[j]
  const axis = Math.abs(p.x) - field.length / 2 >= peak.metres ? 'x' : 'y'
  const sign = Math.sign(p[axis]), line = (axis === 'x' ? field.length : field.width) / 2
  const outwardMps = sign * (axis === 'x' ? p.vx : p.vy)
  const signed = (target: Point) => sign * target[axis] - line
  let lastOutside
  for (let i = tick; i >= Math.max(0, tick - 2 * TICK_HZ); i--) {
    const d = frames[i].intents[actor(frames[i], p.id)]
    if (d?.target && signed(d.target) > 0) {
      lastOutside = { time: i / TICK_HZ, metres: signed(d.target), action: d.action }
      break
    }
  }
  return { ...peak, axis, outwardMps, targetMetres: f.intents[j]?.target && signed(f.intents[j].target), lastOutside }
}

export function audit(replay: Replay) {
  const { frames, events, seed } = replay
  const errors: Finding[] = [], warnings: Finding[] = []
  const fail = collect(errors), warn = collect(warnings)
  const teams = sides()
  const { executed, contacts, peakContacts } = checkEvents(replay, teams, fail, warn)
  const roster = new Map(frames[0]?.players.map(p => [p.id, p.team]))
  const runners = new Map<string, number>()
  const commands = new Map<string, { action: Action, used: boolean }>()
  const offsets = new Map<string, { x: number, y: number, start: number, ball: Point }>()
  const score = [0, 0]
  let event = 0, liveTicks = 0, wait = 0, longestRestart = 0, longestStall = 0
  let anchor = 0, ballMetres = 0, peakBallSpeed = 0, peakRunnerSpeed = 0
  let lastContact: string | undefined
  let runner: Peak | undefined, target: Peak | undefined
  if (frames.length !== seconds * TICK_HZ + 1) fail('clock', Math.max(0, frames.length - 1) / TICK_HZ)
  if (roster.size !== 6 || [0, 1].some(side => [...roster.values()].filter(team => team === side).length !== 3)) {
    fail('roster', 0)
  }
  if (events[0]?.kind !== 'restart' || events[0].time !== 0) fail('kickoff', 0)

  for (let i = 0; i < frames.length; i++) {
    const f = frames[i], prev = frames[i - 1]
    const time = i / TICK_HZ
    let reset = false, release: string | undefined
    while (event < events.length && events[event].time <= time + epsilon) {
      const e = events[event]
      // A boot already touching the ball can start a strike at fraction zero
      // of the new step, after this observation has been taken.
      if ((e.kind === 'strike' || e.kind === 'touch') &&
          (e.decisionTick === undefined ? e.time >= time - epsilon : e.decisionTick >= i)) break
      event++
      if (e.kind === 'goal') score[e.team]++
      if (e.kind === 'restart') reset = true
      if (e.kind === 'strike') release ??= e.player
      if (e.kind === 'strike' || e.kind === 'touch') lastContact = e.player
      else if (e.kind !== 'control') lastContact = undefined
    }
    if (f.tick !== i) fail('clock', time)
    if (f.score[0] !== score[0] || f.score[1] !== score[1]) fail('score', time)
    if (f.control && f.control !== lastContact) fail('control', time, f.control)
    if (f.players.length !== 6 || new Set(f.players.map(p => p.id)).size !== 6 ||
        f.boots.length !== 6 || f.intents.length !== 6) fail('roster', time)
    if (!finite(f.ball) || !Number.isFinite(f.ball.z) || f.ball.z < 0 ||
        excess(f.ball) > RADIUS + epsilon) fail('ball', time)
    if (f.restart) {
      const { spot, team, taker } = f.restart
      if (!finite(spot) || excess(spot) > epsilon || roster.get(taker) !== team ||
          distance(f.ball, spot) > epsilon || f.ball.z !== 0) fail('placement', time, taker)
      if (!reset && (!prev?.restart || prev.restart.taker !== taker ||
          distance(prev.restart.spot, spot) > epsilon)) fail('restart', time)
    }
    if (prev) {
      if (prev.restart && !f.restart && release !== prev.restart.taker) fail('release', time)
      if (prev.restart) {
        wait++
        longestRestart = Math.max(longestRestart, wait / TICK_HZ)
        if (wait === 6 * TICK_HZ) warn('restart-wait', time)
        if (wait === 12 * TICK_HZ) fail('restart-wait', time)
      } else {
        wait = 0
        liveTicks++
      }
      if (!reset) {
        const d = distance(f.ball, prev.ball)
        ballMetres += d
        peakBallSpeed = Math.max(peakBallSpeed, d * TICK_HZ)
        if (d * TICK_HZ > maxBallSpeed) fail('ball-speed', time)
      }
      if (f.restart || prev.restart || reset || distance(f.ball, frames[anchor].ball) > .5) anchor = i
      const stall = (i - anchor) / TICK_HZ
      longestStall = Math.max(longestStall, stall)
      if (stall === 5) warn('stall', time)
      if (stall === 10) fail('stall', time)
    }
    if (reset) commands.clear()
    const players: Runner[] = f.players
    for (const [j, p] of players.entries()) {
      const { id, team } = p
      const intent = f.intents[j], boot = f.boots[j]
      if (!id || roster.get(id) !== team || !teams[team]) {
        fail('roster', time, id)
        continue
      }
      if (!finite(p) || ![p.vx, p.vy, p.facing].every(Number.isFinite)) fail('runner', time, id)
      const metres = excess(p)
      if (metres > 1.5) fail('runner-bounds', time, id)
      if (metres > (runner?.metres ?? 0)) runner = { time, player: id, metres }
      if (intent?.target && excess(intent.target) > (target?.metres ?? 0)) {
        target = { time, player: id, metres: excess(intent.target) }
      }
      const prior = prev?.players[actor(prev, id)]
      if (prior) {
        const d = distance(p, prior)
        runners.set(id, (runners.get(id) ?? 0) + d)
        teams[team].runnerMetres += d
        peakRunnerSpeed = Math.max(peakRunnerSpeed, d * TICK_HZ)
        if (d * TICK_HZ > 12) fail('runner-speed', time, id)
      }
      if (!boot || !finite(boot) || ![boot.phase, boot.swing].every(Number.isFinite) ||
          ![-1, 0, 1].includes(boot.plant) || boot.swing < 0 || boot.swing > 12) fail('boot', time, id)
      if (!intent || !intent.reason?.trim() || !intent.action || !finite(intent.target) ||
          (intent.aim && !finite(intent.aim)) || ![intent.facing, intent.swing].every(Number.isFinite) ||
          intent.swing < 0 || intent.swing > 12) fail('intent', time, id)

      // Tick 1200 is a final observation. No action can execute after it.
      if (i < frames.length - 1 && intent?.swing > 0) {
        let command = commands.get(id)
        if (command?.action !== intent.action) {
          command = { action: intent.action, used: false }
          commands.set(id, command)
          teams[team].requests++
        }
        if (!command.used && executed.get(i)?.has(id)) {
          command.used = true
          teams[team].executed++
        }
      } else commands.delete(id)

      // Flag possible attachment only when a nearby boot and ball translate together.
      if (!boot || f.restart || distance(boot, f.ball) > .3) offsets.delete(id)
      else {
        const x = f.ball.x - boot.x, y = f.ball.y - boot.y
        const old = offsets.get(id)
        if (!old || Math.hypot(x - old.x, y - old.y) > .0001) offsets.set(id, { x, y, start: i, ball: f.ball })
        else if (i - old.start >= TICK_HZ && distance(old.ball, f.ball) >= .5) warn('fixed-offset', time, id)
      }
    }
  }
  if (ballMetres < 1 || !teams.some(t => t.strikes)) fail('no-play', 0)
  for (const [id, metres] of runners) {
    if (metres < 1) warn('static-runner', 0, id)
    const team = teams[roster.get(id)!]
    const total = team.touches + team.strikes
    if (total >= 20 && (contacts.get(id) ?? 0) > .75 * total) warn('concentrated-contacts', 0, id)
  }
  const bounds = { runner: runner && approach(replay, runner), target }
  return { seed, opening: frames[0]?.restart?.team, teams, errors, warnings, peakContacts, bounds,
    liveSeconds: liveTicks / TICK_HZ, longestRestart, longestStall, ballMetres, peakBallSpeed, peakRunnerSpeed,
    players: [...runners].map(([id, metres]) => ({ id, metres, contacts: contacts.get(id) ?? 0 })) }
}
