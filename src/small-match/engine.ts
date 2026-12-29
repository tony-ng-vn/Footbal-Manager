import { ready, reach, type Dive, type Surface } from './keeper.ts'
import { hold, release, holdLimit } from './distribution.ts'
import { bootAt, motor } from './movement.ts'
import { roleBrain, type RolePolicy } from './player.ts'
import { copyBall, DT, stationary, type Ball } from '../physics/types.ts'
import { rng } from '../random.ts'
import { TICK_HZ } from '../types.ts'
import { controlSeconds, copyIntent, distance, inControlRange, substeps, touchSeconds } from './model.ts'
import type { Boot, MatchEvent, MatchFrame, Point, Restart, Runner, MatchOptions, Team, Replay, Period, FrameImpact } from './model.ts'
import { createOffside, type OffsideState } from './rules/offside.ts'
import { attacks, directExit, indirect, kickoff, waitForRestart, type Placement } from './rules/boundary.ts'
import { clearPosts, recover, separated, yieldToBall, type Ankles } from './ankle.ts'
import { goalThreat, releaseSwings, stepBall } from './rules/contact.ts'

export { substeps }
// Divide once so a tick-boundary contact cannot round to before its own command.
const secondsAt = (step: number) => step / (TICK_HZ * substeps)
const copyRestart = (r?: Restart) => r && { ...r, spot: { ...r.spot } }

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

// To resume before a decision, copy this mutable state and the controller memories together.
export type MatchState = {
  seed: number, tick: number, players: Runner[], spent: Set<number>, boots: Boot[], score: [number, number], ankles: Ankles,
  pending?: Placement, restart?: Restart, ball: Ball, last?: MatchEvent,
  dives?: Map<number, Dive>
  held?: { index: number, since: number }
  // Players remember their own touches even if the referee has seen a later one.
  recentTouches?: Map<string, number>
  restrictedPlayer?: string, settled?: number, control?: string, eventCount: number, offside?: OffsideState
  // On a marked pitch, remember the restart until a different player touches it.
  restartPlay?: { kind: Restart['kind'], separated: boolean }
}
// World rotation in radians per played substep, indexed from zero on the absolute clock.
export type ReadTurn = (step: number, x: number, y: number, z: number) => void

type Branch = {
  turn?: ReadTurn
  from?: MatchState
  before?: (state: MatchState) => void
  // Detached samples after a complete 120 Hz step, for observers only.
  inspect?: (step: number, ball: Ball, boots: Boot[], players: Runner[]) => void
}

function startMatch(seed: number, period?: Period): MatchState {
  const opening = period?.opening ?? (seed & 1 ? 1 : 0)
  const players = period ? period.players.map(p => ({ ...p })) : formation(seed, opening)
  const boots = players.map(p => bootAt(p))
  const pending = kickoff(opening)
  return { seed, tick: period?.startTick ?? 0, players, ankles: new Map(), spent: new Set(),
    score: period ? [...period.score] : [0, 0], boots, pending,
    ball: stationary(pending.spot), eventCount: 0 }
}

export type Sample = { frame: MatchFrame, events: MatchEvent[], frameHits?: FrameImpact[] }

// A runner knows their own limits. Other brains and the replay get motion only.
function visibleRunner(p: Runner) {
  if (!p.physical) return p
  const { physical, ...visible } = p
  return visible
}

// A continuation uses the original clock. Its first frame is the supplied
// tick, and only events after that decision appear in the returned segment.
export function stream(options: MatchOptions, branch?: Branch): Generator<Sample> {
  // Any brain can keep or edit its input. A continuation can even replace
  // runners between observations, so take each snapshot at decision time.
  return streamWithViews(options, branch, players => p => players.filter(q => q !== p).map(q => ({ ...visibleRunner(q) })))
}

/** @internal Only built-in sensors and the built-in motor can access the period's live runners. */
export function streamWithRoles({ seed, seconds, period, policies, coach, turn }: {
  seed: number, seconds?: number, period: Period, policies: readonly [RolePolicy, RolePolicy]
  turn?: ReadTurn, coach?: (state: Pick<MatchState, 'tick' | 'players' | 'ball'>) => void
}): Generator<Sample> {
  const options: MatchOptions = { seed, seconds, period, motor,
    brains: [roleBrain(policies[0]), roleBrain(policies[1])] }
  function before({ tick, players, ball, pending, restart }: MatchState) {
    if (tick % TICK_HZ !== 0 || pending || restart) return
    coach?.({ tick, players: players.map(p => ({ ...p })), ball: copyBall(ball) })
  }
  return streamWithViews(options, { before, turn }, players => {
    // Controllers and sensor lists share the same fixed slots until the next period.
    const others = players.map(p => players.filter(q => q !== p))
    return (_, index) => others[index]
  })
}

