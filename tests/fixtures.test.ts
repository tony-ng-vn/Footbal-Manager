import assert from 'node:assert/strict'
import test from 'node:test'
import { sample, scenarios } from '../src/fixtures.ts'
import { TICK_HZ } from '../src/types.ts'

const sizes = new Map([['full', 11], ['duel', 1], ['cover', 2], ['small', 5]])
const period = 24 * TICK_HZ

test('fixture catalogue', () => {
  assert.deepEqual(new Set(scenarios.map(s => s.id)), new Set(sizes.keys()))
})

for (const scene of scenarios) {
  test(`${scene.id} supports repeatable random access and seamless looping`, () => {
    const frame = sample(scene, 93, 28)
    const other = sample(scene, 93, 29)
    assert.notDeepEqual(frame.players, other.players)
    assert.deepEqual(sample(scene, 93, 28), frame)
    assert.deepEqual(sample(scene, 93 + period, 28), { ...frame, tick: 93 + period })
    assert.notDeepEqual(frame.ball, sample(scene, 0, 28).ball)
  })

  test(`${scene.id} keeps both squads and the moving ball in view`, () => {
    const size = sizes.get(scene.id)!
    for (const seed of [0, 13, 0xffffffff]) {
      let prev = sample(scene, 0, seed)
      assert.equal(new Set(prev.players.map(p => p.id)).size, 2 * size)
      for (const team of [0, 1]) {
        const side = prev.players.filter(p => p.team === team)
        assert.equal(side.length, size)
        assert.equal(new Set(side.map(p => p.number)).size, size)
        assert.equal(side.filter(p => p.keeper).length, size >= 5 ? 1 : 0)
      }
      for (let tick = 1; tick <= period; tick++) {
        const frame = sample(scene, tick, seed)
        const { players, ball } = frame
        assert.equal(frame.tick, tick)
        for (const { x, y } of [...players, ball]) {
          assert.ok(Math.abs(x) <= Math.min(52.5, scene.viewWidth / 2))
          assert.ok(Math.abs(y) <= Math.min(34, scene.viewWidth / 3.2))
        }
        players.forEach((p, i) => {
          const prior = prev.players[i]!
          assert.equal(p.id, prior.id)
          assert.ok(Number.isFinite(p.facing))
          assert.ok(Math.hypot(p.x - prior.x, p.y - prior.y) < 0.2)
        })
        assert.ok(ball.z >= 0 && ball.z < 1)
        assert.ok(Math.hypot(ball.x - prev.ball.x, ball.y - prev.ball.y) < 1.5)
        prev = frame
      }
    }
  })
}
