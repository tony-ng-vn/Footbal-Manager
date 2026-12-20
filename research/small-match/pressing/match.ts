import assert from 'node:assert/strict'
import { simulate, type MatchState } from '../../../src/small-match/engine.ts'
import type { Belief, Brain, Intent, Replay, Support, Team } from '../../../src/small-match/model.ts'
import { motor, type Legs } from '../../../src/small-match/movement.ts'
import { makeBrain, playerMemory } from '../../../src/small-match/player.ts'
import { makeSupport, support } from '../../../src/small-match/team.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { audit } from '../evaluation/audit.ts'
import { opportunity, type Cover } from './choice.ts'
import { horizon, losses, pendingPass, terminal, type Loss } from './window.ts'

type Snapshot = { state: MatchState, minds: ReturnType<typeof playerMemory>[], legs: Legs }
type Options = [Support, Support]

const opponents = {
  compact: makeSupport({ range: 5.5, depth: .64 }),
  stretched: makeSupport({ range: 10, depth: .24 }),
}

export function minute(seed: number, side?: Team) {
  const opponent = side === undefined ? 'default' : seed % 4 < 2 ? 'compact' : 'stretched'
  const options: Options = [support, support]
  if (opponent !== 'default') options[side === 0 ? 1 : 0] = opponents[opponent]
  const original = simulate({ seed, motor, brains: [makeBrain(options[0]), makeBrain(options[1])] })
  const { errors, warnings, teams } = audit(original)
  assert.deepEqual(errors, [], 'Audit failed for ' + seed + ' ' + side + ' ' + JSON.stringify(errors))
  const { starts, late, superseded } = losses(original.events, side)
  const count = side === undefined ? teams[0].turnovers + teams[1].turnovers : teams[side].turnovers
  assert.equal(starts.length + late + superseded, count)

  // Like the release study, replay once to copy only requested pre-decision
  // states. Here the two sides can have different support functions.
  const ticks = new Set(starts.map(loss => loss.tick))
  const snapshots = new Map<number, Snapshot>()
  const minds: Snapshot['minds'] = [], legs: Legs = new Map()
  const eventCounts: number[] = []
  const brain = (tactic: Support): Brain => () => {
    const memory = playerMemory()
    minds.push(memory)
    return makeBrain(tactic)(memory)
  }
  const repeat = simulate({ seed, brains: [brain(options[0]), brain(options[1])], motor: () => motor(legs) }, {
    before(state) {
      eventCounts.push(state.eventCount)
      if (ticks.has(state.tick)) snapshots.set(state.tick, structuredClone({ state, minds, legs }))
    }
  })
  assert.deepEqual(repeat, original, 'Minute did not repeat at seed ' + seed)

  function at(loss: Loss) {
    const snapshot = snapshots.get(loss.tick)!
    const end = loss.tick + horizon * TICK_HZ
    let until = eventCounts[end]
    // A placement at the last observation is part of this branch, whereas
    // any new fraction-zero boot contact belongs to the next step.
    if (original.events[until]?.kind === 'restart' && original.events[until].time === end / TICK_HZ) until++
    const expected = {
      frames: original.frames.slice(loss.tick, end + 1),
      events: original.events.slice(snapshot.state.eventCount, until)
    }
    const current = continuePlay(snapshot, options, loss, 'current')
    assert.deepEqual(current.replay.frames, expected.frames, 'Frames changed at ' + seed + '/' + loss.tick)
    assert.deepEqual(current.replay.events, expected.events, 'Events changed at ' + seed + '/' + loss.tick)
    assert.deepEqual(current.replay.frameHits ?? [], (original.frameHits ?? []).filter(h =>
      h.time >= loss.tick / TICK_HZ && h.time <= end / TICK_HZ))

    function compare(policy: 'visible' | 'screen') {
      const switchAt = (c: Choice) => takesScreen(policy, c.cover)
      const first = current.choices.find(switchAt)
      // Up to the scoring cutoff the two paths are identical by construction
      // if no observed decision would change. Keep these cases in the sample.
      if (!first) return current
      const other = continuePlay(snapshot, options, loss, policy)
      assert.deepEqual(other.choices.find(switchAt), first, 'Different sight or plan at the switch')
      const before = first.view.tick - loss.tick
      assert.deepEqual(other.replay.frames.slice(0, before), current.replay.frames.slice(0, before))
      assert.deepEqual(continuePlay(snapshot, options, loss, policy), other, 'Changed branch did not repeat')
      return other
    }
    const pending = pendingPass(original.events, snapshot.state.eventCount, loss.team)
    return { current, compare, pending }
  }

  return { seed, side, opponent, late, superseded, warnings: warnings.map(w => w.code), starts, at }
}

type Choice = { view: Belief, plan: Intent, cover: Cover }
type Policy = 'current' | 'visible' | 'screen'
const takesScreen = (policy: Policy, cover: Cover) =>
  policy === 'screen' || (policy === 'visible' && cover !== 'covered')

function continuePlay(snapshot: Snapshot, options: Options, loss: Loss, policy: Policy) {
  const { state, legs, minds } = structuredClone(snapshot)
  const choices: Choice[] = []
  let index = 0
  const brain = (team: Team): Brain => () => {
    const memory = minds[index++]
    if (team !== loss.team) return makeBrain(options[team])(memory)
    let view!: Belief
    const decide = makeBrain(options[team], { observe: b => { view = b } })(memory)
    return sight => {
      const plan = decide(sight)
      if (view.tick >= loss.tick + TICK_HZ) return plan
      const offer = opportunity(view, plan)
      if (!offer) return plan
      choices.push({ view, plan, cover: offer.cover })
      return takesScreen(policy, offer.cover) ? offer.screen : plan
    }
  }
  const replay: Replay = simulate({ seed: state.seed, seconds: state.tick / TICK_HZ + horizon,
    motor: () => motor(legs), brains: [brain(0), brain(1)] }, { from: state })
  // Truncate the analyst's counts after play. Never signal recovery to a player.
  const stop = replay.events.find(e => terminal(e, loss.team))?.time ?? Infinity
  return { choices: choices.filter(c => c.view.tick / TICK_HZ < stop), replay }
}