function* streamWithViews({ seed, seconds = 60, brains, motor, period }: MatchOptions, branch: Branch | undefined,
  prepare: (players: readonly Runner[]) => (self: Runner, index: number) => Runner[]): Generator<Sample> {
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
  const dives = from.dives ?? new Map<number, Dive>()
  if (marked && !from.dives) players.forEach((p, i) => { if (p.keeper) dives.set(i, ready()) })
  const surfaces: Surface[] = []
  let held = from.held
  const decide = players.map(p => brains[p.team]())
  const others = prepare(players)
  const move = motor()
  const turn = branch?.turn && { x: 0, y: 0, z: 0, record: branch.turn }
  let events: MatchEvent[] = [], frameHits: FrameImpact[] | undefined
  function loseControl() {
    settled = undefined
    control = undefined
  }
  let eventCount = from.eventCount
  for (let tick = from.tick; tick <= ticks; tick++) {
    branch?.before?.({ seed, tick, players, spent, score, ankles, boots, pending, restart, ball, last,
      dives, held, recentTouches, restrictedPlayer, restartPlay, settled, control, eventCount: eventCount + events.length, offside: offside?.pending })
    const time = tick / TICK_HZ
    // Keep the crossing at the whistle. A shorter recording still shows the next restart.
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
      tick, self: { ...p }, others: others(p, i),
      ballHeight: Math.round(position.z * 100) / 100,
      ball: { x: position.x, y: position.y, vx: velocity.x, vy: velocity.y },
      restrictedPlayer: period ? undefined : restrictedPlayer, recovering: spent.has(i), bootSwing: boots[i].swing, ownBoot: { ...boots[i] },
      holder: held && players[held.index].id,
      heldFor: held?.index === i ? time - held.since : undefined,
      contactAt: recentTouches?.get(p.id),
      justTouched: recentTouches ? time - (recentTouches.get(p.id) ?? -Infinity) < touchSeconds
        : last?.player === p.id && time - last.time < touchSeconds,
      restart: copyRestart(restart)
    }))
    const frame: MatchFrame = { tick, score: [...score], control, restart: copyRestart(restart), ball: { ...position },
      players: players.map(p => ({ ...visibleRunner(p), speed: Math.hypot(p.vx, p.vy) })),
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
      // Runners can cross the exclusion line between observations.
      if (restart && !pending) restart.waiting ||= waitForRestart(restart, players, home, circle, pitch)
      if (pending || restart?.waiting) {
        releaseSwings(spent, boots, intents)
        if (!pending) yieldToBall(ankles, boots, ball, pitch, players)
        continue
      }
      if (turn) turn.x = turn.y = turn.z = 0
      surfaces.length = 0
      for (const [i, dive] of dives)
        reach(i, players[i], intents[i].reach, attacks(players[i].team, home), dive, step * DT, surfaces)
      if (held && marked) {
        const { index, since } = held
        const p = players[index], intent = intents[index], direction = attacks(p.team, home)
        const time = secondsAt(step + 1)
        releaseSwings(spent, boots, intents)
        const gathered = hold(ball, p, direction, marked)
        if ((tick / TICK_HZ >= since && gathered && intent.action === 'pass' && intent.aim) || time + DT >= since + holdLimit) {
          const speed = release(ball, intent.aim, direction)
          const position = { x: ball.position.x, y: ball.position.y }
          offside?.touch({ players, player: p, ball: position, direction, deliberate: true })
          last = { kind: 'touch', handling: 'throw', time, player: p.id, team: p.team,
            position, speed, decisionTick: tick, action: 'pass' }
          events.push(last)
          recentTouches?.set(p.id, time)
          held = undefined
          loseControl()
        }
        branch?.inspect?.(step + 1, copyBall(ball), boots.map(b => ({ ...b })), players.map(p => ({ ...p })))
        continue
      }
      const result = stepBall(ball, players, intents, { start: before, end: boots, spent, ankles, surfaces },
        last?.team ?? restart!.team, restart, pitch, home, (touches, posts) => {
          let whistle: MatchEvent | undefined
          for (const contact of touches) {
            const { index, fraction, kind, position, speed } = contact
            const p = players[index]
            const event: MatchEvent = { time: secondsAt(step + fraction), kind, team: p.team, player: p.id,
              action: intents[index].action, decisionTick: tick, position, speed }
            if (contact.save) event.handling = contact.save
            if (last?.player !== p.id) loseControl()
            events.push(event)
            recentTouches?.set(p.id, event.time)
            if (whistle) continue
            let infringement: 'second-touch' | 'offside' | undefined
            if (restartPlay && p.id === restrictedPlayer) {
              if (restartPlay.separated || posts?.some(h =>
                h.fraction < fraction && !h.touching.includes(index))) infringement = 'second-touch'
            } else if (offside && pitch) {
              // Rewind along the pitch to the touch within this constant-velocity step.
              const back = (1 - fraction) * DT
              const direction = attacks(p.team, home)
              // Only actual contact with a loaded foot can count as a deliberate clearance.
              const deliberate = kind === 'strike' ||
                (control === p.id && contact.prepared && intents[index].swing > 0)
              const save = deliberate && offside.pending[p.team ? 0 : 1].size > 0 &&
                goalThreat(contact.incident, direction, pitch, fraction)
              if (offside.touch({ players, player: p, ball: position, direction, deliberate, save,
                restart: restart?.kind }, q => q.x - q.vx * back)) infringement = 'offside'
            }
            if (infringement && period) {
              whistle = { time: event.time, kind: infringement, team: p.team, player: p.id, position }
              pending = indirect(p.team ? 0 : 1, position, period.pitch, period.homeDirection)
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
        }, turn)
      ball = result.ball
      if (turn) turn.record(step, turn.x, turn.y, turn.z)
      if (result.frameHits) for (const { fraction, part, position } of result.frameHits)
        (frameHits ??= []).push({ time: secondsAt(step + fraction), part, position })
      if (!pending && result.exit) {
        const { kind, team, position, fraction, next } = restartPlay && marked && last
          ? directExit(result.exit, restartPlay.kind, last.team, marked) : result.exit
        events.push({ time: secondsAt(step + fraction), kind, team, position, player: last?.player })
        if (kind === 'goal') score[team]++
        pending = next
      }
      if (pending) {
        last = undefined
        loseControl()
        continue
      }

      if (result.caught !== undefined) {
        const index = result.caught, p = players[index]
        held = { index, since: last!.time }
        control = p.id
        events.push({ time: held.since, kind: 'control', player: p.id, team: p.team,
          position: { x: ball.position.x, y: ball.position.y } })
        continue
      }

      // Keep boots clear of the stationary ball before a legal restart.
      yieldToBall(ankles, boots, ball, pitch, players)
      if (restartPlay && !restartPlay.separated) {
        const index = players.findIndex(q => q.id === restrictedPlayer)
        restartPlay.separated = separated(boots[index], ball.position) ||
          !!result.frameHits?.some(h => !h.touching.includes(index))
      }
      if (!last) continue
      branch?.inspect?.(step + 1, copyBall(ball),
        boots.map(b => ({ ...b })), players.map(p => ({ ...p })))
      const p = players.find(q => q.id === last!.player)!
      if (!inControlRange(p, ball)) {
        loseControl()
        continue
      }
      settled ??= step + 1
      if (!control && (step + 1 - settled) * DT >= controlSeconds) {
        control = p.id
        events.push({ time: secondsAt(step + 1), kind: 'control', player: p.id, team: p.team,
          position: { x: ball.position.x, y: ball.position.y } })
      }
    }
  }
}

export function appendSample(replay: Replay, { frame, events, frameHits }: Sample) {
  replay.frames.push(frame)
  replay.events.push(...events)
  if (frameHits) (replay.frameHits ??= []).push(...frameHits)
}

export function simulate(options: MatchOptions, branch?: Branch): Replay {
  const replay: Replay = { seed: options.seed, frames: [], events: [] }
  for (const sample of stream(options, branch)) appendSample(replay, sample)
  return replay
}
