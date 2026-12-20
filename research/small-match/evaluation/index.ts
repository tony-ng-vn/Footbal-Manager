import { hash } from 'node:crypto'
import type { Replay, Runner, Team } from '../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { audit } from './audit.ts'
import { actor, distance, epsilon, seconds, sides } from './events.ts'

export { audit }
type Match = ReturnType<typeof audit> & { reproducible: boolean }

function summary(matches: Match[]) {
  const teams = sides(), byKickoff = [sides(), sides()]
  const flags: string[] = []
  for (const game of matches) {
    for (const side of [0, 1] as const) {
      const stats = game.teams[side]
      for (const key of Object.keys(stats) as (keyof typeof stats)[]) {
        teams[side][key] += stats[key]
        if (game.opening !== undefined) byKickoff[game.opening][side][key] += stats[key]
      }
    }
  }
  for (const event of ['contacts', 'strikes', 'goals'] as const) {
    const count = (t: typeof teams[Team]) => event === 'contacts' ? t.strikes + t.touches : t[event]
    const total = count(teams[0]) + count(teams[1])
    const opener = count(byKickoff[0][0]) + count(byKickoff[1][1])
    if (matches.length < 8 || total < 20) continue
    if (Math.abs(count(teams[0]) / total - .5) > .25) flags.push('side-' + event)
    if (Math.abs(opener / total - .5) > .25) flags.push('kickoff-' + event)
  }
  return { teams, byKickoff, flags }
}

export function evaluate(play: (seed: number, seconds?: number) => Replay, seeds: number[]) {
  if (!seeds.length || new Set(seeds).size !== seeds.length || !seeds.every(Number.isSafeInteger)) {
    throw new RangeError('Supply one or more distinct integer seeds')
  }
  const start = performance.now()
  const paths = new Set<string>()
  const matches: Match[] = []
  const failures: { seed: number, message: string }[] = []
  let engineMs = 0, calls = 0
  function run(seed: number) {
    calls++
    const before = performance.now()
    try { return play(seed, seconds) }
    finally { engineMs += performance.now() - before }
  }

  for (const seed of seeds) {
    try {
      const replay = run(seed)
      const game = audit(replay)
      if (seed !== replay.seed) game.errors.push({ code: 'seed', time: 0, count: 1 })
      // Snapshot before replaying, including reasons, boot phases and every event.
      // A simulator that reuses its output buffers cannot mutate the reference.
      const snapshot = JSON.stringify(replay)
      const path = hash('sha256', JSON.stringify(replay.frames.map(f => f.ball)))
      const reproducible = snapshot === JSON.stringify(run(seed))
      paths.add(path)
      matches.push({ ...game, seed, reproducible })
    } catch (error) {
      failures.push({ seed, message: String(error) })
    }
  }
  const verified = matches.filter(m => m.reproducible && !m.errors.length).length
  const totals = summary(matches)
  if (matches.length > paths.size) totals.flags.push('repeated-ball-path')
  const elapsedMs = performance.now() - start
  return { passed: verified === seeds.length, requested: seeds.length, verified, distinctBallPaths: paths.size,
    ...totals, matches, failures,
    timing: { calls, engineMs, elapsedMs, engineX: verified * seconds * 2000 / engineMs,
      auditedX: verified * seconds * 1000 / elapsedMs } }
}

const round = (n: number) => Math.round(n * 1000) / 1000

// Each row links an observation to events in the following 50 ms.
export function inspect(replay: Replay, time: number, radius = .25, player?: string) {
  if (!Number.isFinite(time) || !Number.isFinite(radius) || radius < 0) throw new RangeError('Invalid time window')
  const first = Math.max(0, Math.floor((time - radius) * TICK_HZ + epsilon))
  const end = Math.min(replay.frames.length, Math.floor((time + radius) * TICK_HZ + epsilon) + 1)
  const rows = []
  let at = 0
  for (let i = first; i < end; i++) {
    const f = replay.frames[i], next = replay.frames[i + 1]
    const t = i / TICK_HZ
    while (at < replay.events.length && replay.events[at].time < t - epsilon) at++
    const events = []
    while (at < replay.events.length && replay.events[at].time < t + 1 / TICK_HZ - epsilon) {
      events.push(replay.events[at++])
    }
    const id = player ?? events.find(e => e.player)?.player ?? f.restart?.taker ?? f.control
    const j = id ? actor(f, id) : f.boots.reduce((k, b, j) =>
      distance(b, f.ball) < distance(f.boots[k], f.ball) ? j : k, 0)
    const boot = f.boots[j], intent = f.intents[j]
    const players: Runner[] = f.players
    const p = players[j]
    rows.push({ tick: f.tick, time: t, x: round(f.ball.x), y: round(f.ball.y), z: round(f.ball.z),
      ballMps: next && !next.restart ? round(distance(f.ball, next.ball) * TICK_HZ) : null,
      state: f.restart?.kind ?? f.control ?? 'loose', actor: f.players[j]?.id, action: intent?.action,
      request: intent && round(intent.swing), swing: boot && round(boot.swing), plant: boot?.plant,
      ...(player && p && intent?.target && { runnerX: round(p.x), runnerY: round(p.y), vx: round(p.vx), vy: round(p.vy),
        targetX: round(intent.target.x), targetY: round(intent.target.y) }),
      gap: boot && round(distance(boot, f.ball)),
      events: events.map(e => [round(e.time), e.kind, e.player, e.action].filter(v => v !== undefined).join(' ')).join(', ') })
  }
  return rows
}

// Substep contacts can outnumber observation rows. Keep the reported outgoing
// ball speed separate from the boot's last observed and requested swing.
export function inspectContacts(replay: Replay, time: number, radius = .1) {
  if (!Number.isFinite(time) || !Number.isFinite(radius) || radius < 0) throw new RangeError('Invalid time window')
  return replay.events.filter(e => (e.kind === 'strike' || e.kind === 'touch') &&
    Math.abs(e.time - time) <= radius + epsilon).map((e, i, events) => {
    const tick = Math.floor(e.time * TICK_HZ + epsilon)
    const f = replay.frames[tick]
    const j = f && e.player ? actor(f, e.player) : -1
    const boot = f?.boots[j], intent = f?.intents[j]
    return { tick, time: Number(e.time.toFixed(6)), msSincePrevious: i ? round(1000 * (e.time - events[i - 1].time)) : null,
      actor: e.player, kind: e.kind, action: e.action, x: round(e.position.x), y: round(e.position.y),
      request: intent && round(intent.swing), swing: boot && round(boot.swing),
      ballMps: e.speed === undefined ? null : round(e.speed) }
  })
}
