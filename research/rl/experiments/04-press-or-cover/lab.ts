// Matched continuations for the press-or-cover choice.
//
// One source minute is played once. Wherever a decision should be judged, the
// match state, all six memories and the legs are copied, and play continues
// from that instant with one forced change. This is the machinery of
// research/small-match/pressing/match.ts with the choice read at the brain's
// `closeDown` hook, so a learned module in a TeamSpec plays exactly what was
// measured here.
import assert from 'node:assert/strict'
import { simulate, stream, type MatchState } from '../../../../src/small-match/engine.ts'
import { field, type Belief, type Brain, type MatchEvent, type MatchFrame, type MatchOptions, type Replay, type Team } from '../../../../src/small-match/model.ts'
import { motor, type Legs } from '../../../../src/small-match/movement.ts'
import { makeBrain, playerMemory } from '../../../../src/small-match/player.ts'
import { makeSupport, type SupportProfile } from '../../../../src/small-match/team.ts'
import { trackBall } from '../../../../src/small-match/perception/gaze.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { horizon, losses, pendingPass, score, terminal, type Loss } from '../../../small-match/pressing/window.ts'
import { features, offer, type Chooser } from './choice.ts'

export type Side = { label: string, profile?: SupportProfile, attention?: 'torso' | 'trackBall', choose?: Chooser }
// Replace one side's choice on decision ticks [from, until). Play outside that span is the side's own.
export type Force = { team: Team, from: number, until: number, choose?: Chooser }
export type Decision = { tick: number, player: string, team: Team, obs: number[], cover: boolean }
type Snapshot = { state: MatchState, minds: ReturnType<typeof playerMemory>[], legs: Legs }
export type Outcome = ReturnType<typeof score>

const cover: Chooser = () => true

function brain(side: Side, team: Team, memory: () => ReturnType<typeof playerMemory>, log?: Decision[], force?: Force): Brain {
  const support = makeSupport(side.profile)
  return () => {
    const closeDown = (view: Belief) => {
      const screen = offer(view, support)
      if (!screen) return
      const obs = features(view, screen.target, team === 0 ? 1 : -1, field)
      const forced = force && force.team === team && view.tick >= force.from && view.tick < force.until
      const choose = forced ? force.choose : side.choose
      const takes = choose ? choose(obs) : false
      log?.push({ tick: view.tick, player: view.self.id, team, obs, cover: takes })
      return takes ? screen : undefined
    }
    return makeBrain(support, { ...(side.attention === 'trackBall' ? { attention: trackBall } : {}), closeDown })(memory())
  }
}

function continuation(game: Source, tick: number, seconds: number, force?: Force, log?: Decision[]) {
  const snapshot = game.snapshots.get(tick)
  assert(snapshot, 'No copy of the match at tick ' + tick)
  const { state, minds, legs } = structuredClone(snapshot)
  let index = 0
  const next = () => minds[index++]
  const options: MatchOptions = {
    seed: state.seed, seconds: Math.min(60, tick / TICK_HZ + seconds), motor: () => motor(legs),
    brains: [brain(game.sides[0], 0, next, log, force), brain(game.sides[1], 1, next, log, force)],
  }
  return { options, state }
}

