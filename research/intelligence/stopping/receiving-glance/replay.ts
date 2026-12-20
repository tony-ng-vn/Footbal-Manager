import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { TICK_HZ } from '../../../../src/types.ts'
import type { Belief, Team } from '../../../../src/small-match/model.ts'
import { fixtures, type Fixture } from '../release-time/fixtures.ts'
import { stopped, type Event } from '../release-time/timing.ts'
import { play } from './match.ts'
import { chooseKick, target } from './native.ts'
import { follow, incoming, limit, response, type Step } from './outcome.ts'
import { detect, stamp, verify, type Decision } from './pair.ts'
import { changes, optionsFor } from './visibility.ts'

// One extra frame delivers any impulse exactly on the last time boundary.
const last = (limit + follow) * TICK_HZ + 1

function observed({ gaze, ball, others }: Belief) {
  return { gaze, ball: ball && { x: ball.x, y: ball.y, age: ball.age },
    others: others.map(({ id, team, x, y, age }) => ({ id, team, x, y, age })) }
}

function compare(a: Belief, b: Belief, config: Fixture) {
  return { delta: changes(a, b, optionsFor(chooseKick, config)), self: a.self,
    parent: observed(a), glance: observed(b) }
}

type Check = ReturnType<typeof stamp>
type Snapshot = ReturnType<typeof compare>
type Opportunity = {
  player: string, tick: number, source: ReturnType<typeof incoming>, next?: Decision,
  start: ReturnType<typeof observed>, self: Belief['self'],
  interrupted: boolean, first: Snapshot | null, later: Snapshot | null, steps: Step[]
}

function step({ view, plan }: Decision, events: Event[]): Step {
  return { tick: view.tick, events, request: plan.action === 'pass' && plan.swing > 0 }
}

// Empty ticks cannot change the event or request tallies. Keep the original
// delivery batches in the ignored trace so these scores can be audited.
function score(player: string, tick: number, steps: Step[]) {
  const evidence = steps.filter(s => s.request || s.events.length)
  return { ...response(player, tick, steps), evidence }
}

// Replay from the original kickoff. The named player has never had an
// eligible glance before this decision, even if another teammate has.
function branch(config: Fixture, focal: Team, chance: Opportunity, history: Check[]) {
  const { player, tick, source, next, steps, first, later } = chance
  const changed: Step[] = []
  assert(next && steps.length === last)
  for (const { sample, inputs, actual } of play(config, focal, tick + last, { replace: player })) {
    const i = sample.frame.tick
    if (i <= tick + 1) verify(history[i], stamp(sample, inputs, actual), i === tick + 1)
    if (i <= tick) continue
    const decision = actual.find(d => d.view.self.id === player)!
    if (i === tick + 1) assert.deepEqual(decision, next)
    changed.push(step(decision, sample.events))
  }
  assert.equal(changed.length, last)
  return { player, tick, source, self: chance.self, start: chance.start, first, later,
    parent: score(player, tick, steps), glance: score(player, tick, changed) }
}

function minute(config: Fixture, focal: Team) {
  const starts = new Map<string, Opportunity>()
  const find = detect(view => target(view, config))
  const history: Check[] = [], prefix: Event[] = []
  const end = 60 * TICK_HZ
  const sham = play(config, focal, end, {})
  for (const { sample, inputs, actual, shadows } of play(config, focal, end, { shadow: true })) {
    const { frame: { tick }, events } = sample
    const control = sham.next()
    assert(!control.done)
    const { sample: original, inputs: sensed, actual: decisions } = control.value
    assert.deepEqual(sample, original)
    assert.deepEqual(actual, decisions)
    assert.deepEqual(inputs, sensed)
    history.push(stamp(sample, inputs, actual))
    prefix.push(...events)
    for (const d of actual) {
      const { id: player, team } = d.view.self
      if (team !== focal) continue
      const other = shadows.get(player)!
      if (find(d, other)) {
        starts.set(player, { player, tick, source: incoming(prefix, player, focal),
          start: observed(d.view), self: d.view.self,
          interrupted: false, steps: [], first: null, later: null })
      }
      const chance = starts.get(player)
      if (!chance) continue
      const age = tick - chance.tick
      if (age <= 0 || age > last) continue
      chance.steps.push(step(d, events))
      if (age === 1) chance.next = other
      if (events.some(stopped)) chance.interrupted = true
      if (!chance.interrupted && (age === 1 || age === TICK_HZ / 4)) {
        chance[age === 1 ? 'first' : 'later'] = compare(d.view, other.view, config)
      }
    }
  }
  assert(sham.next().done)
  const rows = Array.from(starts.values(), chance => branch(config, focal, chance, history))
  const digest = createHash('sha256').update(JSON.stringify(history)).digest('hex')
  return { frames: history.length, digest, rows }
}

export function opening(seed: number) {
  assert(Number.isInteger(seed) && seed >= 78700000 && seed <= 78700007)
  return { seed, games: fixtures(seed).map(({ press, team, fixture }) => ({ press, team, ...minute(fixture, team) })) }
}
