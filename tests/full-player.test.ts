import test from 'node:test'
import assert from 'node:assert/strict'
import { intercept, makeBrain, pursuitSeconds } from '../src/small-match/player.ts'
import { roll } from '../src/small-match/perception/sight.ts'
import { arrival } from '../src/small-match/perception/reach.ts'
import { DT } from '../src/physics/types.ts'
import { outfield, type Belief, type Runner, type Sight } from '../src/small-match/model.ts'

const pitch = { length: 105, width: 68, goalWidth: 7.32, goalHeight: 2.44 }
const runner: Runner = { id: 'a', number: 8, team: 0, keeper: false, x: -33, y: 0, vx: 0, vy: 0, facing: Math.PI }
const sight: Sight = { tick: 0, self: runner, others: [], justTouched: false, ball: { x: -36, y: 0, vx: 0, vy: 0 } }
const unexpected = () => { throw new Error('Expected to be first to the ball') }

test('a runner already at a later point waits for the ball before winning the race', () => {
  for (const sign of [-1, 1]) {
    const ball = { x: 0, y: 0, vx: 10 * sign, vy: 0, age: 0 }
    const close = { ...runner, id: '6', x: roll(ball, .15).x, y: .6, facing: -Math.PI / 2 }
    const far = { ...runner, id: '8', x: roll(ball, .30).x, y: 0 }
    const early = intercept(close, ball, pitch)
    const late = intercept(far, ball, pitch)
    assert(early.time < late.time)
    for (const [p, hit] of [[close, early], [far, late]] as const) {
      assert(hit.time > 0)
      assert(arrival(p, roll(ball, hit.time)) <= hit.time)
      assert(arrival(p, roll(ball, hit.time - DT)) > hit.time - DT)
    }
    assert.equal(early.point.x, close.x, 'keep the reachable receiving position')
    assert.equal(late.point.x, far.x)
    const decide = makeBrain(() => ({ action: 'cover', target: close, facing: 0, reason: 'Yield', swing: 0 }),
      { pitch, timedRoutes: true })()
    const look = { ...sight, self: close, others: [far] }
    decide({ ...look, ball: { ...ball, x: -sign * .5 } })
    assert.equal(decide({ ...look, tick: 1, ball }).action, 'receive')
  }
})

test('a sprint can reach the ball exactly on a forecast sample', () => {
  const p = { ...runner, x: 0, vx: 6 }
  // At .30 s the ball reaches 2.35 m, one rounding step above .55 + 6 * .30.
  const ball = { x: 1.5175, y: 0, vx: 3, vy: 0, age: 0 }
  for (const timed of [false, true]) {
    assert.deepEqual(intercept(p, ball, pitch, timed), { point: roll(ball, .30), time: .30, exitsFirst: false })
  }
})

test('a distant runner still gets an arrival time at a stop or the forecast horizon', () => {
  for (const vx of [0, .3, 5]) {
    const ball = { x: 0, y: 0, vx, vy: 0, age: 0 }
    const point = roll(ball, pursuitSeconds)
    assert.deepEqual(intercept(runner, ball, pitch), { point, time: arrival(runner, point), exitsFirst: false })
  }
})

test('a quick pass can cross a boot and leave the pitch between two forecasts', () => {
  for (const sign of [-1, 1]) {
    const ball = { x: 1, y: 32 * sign, vx: 0, vy: 18 * sign, age: 0 }
    const early = intercept({ ...runner, x: 1, y: 32.8 * sign }, ball, pitch)
    assert.equal(early.exitsFirst, false)
    assert(early.time > 0 && early.time < .05)
    assert(early.point.y * sign <= 34)
    const late = intercept({ ...runner, x: 1.63, y: 34 * sign }, ball, pitch)
    assert.equal(late.exitsFirst, true)
    assert.equal(late.point.y, 34 * sign)
    const past = intercept({ ...runner, x: 1, y: 34 * sign }, { ...ball, y: 34.01 * sign }, pitch)
    assert.equal(past.exitsFirst, true)
  }
})

test('a player can intercept outside the drill and shoot toward either configured goal', () => {
  for (const homeDirection of [1,-1] as const) {
    const decide = makeBrain(unexpected, { pitch, homeDirection })()
    const self = { ...runner, x: -runner.x * homeDirection, facing: homeDirection === 1 ? 0 : Math.PI }
    const chase = decide({ ...sight, self, ball: { ...sight.ball, x: 36 * homeDirection } })
    assert(chase.target.x * homeDirection > 34)
    // A second independent opening, without an impossible 13 m jump between sightings.
    const shot = makeBrain(unexpected, { pitch, homeDirection })()({ ...sight, self: { ...self, x: 48 * homeDirection },
      ball: { ...sight.ball, x: 49 * homeDirection } })
    assert.equal(shot.aim?.x, homeDirection * pitch.length / 2)
  }
})

test('the same opening can expose a marginal outlet to only one peripheral profile', () => {
  const receivers: string[][] = []
  for (const peripheral of [-.15, .15]) {
    const observe = (b: Belief) => receivers.push(b.others.map(p => p.id))
    const decide = makeBrain(unexpected, { pitch, observe, peripheral })()
    decide({ ...sight, others: [{ ...runner, id: 'b', x: -29, y: 10 }] })
  }
  assert.deepEqual(receivers, [['b'], []])
})

test('an outfielder needs a forecast strike and prices a challenge before release', () => {
  const ball = { ...sight.ball, x: 41 }
  const rival = { ...runner, id: 'defender', team: 1 as const, x: 40.5, y: 1.25 }
  function choose(others: Runner[], prepare = outfield.prepare) {
    const self = { ...runner, x: 40, facing: 0, physical: { ...outfield, prepare, shotSpeed: 21 } }
    const decide = makeBrain(unexpected, {
      pitch, timedRoutes: true, value: (_, kick) => kick.action === 'shoot' ? 2 : 0
    })()
    return decide({ ...sight, self, ball, others })
  }
  assert.equal(choose([]).swing, 21)
  assert.equal(choose([{ ...rival, y: 3 }]).action, 'shoot')
  assert.equal(choose([rival]).action, 'carry')
  assert.notEqual(choose([], 2).action, 'shoot')
})
