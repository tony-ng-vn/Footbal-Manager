import { RADIUS } from '../../../src/physics/types.ts'
import { field, type MatchEvent, type MatchFrame, type Point, type Replay, type Team } from '../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../src/types.ts'

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const finite = (p: Point) => p && Number.isFinite(p.x) && Number.isFinite(p.y)
export const seconds = 60
export const maxBallSpeed = 40
export const epsilon = 1e-8
export type Flag = (code: string, time: number, player?: string) => void

export function teamStats() {
  return {
    requests: 0, executed: 0, strikes: 0, offRequest: 0, windDown: 0, touches: 0, repeatStrikes: 0,
    passes: 0, direct: 0, openPasses: 0, openDirect: 0, recoveries: 0, retained: 0, intercepted: 0, unresolved: 0,
    rapidInterruptions: 0, controls: 0, turnovers: 0, shots: 0, goals: 0, outs: 0, restarts: 0, runnerMetres: 0,
  }
}

type Stats = ReturnType<typeof teamStats>
export const sides = (): [Stats, Stats] => [teamStats(), teamStats()]

// A control after a deflection can be useful without being a direct pass.
// Only one attempt can be open, even when two strikes occur in the same tick.
export function possessions(teams: Stats[]) {
  let settled: Team | undefined
  let pass: MatchEvent | undefined
  let first: MatchEvent | undefined
  let diverted = false, open = false
  return (e: MatchEvent, restart: boolean) => {
    if (e.kind === 'touch') {
      first ??= e
      if (first.player !== e.player) diverted = true
      return
    }
    if (e.kind === 'control') {
      if (settled !== undefined && settled !== e.team) teams[settled].turnovers++
      settled = e.team
      if (pass) {
        const t = teams[pass.team]
        t.unresolved--
        if (pass.team !== e.team) t.intercepted++
        else if (pass.player === e.player) t.retained++
        else if (first && first.player === e.player && !diverted &&
          e.time - pass.time <= 2 + epsilon && distance(pass.position, first.position) >= 2) {
          t.direct++
          if (open) t.openDirect++
        } else t.recoveries++
      }
    } else if (e.kind !== 'strike') settled = undefined
    else if (pass && e.time - pass.time < .3) teams[pass.team].rapidInterruptions++
    pass = e.kind === 'strike' && e.action === 'pass' ? e : undefined
    if (pass) {
      open = !restart
      if (open) teams[pass.team].openPasses++
      teams[pass.team].passes++
      teams[pass.team].unresolved++
    }
    first = undefined
    diverted = false
  }
}

function segmentGap(p: Point, a: Point, b: Point) {
  const x = b.x - a.x, y = b.y - a.y
  const u = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.y - a.y) * y) / (x*x + y*y || 1)))
  return Math.hypot(p.x - a.x - u*x, p.y - a.y - u*y)
}

export function actor(f: MatchFrame, id: string) {
  return f.players.findIndex(p => p.id === id)
}

function requestTick(frames: MatchFrame[], tick: number, id: string, e: MatchEvent) {
  const f = frames[tick]
  const intent = f.intents[actor(f, id)]
  if (intent?.action !== e.action) return
  if (intent.swing > 0) return tick
  // The motor can retain swing for at most 0.2 s after cancellation.
  for (let j = tick; j > 0 && e.time - j / TICK_HZ < .2 - epsilon; j--) {
    const current = frames[j], prior = frames[j - 1]
    if (current.restart || prior.restart || !(current.boots[actor(current, id)]?.swing > 0)) return
    if (prior.intents[actor(prior, id)]?.swing > 0) return j - 1
  }
}

function nextRestart(e: MatchEvent, fail: Flag) {
  const { x, y } = e.position
  const end = Math.abs(Math.abs(x) - field.length / 2 - RADIUS) < epsilon
  const side = Math.abs(Math.abs(y) - field.width / 2 - RADIUS) < epsilon
  const attacking = x > 0 ? 0 : 1
  if (e.kind === 'goal') {
    if (!end || e.team !== attacking || Math.abs(y) + RADIUS > field.goalWidth / 2 + epsilon) fail('goal', e.time)
    return 'kickoff'
  }
  if (!end && !side) fail('exit', e.time)
  return end ? (attacking === e.team ? 'goal-kick' : 'corner') : 'kick-in'
}

