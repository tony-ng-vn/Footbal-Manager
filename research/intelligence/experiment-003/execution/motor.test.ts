import assert from 'node:assert/strict'
import test from 'node:test'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { recordPossession, type Sample } from '../../../../src/possession.ts'
import { presets } from '../../../../src/physics/shot.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { play } from '../arena.ts'
import { createMotor } from './motor.ts'

const sample = recordPossession(passStart(3000000), passOptions(0))[0]
const { seen, intent } = sample.decisions.find(d => d.seen.self.id === 'home-8')!
const neutral = presets['Ground pass'].speed

test('a later command cannot revise a pending one or change speed before preparation', () => {
  const motor = createMotor({ lagTicks: 2, slew: 10 })
  const change = 10 / TICK_HZ
  const speeds = [11, 7, 7, 7, 7, 7].map(speed => motor(seen, intent, { speed }).swing ?? neutral)
  assert.deepEqual(speeds, [neutral, neutral, neutral, neutral + change, neutral, neutral - change])
})

test('braking requests deceleration after a delay, without disabling contact', () => {
  const motor = createMotor()
  const request = { brake: true }
  assert.deepEqual(motor(seen, intent, request), intent)
  request.brake = false
  assert.deepEqual(motor(seen, intent), intent)
  const braking = motor(seen, intent)
  assert.equal(braking.action, 'pass')
  assert.deepEqual(braking.target, { x: seen.self.x, y: seen.self.y })
  assert.deepEqual(motor(seen, intent), intent)
})

test('neutral requests reproduce every frame and an adjustment too late to arrive has no effect', () => {
  for (const [seed, wait, run] of [[3000000, 0, 0], [3000001, 6, 12], [3000002, 20, 16]]) {
    const start = passStart(seed)
    const options = passOptions(wait, run)
    const baseline = recordPossession(start, options)
    const replay: Sample[] = []
    const motor = createMotor()
    play(start, options, (s, i) => motor(s, i), replay)
    assert.deepEqual(replay, baseline)
    const late = createMotor({ lagTicks: baseline.length })
    const last = play(start, options, (s, i) => late(s, i, { brake: true, speed: 10, turn: .04 }))
    assert.deepEqual(last, baseline.at(-1))
  }
})

test('returning to straight after a turn agrees with a vanishing correction', () => {
  function contact(turn: number) {
    const motor = createMotor()
    return play(passStart(3000000), passOptions(0), (s, i, t) =>
      motor(s, i, { turn: t < 2 ? .04 : turn })).touches[0]
  }
  const reset = contact(0), tiny = contact(1e-9)
  assert.equal(reset.action, 'pass')
  assert.ok(Math.abs(reset.time - tiny.time) < 1e-8)
  assert.ok(Math.hypot(reset.foot.x - tiny.foot.x, reset.foot.y - tiny.foot.y) < 1e-8)
})

test('the same sustained brake can stop early, but cannot erase a committed contact', () => {
  const world = passStart(3000566)
  const options = passOptions(0)
  function stop(cue: number) {
    const motor = createMotor({ lagTicks: 2 })
    return play(world, options, (s, i, t) => motor(s, i, { brake: t >= cue }))
  }
  const early = stop(0), late = stop(2)
  assert.notEqual(early.touches[0]?.player, options.passerId)
  assert.equal(late.touches[0].player, options.passerId)
  assert.equal(late.touches[0].action, 'pass')
  assert.ok(late.touches[0].time > 4 / TICK_HZ)
})
