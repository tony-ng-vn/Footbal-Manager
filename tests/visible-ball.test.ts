import assert from 'node:assert/strict'
import test from 'node:test'
import { RADIUS } from '../src/physics/types.ts'
import { estimateBall } from '../src/small-match/perception/ball.ts'
import { makeSensor, type SensorMemory } from '../src/small-match/perception/sight.ts'

const ball = { x: .2, y: 0, vx: 2, vy: 0, age: 0 }
const ground = [0, 1, 2].map(tick => ({ tick, x: tick / 10, y: 0, z: 0 }))

test('consecutive sightings distinguish rolling, sliding and falling', () => {
  const roll = estimateBall(ball, ground)
  const skid = estimateBall(ball, [{ ...ground[0], x: -.0135 }, ...ground.slice(1)])
  const flight = estimateBall(ball, [{ ...ground[1], z: .02 }, { ...ground[2], z: .01 }])
  assert.ok(roll && Math.abs(roll.velocity.x - roll.spin.y * RADIUS) < 1e-8)
  assert.ok(skid && skid.velocity.x > skid.spin.y * RADIUS)
  assert.ok(flight && flight.velocity.z < 0)
  assert.equal(estimateBall({ ...ball, age: .05 }, ground), undefined)
})

test('a hidden ball supplies no height or velocity and breaks the observation sequence', () => {
  const memory: SensorMemory = { runners: new Map() }
  const look = makeSensor(memory)
  const self = { id: 'a', number: 8, team: 0 as const, keeper: false, x: -1, y: 0, vx: 0, vy: 0, facing: 0 }
  const see = (tick: number, x: number, ballHeight: number) => look({ tick, self, others: [],
    justTouched: false, ball: { ...ball, x, vx: 90 }, ballHeight })
  see(0, 0, 0)
  see(1, -5, 3)
  assert.equal(memory.samples?.length, 1)
  const view = see(2, .2, .1)
  assert.deepEqual(memory.samples, [{ tick: 2, x: .2, y: 0, z: .1 }])
  assert.ok(view.ball && view.ball.vx !== 90)
  assert.equal(estimateBall(view.ball, memory.samples), undefined)
})

test('each felt contact starts a new track even during the same recovery', () => {
  const memory: SensorMemory = { runners: new Map() }
  const look = makeSensor(memory)
  const self = { id: 'a', number: 8, team: 0 as const, keeper: false, x: -1, y: 0, vx: 0, vy: 0, facing: 0 }
  const see = (tick: number, x: number, contactAt?: number) => look({ tick, self, others: [],
    justTouched: tick >= 2, contactAt, ball: { ...ball, x, vx: 90 }, ballHeight: 0 }).ball
  see(0, .4)
  assert.ok(see(1, .2)!.vx < 0)
  assert.equal(see(2, .15, .08)!.vx, 0)
  assert.equal(memory.samples?.length, 1)
  assert.ok(see(3, .25, .08)!.vx > 0)
  assert.equal(see(4, -5, .19), undefined)
  assert.equal(see(5, .3, .19)!.vx, 0)
})