export function checkEvents({ frames, events }: Replay, teams: Stats[], fail: Flag, warn: Flag) {
  const track = possessions(teams)
  const executed = new Map<number, Set<string>>()
  const contacts = new Map<string, number>()
  const recent: number[] = []
  const lastStrike = new Map<string, number>()
  let peakContacts = { time: 0, count: 0 }
  const roster = new Map(frames[0]?.players.map(p => [p.id, p.team]))
  let last: MatchEvent | undefined
  let pending: MatchEvent | undefined
  let waiting = frames[0]?.restart
  let previous = 0
  for (const e of events) {
    const { time, player, position, kind } = e
    const team = teams[e.team]
    if (!team || !Number.isFinite(time) || time < previous || time > seconds + epsilon ||
        !finite(position) || (e.speed !== undefined && (!Number.isFinite(e.speed) || e.speed < 0))) {
      fail('event', previous, player)
      continue
    }
    previous = time
    if (pending && kind !== 'restart') fail('missing-restart', pending.time)
    track(e, !!waiting)
    // An exit can be followed by a newly placed ball at the very next sample.
    // Check reachability against the last sample before that relocation.
    const contact = kind === 'touch' || kind === 'strike'
    const interval = contact ? e.decisionTick : undefined
    if (interval !== undefined && (!Number.isSafeInteger(interval) || time < interval / TICK_HZ - epsilon ||
        time > (interval + 1) / TICK_HZ + epsilon)) {
      fail('clock', time, player)
      continue
    }
    const tick = kind === 'out' || kind === 'goal' ? Math.ceil(time * TICK_HZ - epsilon) - 1
      : interval ?? Math.min(Math.floor(time * TICK_HZ + epsilon), frames.length - 2)
    const f = frames[tick], next = frames[tick + 1]
    if (kind !== 'restart' && f && distance(position, f.ball) > maxBallSpeed * (time - tick / TICK_HZ) + .01) {
      fail('ball-gap', time, player)
    }
    if (kind === 'out' || kind === 'goal') {
      if (kind === 'goal') team.goals++
      else {
        team.outs++
        if (last?.team !== e.team) fail('last-touch', time)
      }
      pending = e
      last = undefined
      continue
    }
    if (kind === 'restart') {
      team.restarts++
      recent.length = 0
      lastStrike.clear()
      const expected = pending ? nextRestart(pending, fail) : 'kickoff'
      if (pending ? e.team === pending.team : time !== 0) fail('restart-team', time)
      if (pending && time - pending.time > 1 / TICK_HZ + epsilon) fail('missing-restart', pending.time)
      waiting = frames[Math.round(time * TICK_HZ)]?.restart
      if (!waiting || e.restart !== expected || waiting.kind !== expected || waiting.team !== e.team ||
          (player && waiting.taker !== player) || distance(waiting.spot, position) > epsilon ||
          (expected === 'kickoff' && Math.hypot(position.x, position.y) > epsilon)) fail('restart', time, player)
      pending = last = undefined
      continue
    }
    if (!player || roster.get(player) !== e.team) {
      fail('actor', time, player)
      continue
    }
    if (kind === 'control') {
      team.controls++
      if (last?.player !== player) fail('control', time, player)
      continue
    }
    if (waiting && (kind !== 'strike' || player !== waiting.taker)) fail('release', time, player)
    waiting = undefined
    last = e
    contacts.set(player, 1 + (contacts.get(player) ?? 0))
    // A trapped ball can alternate between two boots several times before
    // the next observation. Preserve all contacts and measure the cluster.
    while (recent.length && time - recent[0] > .1 + epsilon) recent.shift()
    recent.push(time)
    if (recent.length === 4) warn('contact-burst', recent[0])
    if (recent.length > peakContacts.count) peakContacts = { time: recent[0], count: recent.length }
    if (!f || !next) {
      fail('clock', time)
      continue
    }
    const a = f.boots[actor(f, player)], b = next.boots[actor(next, player)]
    if (!a || !b || segmentGap(position, a, b) > .75) fail('contact-gap', time, player)
    if (kind === 'touch') {
      team.touches++
      continue
    }
    team.strikes++
    if (time - (lastStrike.get(player) ?? -Infinity) <= .1 + epsilon) {
      team.repeatStrikes++
      warn('repeat-strike', time, player)
    }
    lastStrike.set(player, time)
    if (e.action === 'shoot') team.shots++
    const request = requestTick(frames, tick, player, e)
    if (request !== tick) team.offRequest++
    if (request === undefined) {
      fail('unrequested-strike', time, player)
      continue
    }
    if (request < tick) team.windDown++
    if (!executed.has(request)) executed.set(request, new Set())
    executed.get(request)!.add(player)
  }
  if (pending) {
    nextRestart(pending, fail)
    if (pending.time < seconds - 1 / TICK_HZ) fail('missing-restart', pending.time)
  }
  return { executed, contacts, peakContacts }
}
