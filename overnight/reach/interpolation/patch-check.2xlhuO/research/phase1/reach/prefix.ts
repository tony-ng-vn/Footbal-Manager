// Compare the actual match with a motor observer in lockstep. Reuse the
// release-time meter to identify which substep spent each powered swing.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { formation } from '../../../src/eleven/formation.ts'
import { squadBrain } from '../../../src/eleven/decisions.ts'
import { match, reference, type Fixture } from '../../../src/eleven/match.ts'
import { DT } from '../../../src/physics/types.ts'
import { impact } from '../../../src/physics/strike.ts'
import { stream, substeps } from '../../../src/small-match/engine.ts'
import type { MatchEvent, Team } from '../../../src/small-match/model.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { rolling } from '../../contact/drills.ts'
import { meter } from '../../intelligence/stopping/release-time/power.ts'
import { loadAt, type Stroke } from '../../intelligence/stopping/release-time/timing.ts'

const seconds = 15
const hash = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex')

function square(swing: number) {
  const b = rolling(0, 0)
  impact(b, { x: swing, y: 0, z: 0 }, { x: 1, y: 0, z: 0 })
  return b.velocity.x
}

function prefix(config: Fixture) {
  const { seed, pitch, teams, homeDirection, opening, offside } = config
  const fixture = structuredClone(config)
  const cpu = process.cpuUsage(), start = performance.now()
  const samples = Array.from(match(fixture, { seconds }))
  const wallMs = performance.now() - start, used = process.cpuUsage(cpu)
  assert.equal(samples.length, seconds * TICK_HZ + 1)
  const slot = (side: Fixture['teams'][number]) => ({ roles: side.plan.roles, starter: side.starter })
  const period = formation(seed, pitch, [slot(teams[0]), slot(teams[1])], homeDirection, opening)
  period.endTick = config.halfSeconds * TICK_HZ
  period.offside = offside
  const brain = (team: Team) => squadBrain(team, homeDirection, pitch, teams[team].plan,
    new Map(teams[team].roster.map(p => [p.number, p])), undefined, offside)
  const instrument = meter()
  let strokes: Stroke[] = []
  const replay = stream({ seed, period, seconds, brains: [brain(0), brain(1)],
    motor: () => instrument.wrap(motor()) }, {
    before(state) {
      strokes = instrument.before(state)
      for (const change of samples[state.tick].changes) {
        const plan = teams[change.team].plan
        assert.equal(plan[change.key], change.before)
        plan[change.key] = change.after
      }
    },
    inspect(end) { instrument.inspect(end) }
  })
  const events = samples.flatMap(s => s.events)
  const passes = [], requests = new Set<string>(), executed = new Set<string>()
  let frames = 0, strikes = 0, matched = 0
  for (const sample of replay) {
    const expected = samples[frames++]
    assert.deepEqual(sample.frame, expected.frame)
    assert.deepEqual(sample.events, expected.events)
    assert.deepEqual(sample.frameHits, expected.frameHits)
    const { frame } = sample
    assert.equal(frame.players.length, 22)
    for (const [i, intent] of frame.intents.entries()) {
      const { target, aim, swing, facing } = intent
      assert([target.x, target.y, swing, facing, aim?.x ?? 0, aim?.y ?? 0].every(Number.isFinite))
      if (intent.action === 'pass' && swing > 0) requests.add(frame.players[i].id + '/' + intent.chosenAt)
    }
    for (const event of expected.events) {
      if (event.kind !== 'strike') continue
      strikes++
      const stroke = loadAt(event, strokes)
      if (stroke) matched++
      if (event.action !== 'pass') continue
      const tick = event.decisionTick!
      const prior = samples[tick].frame
      const order = prior.intents[prior.players.findIndex(p => p.id === event.player)]
      assert.equal(order.action, 'pass')
      assert(order.chosenAt !== undefined && order.aim)
      executed.add(event.player + '/' + order.chosenAt)
      const step = stroke ? stroke.end - 1 : undefined
      if (step !== undefined) assert.equal(Math.floor(step / substeps), tick)
      const next = events.slice(events.indexOf(event) + 1)
      const whistle = (e: MatchEvent) => ['out', 'goal', 'offside', 'second-touch', 'restart'].includes(e.kind)
      const contact = next.find(e => whistle(e) || e.kind === 'strike' || e.kind === 'touch')
      const control = next.find(e => whistle(e) || e.kind === 'strike' || e.kind === 'control')
      passes.push({ player: event.player, tick, chosenAt: order.chosenAt, time: event.time,
        substep: step === undefined ? null : step % substeps,
        fraction: step === undefined ? null : event.time / DT - step,
        requested: order.swing, achieved: stroke?.swing ?? null, launch: event.speed,
        squareRequested: square(order.swing), squareAchieved: stroke ? square(stroke.swing) : null,
        aimDistance: Math.hypot(event.position.x - order.aim.x, event.position.y - order.aim.y),
        nextContact: contact ?? null, nextControlStrikeOrWhistle: control ?? null })
    }
  }
  assert.equal(frames, samples.length)
  const initial = samples[0].frame
  return { seed, homeDirection, opening, press: fixture.teams[1].plan.press, frames, events: events.length, strikes, matched,
    activePassChoices: requests.size, choicesWithoutPassStrike: [...requests].filter(id => !executed.has(id)).length,
    initialHash: hash([initial.players, initial.ball, initial.boots]),
    eventHash: hash(events), changeHash: hash(samples.flatMap(s => s.changes)), finalHash: hash(samples.at(-1)!.frame),
    passes, wallMs, cpuMs: (used.user + used.system) / 1000 }
}

const group = process.argv[2]
const first = { validate: 9863440, final: 9863740 }[group]
assert(group === 'develop' || first, 'Choose develop, validate or final')
const seeds = first ? [first, first + 1, first + 2, first + 3] : [83167, 2201]
const cases = seeds.map((seed, i) => {
  const config = reference(seed)
  if (first && i % 2) config.homeDirection = -1
  if (i >= 2) config.teams[1].plan.press = .64
  return prefix(config)
})
console.log(JSON.stringify(cases, null, 2))
