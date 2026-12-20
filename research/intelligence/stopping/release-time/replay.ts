import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { TICK_HZ } from '../../../../src/types.ts'
import type { Belief, Brain, Intent, Runner, Team } from '../../../../src/small-match/model.ts'
import { motor, type Legs } from '../../../../src/small-match/movement.ts'
import { duration } from '../motion-window/observe.ts'
import { gauge, measure, type Batch, type Estimates } from './measure.ts'
import { meter } from './power.ts'
import { loadAt } from './timing.ts'
import { file, fixtures, kickoff, match, players, stream, type Fixture, type Sample, type Squad } from './fixtures.ts'
import { approaches, selection } from './choices.ts'

const { releaseTime } = await import(file('small-match/release-probe'))
const { squadBrain }: { squadBrain: Squad } = await import(file('eleven/approach-probe'))
const { windup, copyIntent }: { windup: Estimates['windup'], copyIntent: (intent: Intent) => Intent }
  = await import(file('small-match/model'))
const estimates: Estimates = { releaseTime, windup }

export type Observer = {
  decision(view: Belief, request?: Intent): void
  step(end: number, players: Runner[]): void
}

export function minute(config: Fixture, focal: Team, observer?: Observer) {
  const { seed, teams } = config
  const period = kickoff(config)
  const referenceViews = new Map<string, { view: Belief, plan: Intent }>()
  const checked = new Set<string>()
  const original = match(structuredClone(config), { seconds: duration, observe(view, plan) {
    assert(!referenceViews.has(view.self.id))
    referenceViews.set(view.self.id, { view, plan })
  } })
  const instrument = meter(), proposals = approaches()
  const legs: Legs = new Map()
  const batches: Batch[] = []
  const requests: Parameters<typeof measure>[0][] = []
  const digest = createHash('sha256')
  let changes = 0, frames = 0, strikes = 0, matched = 0, strokes = 0
  let expected: Sample | undefined
  let current: Batch

  // Replay the stock controllers in lockstep. A choice is read only after
  // the stock brain has returned it. No measurement can choose a kick.
  function brain(team: Team): Brain {
    const make = players(config, team, (view, plan) => {
      const saved = referenceViews.get(view.self.id)
      assert(saved && !checked.has(view.self.id))
      assert.deepEqual(view, saved.view)
      assert.deepEqual(plan, saved.plan)
      checked.add(view.self.id)
    }, squadBrain)
    return () => {
      const decide = make(), track = gauge()
      return sight => {
        const intent = decide(sight)
        const id = sight.self.id, saved = referenceViews.get(id)
        assert(saved && saved.view.tick === current.tick && checked.delete(id))
        assert.deepEqual(copyIntent(intent), saved.plan)
        referenceViews.delete(id)
        if (team === focal) {
          const row = track(saved.view, intent, sight.bootSwing ?? 0, current.active)
          const plan = selection(intent)
          if (plan) proposals.see(saved.view, plan, intent.swing > 0, !!row)
          if (row) requests.push(row)
          observer?.decision(saved.view, row && saved.plan)
        }
        return intent
      }
    }
  }

  const replay = stream({ period, seconds: duration, seed, motor: () => instrument.wrap(motor(legs), legs),
    brains: [brain(0), brain(1)] }, {
    before(state) {
      assert.equal(state.tick, frames)
      const step = original.next()
      assert(!step.done && step.value.period === 1 && step.value.frame.tick === frames)
      assert.equal(referenceViews.size, 22)
      const { period: _, changes: recorded, ...sample } = step.value
      expected = sample
      current = { tick: state.tick, events: sample.events, frameHits: sample.frameHits,
        strokes: instrument.before(state), plants: instrument.plants(), active: new Map() }
      batches.push(current)
      // The real sideline made each adjustment before this tick's choices.
      for (const c of recorded) {
        const plan = teams[c.team].plan
        assert.equal(c.tick, state.tick)
        assert.equal(plan[c.key], c.before)
        plan[c.key] = c.after
        changes++
      }
      digest.update(JSON.stringify(step.value))
    },
    inspect(end, _ball, _boots, players) {
      instrument.inspect(end)
      observer?.step(end, players)
    },
  })
  for (const sample of replay) {
    assert.deepEqual(sample, expected)
    assert.equal(referenceViews.size, 0)
    const batch = batches[frames++]
    strokes += batch.strokes.length
    for (const event of batch.events) if (event.kind === 'strike') {
      strikes++
      if (loadAt(event, batch.strokes)) matched++
    }
  }
  assert.equal(frames, TICK_HZ * duration + 1)
  assert(original.next().done)
  const rows = requests.map(r => measure(r, batches, estimates))
  for (const row of rows) {
    const choice = proposals.rows.find(p => p.player === row.player && p.tick === row.choice)
    assert(choice)
    if (row.initial && row.tick - row.choice <= TICK_HZ) assert(choice.request === row.tick && choice.eligible)
  }
  return { digest: digest.digest('hex'), frames, changes, strikes, matched, strokes, rows, choices: proposals.rows }
}

export function opening(seed: number) {
  const games = fixtures(seed).map(({ fixture, team, press }) =>
    ({ press, team, kickoff: fixture.opening, ...minute(fixture, team) }))
  return { seed, games }
}
