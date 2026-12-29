import assert from 'node:assert/strict'
import test from 'node:test'
import { DT } from '../src/physics/types.ts'
import { clearPosts } from '../src/small-match/ankle.ts'
import { accelerate, length2D, outfield, resolvePhysical, type Boot, type Intent, type Point, type Runner } from '../src/small-match/model.ts'
import { arrival } from '../src/small-match/perception/reach.ts'
import { sprintTime } from '../src/small-match/perception/sprint.ts'
import { bootAt, motor, type Legs } from '../src/small-match/movement.ts'

const body = (id: string, x = 0, vx = 0): Runner =>
  ({ id, team: 0, number: 7, keeper: false, x, y: 0, vx, vy: 0, facing: 0 })
const aim = (x: number, facing = 0, swing = 0): Intent =>
  ({ action: 'hold', reason: 'test', target: { x, y: 0 }, facing, swing })
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

test('planar lengths preserve native rounding, signed zeros and extreme components', () => {
  const values = [0, -0, Number.MIN_VALUE, -3 * Number.MIN_VALUE, 2 ** -1022, 1e-200,
    -.05, 2, -3, 6.25, 1e200, Number.MAX_VALUE, Infinity, -Infinity, NaN]
  for (const x of values) for (const y of values)
    assert.equal(length2D(x, y), Math.hypot(x, y), `length of (${x}, ${y})`)
})

test('small velocity changes preserve rounding and respect tapered acceleration', () => {
  const braking = body('a', 0, .03125)
  braking.vy = -0
  accelerate(braking, Number.MIN_VALUE, -0)
  assert.equal(braking.vx, 0)
  assert.equal(braking.vy, 0)

  const sprinting = body('b', 0, outfield.speed)
  sprinting.physical = outfield
  accelerate(sprinting, outfield.speed + .01, 0)
  assert.equal(sprinting.vx, outfield.speed)
})

test('boots follow the current turn and individual gait when runners change slots', () => {
  const legs: Legs = new Map()
  const step = motor(legs)
  const a = body('a', -3), b = body('b', 3, 5)
  a.facing = -0
  b.facing = Math.PI - .01
  const kick = aim(-3, -0, 12), run = aim(12, -Math.PI + .01)
  for (let i = 0; i < 8; i++) step([a, b], [kick, run])
  assert.equal(a.facing, 0)
  assert(b.facing > Math.PI)
  kick.facing = Number.EPSILON
  const [running, kicking] = step([b, a], [run, kick])
  assert.equal(a.facing, Number.EPSILON)
  assert.equal(kicking.preparationSteps, 9)
  assert.deepEqual(kicking, bootAt(a, legs.get(a.id)))
  assert.deepEqual(running, bootAt(b, legs.get(b.id)))
  legs.clear()
  assert.equal(step([a], [kick])[0].preparationSteps, 1)
})

test('walk, run, coast between plants and brake without reversing momentum on demand', () => {
  const p = body('a'), step = motor()
  const plants = new Set<number>()
  let last: Boot | undefined
  for (let i = 0; i < 160; i++) {
    const vx = p.vx
    const [boot] = step([p], [aim(14)])
    assert(Math.abs(p.vx - vx) <= 9 * DT + 1e-10 && p.vx <= 6)
    if (last?.plant === 0) assert.equal(p.vx, vx)
    assert(boot.phase >= 0 && boot.phase < 2 * Math.PI)
    if (i === 15) assert(p.vx > 1 && p.vx < 2)
    plants.add(boot.plant)
    last = boot
  }
  assert.deepEqual(plants, new Set([-1, 0, 1]))
  assert.equal(p.vx, 6)
  step([p], [aim(-1, Math.PI)])
  assert(p.vx > 5.9)
  for (let i = 0; i < 480; i++) step([p], [aim(-1, Math.PI)])
  assert(Math.abs(p.x + 1) < .01 && Math.abs(p.vx) < .05)
})