// Play one minute and keep a copy of the match wherever `want` says so, plus
// at every tick that follows a contact or a change of settled control. A
// turnover's decision tick always follows its control event, so those copies
// cover every registered window.
export function source(seed: number, sides: [Side, Side], want: (state: MatchState, log: readonly Decision[]) => boolean = () => false) {
  function pass(keep: (state: MatchState, fresh: boolean, log: readonly Decision[]) => boolean) {
    const minds: Snapshot['minds'] = [], legs: Legs = new Map(), log: Decision[] = []
    const snapshots = new Map<number, Snapshot>(), eventCounts: number[] = []
    const memory = () => { const m = playerMemory(); minds.push(m); return m }
    let previous: string | undefined, events = 0
    const replay = simulate({ seed, motor: () => motor(legs), brains: [brain(sides[0], 0, memory, log), brain(sides[1], 1, memory, log)] }, {
      before(state) {
        eventCounts.push(state.eventCount)
        if (keep(state, state.eventCount !== events || state.control !== previous, log))
          snapshots.set(state.tick, structuredClone({ state, minds, legs }))
        previous = state.control
        events = state.eventCount
      },
    })
    return { replay, snapshots, eventCounts, log }
  }
  const first = pass((state, fresh, log) => fresh || want(state, log))
  return { ...first, sides, seed,
    // A tick that was not kept is recovered by replaying the same minute.
    need(ticks: number[]) {
      const missing = ticks.filter(t => !first.snapshots.has(t))
      if (!missing.length) return 0
      const again = pass(state => missing.includes(state.tick))
      assert.deepEqual(again.replay.events.length, first.replay.events.length, 'Source minute did not repeat at seed ' + seed)
      for (const t of missing) first.snapshots.set(t, again.snapshots.get(t)!)
      return missing.length
    },
  }
}
// True positions, used only to decide where to keep a copy: an eligible
// decision needs a rival within 1.5 m of the ball.
export const rivalNearBall = (state: MatchState, team: Team) => state.players.some(p => p.team !== team &&
  Math.hypot(p.x - state.ball.position.x, p.y - state.ball.position.y) < 1.7)
export type Source = ReturnType<typeof source>

// The unchanged path over `seconds` from `tick`, cut from the source minute.
export function original(game: Source, tick: number, seconds = horizon): Pick<Replay, 'frames' | 'events'> {
  const { replay, eventCounts } = game
  const end = Math.min(tick + seconds * TICK_HZ, replay.frames.length - 1)
  let until = eventCounts[end]
  // A placement at the last observation belongs to this branch.
  if (replay.events[until]?.kind === 'restart' && replay.events[until].time === end / TICK_HZ) until++
  return { frames: replay.frames.slice(tick, end + 1), events: replay.events.slice(eventCounts[tick], until) }
}

export function branch(game: Source, tick: number, force?: Force, seconds = horizon, log?: Decision[]) {
  const { options, state } = continuation(game, tick, seconds, force, log)
  return simulate(options, { from: state })
}

// The registered score ignores everything after the first terminal event.
// Keep that entire sample, including substep contacts. Clips still use branch().
export function forcedOutcome(game: Source, loss: Loss, force: Force): Outcome {
  const { options, state } = continuation(game, loss.tick, horizon, force)
  const frames: MatchFrame[] = [], events: MatchEvent[] = []
  for (const sample of stream(options, { from: state })) {
    frames.push(sample.frame)
    events.push(...sample.events)
    if (sample.events.some(e => terminal(e, loss.team))) break
  }
  return outcome(game, loss, { frames, events })
}

export function turnovers(game: Source, only?: Team) {
  const found = losses(game.replay.events, only)
  const recovered = game.need(found.starts.map(l => l.tick))
  return { ...found, recovered }
}

// Score five seconds from a decision tick for `team`, as window.ts does from a turnover.
export function outcome(game: Source, loss: Loss, path: Pick<Replay, 'frames' | 'events'>): Outcome {
  return score(loss, path, pendingPass(game.replay.events, game.eventCounts[loss.tick], loss.team))
}

// The side's eligible decisions in [from, until) before the window's terminal event.
export function decisions(game: Source, team: Team, from: number, until: number, path = original(game, from)) {
  const stop = path.events.find(e => terminal(e, team))?.time ?? Infinity
  return game.log.filter(d => d.team === team && d.tick >= from && d.tick < until && d.tick / TICK_HZ < stop)
}

export const forceCover = (team: Team, from: number, ticks: number): Force => ({ team, from, until: from + ticks, choose: cover })
export const forceChase = (team: Team, from: number, ticks: number): Force => ({ team, from, until: from + ticks })
export const forcePolicy = (team: Team, from: number, ticks: number, choose?: Chooser): Force => ({ team, from, until: from + ticks, choose })
export { horizon, TICK_HZ }
export type { Loss, MatchEvent, MatchFrame }
