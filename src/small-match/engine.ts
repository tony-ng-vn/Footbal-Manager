import { sin, cos } from './angles.ts'
import { DT, type Ball } from '../physics/types.ts'
import { OFFSET } from '../possession.ts'
import { rng } from '../random.ts'
import { TICK_HZ } from '../types.ts'
import { copyIntent } from './model.ts'
import type { Boot, MatchEvent, MatchFrame, Point, Restart, Runner, MatchOptions, Team, Replay, Period, FrameImpact } from './model.ts'
import { createOffside, type OffsideState } from './rules/offside.ts'
import { attacks, directExit, indirect, kickoff, waitForRestart, type Placement } from './rules/boundary.ts'
import { bootHeight, clearPosts, recover, separated, yieldToBall, type Ankles } from './ankle.ts'
import { goalThreat, stepBall } from './rules/contact.ts'

export const substeps = Math.round(1 / (TICK_HZ * DT))
// Divide once, as for observation ticks. Multiplying by the rounded DT can
// put a contact at the start of a tick just before the command that caused it.
const secondsAt = (step: number) => step / (TICK_HZ * substeps)
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const copyRestart = (r?: Restart) => r && { ...r, spot: { ...r.spot } }

// Seed only the opening geometry. No roles, recipients or future actions are assigned.
function formation(seed: number, opening: Team) {
  const random = rng(seed)
  const teams: Team[] = [0, 1]
  return teams.flatMap(team => {
    const sign = team ? -1 : 1, wing = random() < .5 ? -1 : 1
    const runner = (number: number, depth: number, width: number): Runner => ({
      id: (team ? 'away-' : 'home-') + number, number, team, keeper: false,
      x: -sign * depth, y: wing * width, vx: 0, vy: 0, facing: team ? Math.PI : 0
    })
    return [
      runner(7, 4 + random() * 2, 4 + random() * 2),
      team === opening ? runner(8, 1.5, 0) : runner(8, 3 + random(), 1 + random()),
      runner(9, 6 + random() * 2, -4 - random() * 2),
    ]
  })
}

function place({ team, kind, spot }: Placement, players: Runner[]): Restart {
  const taker = players.filter(p => p.team === team)
    .reduce((a, b) => distance(a, spot) <= distance(b, spot) ? a : b)
  return { kind, team, spot, taker: taker.id }
}

