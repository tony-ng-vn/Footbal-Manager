import assert from 'node:assert/strict'
import test from 'node:test'
import { fit, input, forecast, type Point, type Sightings } from './memory.ts'
import { trial } from './trial.ts'

test('limited attention ignores missing motion and retains a signed lane crossing', () => {
  const blind: Sightings = {
    now: [3, -0.2], previous: [3, 0.2],
    get first(): never { throw Error('no earlier look') },
    get velocity(): never { throw Error('no velocity sensor') },
    get previousVelocity(): never { throw Error('no velocity sensor') },
  }
  assert.deepEqual(input('two', blind), [3, -0.2, 0, -2])
  assert.ok(Math.abs(forecast('drift', blind).at(-1)![1] + 1.2) < 1e-12)
  const single = Object.create(blind, {previous:{ get() { throw Error('no earlier look') } }})
  assert.deepEqual(input('one', single), [3, -0.2])
})

test('future commitment changes targets without changing anything #8 can see', () => {
  const short = trial(3200000, 8)
  const long = trial(3200000, 16)
  assert.deepEqual(short.seen, long.seen)
  assert.notDeepEqual(short.truth.at(-1), long.truth.at(-1))
  assert.deepEqual(forecast('coast', short.seen), forecast('coast', long.seen))
})

test('the fitted displacement keeps its units, horizon order and mirrored direction', () => {
  const seen = trial(3200001, 4).seen
  const [x,y] = seen.now
  const truth: Point[] = [[x+0.2, y-0.1], [x+0.5, y-0.2], [x+1, y-0.3]]
  // With one row the unpenalized intercept should recover all six targets.
  const weights = fit('one', [{seen, truth}])
  const prediction = forecast('one', {...seen, now:[x,-y]}, weights)
  truth.forEach(([u,v],i) => {
    assert.ok(Math.hypot(prediction[i][0]-u, prediction[i][1]+v) < 1e-10)
  })
})
