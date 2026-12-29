import assert from 'node:assert/strict'
import test from 'node:test'
import initial from '../research/intelligence/checkpoints/untrained.json' with {type:'json'}
import { fit } from '../src/browser-fit.ts'

test('the untrained replay precedes training samples and the first optimizer step', () => {
  const original = structuredClone(initial)
  const steps:number[] = []
  const run = fit(u=>steps.push(u.step))
  function sample(count:number) {
    for(let i=0;i<count;i++) assert.equal(run.next().value,null)
    return run.next().value
  }

  const opening = sample(200)
  assert.ok(opening && opening!=='ready')
  assert.equal(opening.epoch,0)
  assert.deepEqual(opening.weights,initial)
  assert.equal(opening.hits.length,200)
  assert.equal(sample(1000),'ready')
  assert.deepEqual(steps,[])

  const trained = run.next().value
  assert.ok(trained && trained!=='ready')
  assert.equal(trained.epoch,1)
  assert.deepEqual(steps,[1,2,3,4,5,6,7,8])
  assert.deepEqual(initial,original)
  assert.deepEqual(opening.weights,original)
})