test('a planted kick needs preparation and a bounded turn, even just across the angle seam', () => {
  const p = body('a'), step = motor()
  p.facing = Math.PI - .02
  const request = aim(0, -Math.PI + .02, 20)
  const swing = () => step([p], [request])[0].swing
  for (let i = 0; i < 6; i++) assert.equal(swing(), 0)
  assert(Math.abs(p.facing - Math.PI - .02) < 1e-10)
  for (let i = 1; i <= 24; i++) assert.equal(swing(), i / 2)
  assert.equal(swing(), 12)
  assert.equal(motor()([{ ...p }], [request])[0].swing, 0)
  request.swing = 0
  for (let i = 1; i <= 24; i++) assert.equal(swing(), 12 - i / 2)
  request.swing = 12
  for (let i = 0; i < 30; i++) swing()
  request.facing = 0
  const facing = p.facing
  assert.equal(swing(), 11.5)
  assert(Math.abs(p.facing - facing) <= 6 * DT + 1e-10)
  for (let i = 0; i < 32; i++) swing()
  assert.equal(swing(), 0)
})

test('an aligned swing loses preparation in flight and starts over on landing', () => {
  const p = body('a', 0, 6), step = motor()
  const request = aim(12, 0, 12)
  const boots = Array.from({ length: 30 }, () => step([p], [request])[0])
  const flight = boots.findIndex(b => !b.plant)
  assert(flight > 0 && boots[flight - 1].swing > 0)
  assert.equal(boots[flight].preparationSteps, 0)
  assert.equal(boots[flight].swing, boots[flight - 1].swing - .5)
  const landing = boots.slice(flight).find(b => b.plant)
  assert.equal(landing?.preparationSteps, 1)
})

test('opposite tackles cancel without dragging the runner sideways or slowing tangential motion', () => {
  const a = body('a', -.64, 6), b = body('b'), c = body('c', .64, -6)
  b.vy = 6
  b.facing = Math.PI / 2
  c.facing = Math.PI
  const cross = { ...aim(0, b.facing), target: { x: 0, y: 10 } }
  motor()([a, b, c], [aim(10), cross, aim(-10, c.facing)])
  assert(Math.abs(b.vx) < 1e-7 && Math.abs(b.vy - 6) < 1e-7)
  assert(Math.abs(a.vx) < 1e-7 && Math.abs(c.vx) < 1e-7)
})

test('a corner taker can plant behind the line and approach the ball without a position reset', () => {
  const p = body('a', 12), step = motor()
  p.y = 9
  const facing = -3 * Math.PI / 4
  const target = { x: 16 - .5 * Math.cos(facing), y: 11 - .5 * Math.sin(facing) }
  const request = { ...aim(0, facing, 9), target }
  let boot = step([p], [request])[0]
  for (let i = 0; i < 480; i++) boot = step([p], [request])[0]
  assert(distance(p, target) < .01)
  assert(distance(boot, { x: 16, y: 11 }) < .21 && boot.plant !== 0)
  assert.equal(boot.swing, 9)
})

test('a turning tackle and initial overlap keep body and swept boot speeds bounded', () => {
  const turning = body('a', 0, 6)
  turning.facing = -Math.PI / 2
  const [end] = motor()([turning], [aim(10)])
  const turningSpeed = distance({ x: 0, y: -.4 }, end) / DT
  assert(turningSpeed > 8 && turningSpeed <= 8.4)
  for (const gap of [.66, 0]) {
    const a = body('a', -gap / 2, 6), b = body('b', gap / 2, -6)
    b.facing = Math.PI
    const step = motor()
    let last: Point[] = [{ x: a.x + .4, y: 0 }, { x: b.x - .4, y: 0 }]
    for (let i = 0; i < 100; i++) {
      const players = [a, b]
      const before = players.map(p => ({ ...p }))
      const boots = step(players, [aim(10, Math.PI), aim(-10)])
      for (const [j, p] of players.entries()) {
        assert(distance(p, before[j]) <= 6 * DT + 1e-10)
        assert(distance(boots[j], last[j]) <= (6 + .4 * 6) * DT + 1e-10)
        assert(Math.abs(distance(boots[j], p) - .4) < 1e-10)
      }
      assert(a.x <= b.x)
      last = boots
    }
    assert(distance(a, b) >= .64 - 1e-8)
    assert(Math.abs(a.vx + b.vx) < 1e-8)
  }
})

