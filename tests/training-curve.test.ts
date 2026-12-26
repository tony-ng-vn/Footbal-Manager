import assert from 'node:assert/strict'
import test from 'node:test'
import { bestEpoch, trainingCurve } from '../src/training-curve.ts'

test('short and flat histories keep every epoch and its original scale', () => {
  for (const length of [1, 61, 820]) {
    const curve = trainingCurve(length, 410, () => .5)
    assert.equal(curve.min, .5)
    assert.equal(curve.max, .5)
    assert.deepEqual(curve.points(length - 1), Array.from({length}, (_, i) => i))
  }
})

test('large curves keep endpoints and local peaks and dips in either order across selections', () => {
  const rates = new Array<number>(140000).fill(.5)
  rates[25] = .9
  rates[26] = .2
  rates[70020] = .1
  rates[70021] = .8
  for (const width of [410, 620]) {
    let reads = 0
    const curve = trainingCurve(rates.length, width, i => { reads++; return rates[i] })
    assert.equal(curve.min, .1)
    assert.equal(curve.max, .9)
    for (const selected of [0, 25, 27, 70019, 139999]) {
      const points = curve.points(selected)
      assert.ok(points.length <= 2 * width + 3)
      assert.ok(points.every((p, i) => !i || p > points[i - 1]))
      for (const i of [0, 25, 26, 70020, 70021, selected, 139999]) assert.ok(points.includes(i))
    }
    assert.ok(!curve.points(0).includes(27))
    assert.equal(reads, rates.length)
  }
})

test('best epoch respects the untrained baseline, lower loss and earliest exact tie', () => {
  const rows = [.9, .5, .5, .8, .8, .8].map((reception, i) => ({ reception, bce: i >= 4 ? .1 : .2 }))
  assert.deepEqual(bestEpoch(rows, 0), { best: 0, tied: false })
  assert.deepEqual(bestEpoch(rows, 1), { best: 4, tied: true })
  assert.deepEqual(bestEpoch(rows.slice(0, 4), 1), { best: 3, tied: false })
})
