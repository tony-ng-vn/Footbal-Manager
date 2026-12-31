import test from 'node:test'
import assert from 'node:assert/strict'
import { TICK_HZ } from '../../src/types.ts'
import { makeCoach, possession } from '../../src/eleven/coaching.ts'
import { eligible, windowSampler, windowSeeds, situation } from './windows.ts'
import { observe, signals, type Reading } from './observations.ts'

const view = { tick: 121 * TICK_HZ, possession: 'them' as const, pressure: 1, behind: 1, progress: -.4 }
const [threat, pressure, earlyDefence, earlyBuild] = windowSeeds('train')

test('sampling spans all four situations after minute two and before the deadline', () => {
  assert.equal(situation(threat), 'threat')
  assert(eligible(view, threat, 0))
  assert(!eligible(view, earlyDefence, 0))
  assert(eligible({ ...view, behind: 0 }, earlyDefence, 0))
  assert(eligible({ ...view, possession: 'us', pressure: 2 }, pressure, 0))
  assert(eligible({ ...view, possession: 'us' }, earlyBuild, 0))
  for (const seconds of [120, 480, 481])
    assert.equal(eligible({ ...view, tick: seconds * TICK_HZ }, threat, 0), seconds === 480)
  assert(!eligible({ ...view, progress: 0 }, threat, 0))
  assert(!eligible({ ...view, possession: 'loose' }, threat, 0))
})

test('sampling respects prior changes and cooldown, and can act without a shipped trigger', () => {
  const coach = makeCoach(possession)
  const sample = windowSampler(possession, earlyDefence)
  for (let t = 98; t <= 101; t++) {
    const v = { ...view, possession: 'us' as const, pressure: 2, tick: t * TICK_HZ }
    assert.equal(sample(v, coach.plan, coach.observe(v)), undefined)
  }
  const v = { ...view, behind: 0 }
  assert.equal(sample(v, coach.plan), undefined)
  const after = { ...v, tick: 161 * TICK_HZ }
  assert.equal(sample(after, { ...coach.plan, line: possession.line - 4 }), undefined)
  assert.deepEqual(sample(after, coach.plan), {
    tick: after.tick, key: 'line', before: possession.line, after: possession.line - 4, triggered: false
  })
  assert.equal(coach.plan.support, possession.support + 3)
})

function reading(t: number, patch: Partial<Reading> = {}): Reading {
  return { ...view, tick: t * TICK_HZ, possession: 'us', behind: 0, control: 0,
    outlets: 2, x: -20, breach: false, ...patch }
}

test('exits need progress, relief and control, with unresolved attempts censored', () => {
  const start = { pressure: 2, outlets: 0 }
  const lost = { possession: 'them' as const, control: 1, outlets: null, breach: true }
  const history = [reading(0, start), reading(1, { x: -15 }), reading(2, start),
    reading(3, { x: -10, control: undefined }), reading(4, lost), reading(5, lost), reading(6, start)]
  assert.deepEqual(signals(history), { shortOptions: 0, escapeRate: .5, breaches: 1 })
  assert.deepEqual(signals([...history, reading(9, lost)]), { shortOptions: null, escapeRate: .5, breaches: 2 })
  assert.deepEqual(signals([...history, reading(99, lost)]), { shortOptions: null, escapeRate: null, breaches: 1 })
  assert.equal(signals(Array.from({ length: 9 }, (_, t) => reading(t, start))).escapeRate, 0)
})

test('a defender can close a short lane and a runner alone does not establish control behind the line', () => {
  const runner = (team: 0 | 1, x: number) => ({
    team, x, id: String(x), number: 1, facing: 0, keeper: false, y: 0, vx: 0, vy: 0
  })
  const players = [runner(0, -40), runner(0, -20), runner(0, -10), runner(1, 20), runner(1, 30)]
  const ball = { x: -20, y: 0, z: .1 }
  const ours = { ...view, possession: 'us' as const }
  assert.equal(observe(ours, { players, ball }).outlets, 1)
  players[3].x = -15
  assert.equal(observe(ours, { players, ball }).outlets, 0)
  players[3].x = ball.x = -25
  assert(!observe(view, { players, ball }).breach)
  assert(observe(view, { players, ball, control: players[3].id }).breach)
})
