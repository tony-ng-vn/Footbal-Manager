import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { TICK_HZ } from '../../../../../src/types.ts'
import type { Belief, Sight, Team } from '../../../../../src/small-match/model.ts'
import type { Event } from '../../release-time/timing.ts'
import { file, players, type Fixture, type Squad } from '../../release-time/fixtures.ts'
import type { Decision } from '../pair.ts'
import { limit } from '../outcome.ts'
import { selection, compare, type Choose, type Picked } from './rank.ts'
import { baseline, record, type Bid, type Original, type Recorded } from '../values/measure.ts'
import { firstChoice } from './window.ts'
import { history } from '../windows/history.ts'
import { timeline } from '../windows/timeline.ts'
import type { Attempt } from '../windows/summary.ts'

const { chooseKick }: { chooseKick: Choose } = await import(file('small-match/option-probe'))
const { chooseKick: measured }: { chooseKick: Recorded } = await import(file('small-match/value-probe'))
const { squadBrain }: { squadBrain: Squad } = await import(file('eleven/choice-probe'))

type Start = { player: string, tick: number }
type Frozen = {
  delay: number, agreedBefore: boolean, entry: Picked, parent: Belief, glance: Belief
}

function evaluate({ delay, agreedBefore, entry, parent, glance }: Frozen, tables: Bid[][]) {
  const opponents = (v: Belief) => v.others.filter(p => p.team !== v.self.team)
  const newer = (u: Belief, v: Belief) => opponents(v).filter(p =>
    p.age < (u.others.find(q => q.id === p.id)?.age ?? Infinity)).map(p => p.id)
  const menus: Original[][] = []
  const result = compare(baseline(chooseKick, menus), entry, parent, glance)
  // Observe a second pass through the same chooser after play has ended.
  // Require identical kicks and candidate order in both private views.
  assert.deepEqual(compare(record(measured, tables, menus), entry, parent, glance), result)
  assert.equal(tables.length, menus.length)
  return {
    ms: delay * 1000 / TICK_HZ, agreedBefore,
    parentAge: parent.ball?.age ?? null, glanceAge: glance.ball?.age ?? null,
    newer: newer(parent, glance), older: newer(glance, parent),
    ...result,
  }
}

// Replay only the named receivers' original controller on copied inputs.
// Their outputs are never read by another player or the motor.
export function observer(config: Fixture, team: Team, starts: Start[]) {
  const decisions: Decision[] = []
  const create = players(structuredClone(config), team,
    (view, plan) => decisions.push({ view, plan }), squadBrain)
  const tracks = starts.map(({ player, tick }) => ({
    player, tick, decide: create(), first: firstChoice(player, tick), choice: null as Frozen | null,
    samples: null as ReturnType<typeof history> | null,
  }))
  assert.equal(new Set(tracks.map(r => r.player)).size, starts.length)
  function watch(tick: number, events: Event[], inputs: Sight[], actual: Decision[], shadows: Map<string, Decision>) {
    for (const track of tracks) {
      if (tick > track.tick + limit * TICK_HZ) continue
      const index = inputs.findIndex(v => v.self.id === track.player)
      const plan = track.decide(structuredClone(inputs[index]))
      assert.equal(decisions.length, 1)
      const original = actual[index]
      assert.deepEqual(decisions.pop(), original)
      const other = shadows.get(track.player)!
      if (!track.samples) {
        const profile = config.teams[team].roster.find(p => p.number === original.view.self.number)
        assert(profile && 'peripheral' in profile && typeof profile.peripheral === 'number')
        track.samples = history(track.tick, profile.peripheral)
      }
      if (!track.choice) track.samples.watch(inputs[index], original.view, other.view)
      if (tick < track.tick) continue
      if (tick === track.tick) {
        assert.deepEqual(original, other)
        continue
      }
      const entry = selection(plan)
      const window = track.first(tick, events, !!entry, isDeepStrictEqual(original.plan, other.plan))
      if (window) {
        assert(entry && !track.choice)
        track.choice = { ...window, entry, parent: structuredClone(original.view), glance: structuredClone(other.view) }
      }
    }
  }
  function read(save: (attempt: Attempt) => void) {
    return tracks.map(({ player, tick, choice, samples }) => {
      const tables: Bid[][] = []
      const first = choice ? evaluate(choice, tables) : null
      assert(samples)
      const cuts = !choice ? null : first?.agreedBefore && first.after
        ? timeline(chooseKick, samples, choice, first.before, first.after) : []
      save({ player, tick, cuts })
      return { player, tick, first, tables }
    })
  }
  return { watch, read }
}