test('six packed runners stay separated when a side impact reaches the speed cap', () => {
  const players = Array.from({ length: 6 }, (_, i) => body(String(i), i * .64, 6))
  const last = players[5]
  last.vx = 0
  last.vy = 6
  last.facing = Math.PI / 2
  const commands = players.map(p => p === last
    ? { ...aim(p.x, p.facing), target: { x: p.x, y: 10 } } : aim(10))
  const reversed = structuredClone(players).reverse()
  motor()(players, commands)
  motor()(reversed, commands.reverse())
  assert.deepEqual(players, reversed.reverse())
  for (const [i, p] of players.entries()) {
    assert(Math.hypot(p.vx, p.vy) <= 6 + 1e-10)
    if (i) assert(distance(p, players[i - 1]) >= .64 - 1e-8)
  }
})

test('a fixed post stops a pressure chain while the opening and sideways motion remain free', () => {
  const line = 16 - .05 - .32
  const group = Array.from({ length: 6 }, (_, i) => ({ ...body(String(i), line - .64 * i, 6), y: 2.05 }))
  const drive = { ...aim(26), target: { x: 26, y: 2.05 } }
  motor()(group, group.map(() => drive))
  assert(group[0].x <= line + 1e-8)
  for (let i = 1; i < group.length; i++) assert(group[i - 1].x - group[i].x >= .64 - 1e-8)

  const glance = { ...body('glance', line, 4), y: 2.05, vy: 3 }
  const through = body('through', 15.99, 6)
  motor()([glance, through], [drive, aim(26)])
  assert(glance.x <= line + 1e-8 && glance.vy > 2.9)
  assert(through.x > 16 && through.vx === 6)

  // The boot can arrive first. A diagonal path past the corner must
  // stay free even as it crosses the plane of the front face.
  const toe = { ...body('toe', 15.44, 6), y: 2.05 }
  const [boot] = motor()([toe], [drive])
  const wide = { ...boot, y: 2.32 }
  const feet = [boot, wide]
  clearPosts(new Map(), feet, feet.map(b => ({ ...b, x: 15.84 })), [toe, toe])
  assert(Math.abs(feet[0].x - 15.85) < 1e-10)
  assert.equal(feet[1], wide)
})

test('running and swing limits belong to the individual runner', () => {
  const p = body('a'), step = motor()
  p.physical = resolvePhysical({ turn: 3, acceleration: 4, prepare: 2 * DT, swingAcceleration: 30, swingSpeed: 1 })
  step([p], [aim(10, 1)])
  assert.equal(p.facing, 3 * DT)
  assert.equal(p.vx, 4 * DT)
  const swing = () => step([p], [aim(0, 0, 12)])[0].swing
  assert.equal(swing(), 0)
  assert.equal(swing(), 0)
  assert.equal(swing(), 30 * DT)
  for (let i = 0; i < 5; i++) swing()
  assert.equal(swing(), 1)
})

test('a faster pair cannot step through each other outside the default collision search', () => {
  const a = body('a', -.38, 9), b = body('b', .38, -9)
  a.physical = b.physical = resolvePhysical({ speed: 9 })
  b.facing = Math.PI
  motor()([a, b], [aim(10), aim(-10, Math.PI)])
  assert(distance(a, b) >= .64 - 1e-9)
})

test('the outfield sprint estimate tracks a planted start and a running start', () => {
  for (const vx of [0, 5]) {
    const p = { ...body('sprinter', 0, vx), physical: outfield, race: outfield }
    const prediction = arrival(p, { x: 25, y: 0 }, 0)
    const step = motor(), run = aim(60)
    let ticks = 0
    while (p.x < 25 && ticks < 6 / DT) {
      step([p], [run])
      ticks++
    }
    assert(Math.abs(ticks * DT - prediction) < .05)
    assert(p.vx > 8 && p.vx < outfield.speed)
  }
})

test('sprint times preserve fractional starts, crowded samples and individual limits', () => {
  // At this pace each step halves the speed left to gain, starting at .5, .75, .875.
  const body = { speed: 1, acceleration: 60 }
  assert.equal(sprintTime(body, .5, .75 * DT), DT)
  assert.equal(sprintTime({ ...body }, .625, .375 * DT), .5 * DT)
  assert.equal(sprintTime(body, 1 - 2 ** -20, (1 - 2 ** -21) * DT), DT)
  assert.equal(sprintTime({ ...body, speed: 2 }, .5, .875 * DT), DT)
  assert.equal(sprintTime({ speed: 2, acceleration: 30 }, .25, .46875 * DT), DT)
  assert.equal(sprintTime({ ...body, speed: .5 }, .25, .25 * DT), .5 * DT)
  assert.equal(sprintTime(body, .75, .875 * DT), DT)
})