function stationary({ x, y }: Point): Ball {
  return { position: { x, y, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, spin: { x: 0, y: 0, z: 0 } }
}

// State immediately before a decision tick. Mutable, so a branch must copy
// this together with its controllers' memory before continuing the match.
export type MatchState = {
  seed: number, tick: number, players: Runner[], spent: Set<number>, boots: Boot[], score: [number, number], ankles: Ankles,
  pending?: Placement, restart?: Restart, ball: Ball, last?: MatchEvent,
  // A referee needs the last toucher. Each body can still feel its own
  // previous contact even when another foot also plays the ball.
  recentTouches?: Map<string, number>
  restrictedPlayer?: string, settled?: number, control?: string, eventCount: number, offside?: OffsideState
  // On a marked pitch, remember the restart until a different player touches it.
  restartPlay?: { kind: Restart['kind'], separated: boolean }
}
// Observer only. Rotation vector in radians about the physical world axes
// over one played substep, indexed from zero on the absolute clock.
export type ReadTurn = (step: number, x: number, y: number, z: number) => void

type Branch = {
  turn?: ReadTurn
  from?: MatchState
  before?: (state: MatchState) => void
  // Optional live samples after a complete 120 Hz step. Keep these copies
  // out of ordinary replays and separate from the six players' observations.
  inspect?: (step: number, ball: Ball, boots: Boot[], players: Runner[]) => void
}

function startMatch(seed: number, period?: Period): MatchState {
  const opening = period?.opening ?? (seed & 1 ? 1 : 0)
  const players = period ? period.players.map(p => ({ ...p })) : formation(seed, opening)
  const boots: Boot[] = players.map(p => ({ x: p.x + OFFSET * cos(p.facing),
    y: p.y + OFFSET * sin(p.facing), swing: 0, phase: 0, plant: -1 }))
  const pending = kickoff(opening)
  return { seed, tick: period?.startTick ?? 0, players, ankles: new Map(), spent: new Set(),
    score: period ? [...period.score] : [0, 0], boots, pending,
    ball: stationary(pending.spot), eventCount: 0 }
}

export type Sample = { frame: MatchFrame, events: MatchEvent[], frameHits?: FrameImpact[] }

// A continuation uses the original clock. Its first frame is the supplied
// tick, and only events after that decision appear in the returned segment.
export function* stream({ seed, seconds = 60, brains, motor, period }: MatchOptions, branch?: Branch): Generator<Sample> {
  const pitch = period?.pitch, home = period?.homeDirection, circle = period?.circle
  const limit = Math.round(seconds * TICK_HZ)
  if (!Number.isSafeInteger(limit) || seconds < 0) throw new RangeError('Expected a finite nonnegative duration')
  if (period?.endTick !== undefined && (!Number.isSafeInteger(period.endTick) || period.endTick <= period.startTick))
    throw new RangeError('Expected the period to end after its opening tick')
  const ticks = Math.min(limit, period?.endTick ?? limit)
  const from = branch?.from ?? startMatch(seed, period)
  if (from.seed !== seed || from.tick > ticks) throw new RangeError('Invalid match continuation')
  const { players, spent, score, ankles } = from
  const marked = pitch && 'boxDepth' in pitch ? pitch : undefined
  const offside = period?.offside ? createOffside(from.offside) : undefined
  let { boots, pending, restart, ball, last, restrictedPlayer, restartPlay, settled, control } = from
  // Preserve the original drill observation contract outside configured matches.
  const recentTouches = period ? from.recentTouches ?? new Map<string, number>() : undefined
  if (recentTouches && !from.recentTouches && last?.player) recentTouches.set(last.player, last.time)
  const decide = players.map(p => brains[p.team]())
  const move = motor()
  let events: MatchEvent[] = [], frameHits: FrameImpact[] | undefined
  let eventCount = from.eventCount
  for (let tick = from.tick; tick <= ticks; tick++) {
    branch?.before?.({ seed, tick, players, spent, score, ankles, boots, pending, restart, ball, last,
      recentTouches, restrictedPlayer, restartPlay, settled, control, eventCount: eventCount + events.length, offside: offside?.pending })
    const time = tick / TICK_HZ
    // Only a restart can place the ball. Count a crossing in the last
    // interval, but keep its position at the whistle. A shorter recording
    // still gets the same restart as uninterrupted play.
    if (pending && tick !== period?.endTick) {
      restrictedPlayer = undefined
      restartPlay = undefined
      recentTouches?.clear()
      offside?.reset()
      restart = place(pending, players)
      ball = stationary(restart.spot)
      events.push({ time, kind: 'restart', team: restart.team, player: restart.taker,
        position: { ...restart.spot }, restart: restart.kind })
      pending = undefined
    }
    if (restart) restart.waiting = waitForRestart(restart, players, home, circle, pitch)
    const { position, velocity } = ball
    const intents = players.map((p, i) => decide[i]({
      tick, self: { ...p }, others: players.filter(q => q !== p).map(q => ({ ...q })),
      ballHeight: Math.round(position.z * 100) / 100,
      ball: { x: position.x, y: position.y, vx: velocity.x, vy: velocity.y },
      restrictedPlayer: period ? undefined : restrictedPlayer, recovering: spent.has(i), bootSwing: boots[i].swing, ownBoot: { ...boots[i] },
      contactAt: recentTouches?.get(p.id),
      justTouched: recentTouches ? time - (recentTouches.get(p.id) ?? -Infinity) < .35
        : last?.player === p.id && time - last.time < .35,
      restart: copyRestart(restart)
    }))
    const frame: MatchFrame = { tick, score: [...score], control, restart: copyRestart(restart), ball: { ...position },
      players: players.map(p => ({ ...p, speed: Math.hypot(p.vx, p.vy) })),
      intents: intents.map(copyIntent),
      boots: boots.map(b => ({ ...b })) }
    eventCount += events.length
    yield { frame, events, frameHits }
    if (tick === ticks) break
    events = []
    frameHits = undefined

    for (let s = 0; s < substeps; s++) {
      const step = tick * substeps + s
      const before = boots
      boots = move(players, intents, pitch)
      if (ankles.size) recover(ankles, boots, ball, before)
      clearPosts(ankles, boots, before, players, pitch)
      if (pending) continue
      // A runner can cross an exclusion line between observations. Require
      // legal positioning at both ends of the contact interval.
      if (restart && (restart.waiting || waitForRestart(restart, players, home, circle, pitch))) {
        yieldToBall(ankles, boots, ball, pitch)
        restart.waiting = true
        continue
      }
      const result = stepBall(ball, players, intents, { start: before, end: boots, spent, ankles },
        last?.team ?? restart!.team, restart, pitch, home, (touches, posts) => {
          let whistle: MatchEvent | undefined
          for (const contact of touches) {
            const { index, fraction, kind, position, speed } = contact
            const p = players[index]
            const event: MatchEvent = { time: secondsAt(step + fraction), kind, team: p.team, player: p.id,
              action: intents[index].action, position, speed }
            if (period) event.decisionTick = tick
            if (last?.player !== p.id) {
              settled = undefined
              control = undefined
            }
            // Keep every physical impulse. Presentation can group a sustained touch.
            events.push(event)
            recentTouches?.set(p.id, event.time)
            if (whistle) continue
            let infringement: 'second-touch' | 'offside' | undefined
            if (restartPlay && p.id === restrictedPlayer) {
              if (restartPlay.separated || posts?.some(h =>
                h.fraction < fraction && !h.touching.includes(index))) infringement = 'second-touch'
            } else if (offside && pitch) {
              // The motor integrates a constant velocity over this short step.
              // Use that actual displacement to judge positions at the touch.
              const back = (1 - fraction) * DT
              const at = players.map(q => ({ ...q, x: q.x - q.vx * back, y: q.y - q.vy * back }))
              const direction = attacks(p.team, home)
              // A controlled clearance can glance off a loaded foot. Neither
              // proximity nor a request by itself makes a deflection deliberate.
              const deliberate = kind === 'strike' ||
                (control === p.id && contact.prepared && intents[index].swing > 0)
              const save = deliberate && offside.pending[p.team ? 0 : 1].size > 0 &&
                goalThreat(contact.incident, direction, pitch, fraction)
              if (offside.touch({ players: at, player: at[index], ball: position, direction,
                deliberate, save, restart: restart?.kind })) infringement = 'offside'
            }
            if (infringement && period) {
              whistle = { time: event.time, kind: infringement, team: p.team, player: p.id, position }
              pending = indirect(p.team ? 0 : 1, position, period.pitch, period.homeDirection)
              last = undefined
              settled = undefined
              control = undefined
              continue
            }
            if (restart) {
              restrictedPlayer = p.id
              if (marked) restartPlay = { kind: restart.kind, separated: false }
            } else if (p.id !== restrictedPlayer) {
              restrictedPlayer = undefined
              restartPlay = undefined
            }
            last = { ...event }
            restart = undefined
          }
          if (whistle) events.push(whistle)
          return !!whistle
        })
      ball = result.ball
      if (branch?.turn) {
        // Integrate sampled angular velocities, never translation / radius.
        // Split at real touches so a late strike cannot spin the ball
        // throughout the approach. Stop at the first whistle or crossing.
        let from = 0, x = 0, y = 0, z = 0
        for (const c of result.contacts) {
          const dt = (c.fraction - from) * DT
          x += c.incident.spin.x * dt
          y += c.incident.spin.y * dt
          z += c.incident.spin.z * dt
          from = c.fraction
        }
        const dt = ((result.stoppedAt ?? result.exit?.fraction ?? 1) - from) * DT
        branch.turn(step, x + ball.spin.x * dt, y + ball.spin.y * dt, z + ball.spin.z * dt)
      }
      if (result.frameHits) for (const { fraction, part, position } of result.frameHits) {
        const hits = frameHits ??= []
        hits.push({ time: secondsAt(step + fraction), part, position })
      }
      if (pending) continue
      if (result.exit) {
        const { kind, team, position, fraction, next } = restartPlay && marked && last
          ? directExit(result.exit, restartPlay.kind, last.team, marked) : result.exit
        events.push({ time: secondsAt(step + fraction), kind, team, position, player: last?.player })
        if (kind === 'goal') score[team]++
        pending = next
        last = undefined
        settled = undefined
        control = undefined
        continue
      }

      // The stationary ball still takes up space before a restart. Do not
      // let an ineligible foot walk through it as the whistle is released.
      yieldToBall(ankles, boots, ball, pitch)
      if (restartPlay && !restartPlay.separated) {
        const index = players.findIndex(q => q.id === restrictedPlayer)
        restartPlay.separated = separated(boots[index], ball.position) ||
          !!result.frameHits?.some(h => !h.touching.includes(index))
      }
      // The drill's diagnostic needs both a prior touch and sustained proximity.
      // Neither a control event nor losing control changes the ball's motion.
      if (!last) continue
      branch?.inspect?.(step + 1, { position: { ...ball.position }, velocity: { ...ball.velocity }, spin: { ...ball.spin } },
        boots.map(b => ({ ...b })), players.map(p => ({ ...p })))
      const p = players.find(q => q.id === last!.player)!
      const close = ball.position.z < bootHeight && distance(p, ball.position) < .85 &&
        Math.hypot(p.vx - ball.velocity.x, p.vy - ball.velocity.y) < 1.6
      if (!close) {
        settled = undefined
        control = undefined
        continue
      }
      settled ??= step + 1
      if (!control && (step + 1 - settled) * DT >= .2) {
        control = p.id
        events.push({ time: secondsAt(step + 1), kind: 'control', player: p.id, team: p.team,
          position: { x: ball.position.x, y: ball.position.y } })
      }
    }
  }
}

// Small games and research continuations collect the very same samples.
export function simulate(options: MatchOptions, branch?: Branch): Replay {
  const replay: Replay = { seed: options.seed, frames: [], events: [] }
  for (const { frame, events, frameHits } of stream(options, branch)) {
    replay.frames.push(frame)
    replay.events.push(...events)
    if (frameHits) (replay.frameHits ??= []).push(...frameHits)
  }
  return replay
}
