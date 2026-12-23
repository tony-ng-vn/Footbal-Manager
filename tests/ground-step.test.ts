import test from 'node:test'
import assert from 'node:assert/strict'
import { motor } from '../src/small-match/movement.ts'
test('a reversal cannot instantaneously reverse yaw or move a loaded anchor', () => {
  const p = { id: 'a', team: 0 as const, number: 1, keeper: false, x: 0, y: 0, vx: 0, vy: 0, facing: 0 }
  const move = motor(new Map(), true)
  const step = (facing: number) =>
    move([p], [{ action: 'support', target: { x: 4, y: 1 }, facing, swing: 0, reason: '' }])[0]
  for (let i = 0; i < 8; i++) step(1)
  const a = step(1),
    before = p.facing,
    b = step(-1)
  assert(p.facing > before)
  assert.equal(a.load!.x, b.load!.x)
  assert.equal(a.load!.y, b.load!.y)
  assert.ok(b.load!.ax > 0)
})
test('the swing leg can finish its step after a low speed loss of support', () => {
  const p = {
    id: 'a',
    team: 0 as const,
    number: 1,
    keeper: false,
    x: 0,
    y: 0,
    vx: 0.5,
    vy: 0,
    facing: 0,
  }
  const move = motor(
    new Map([
      [
        'a',
        {
          phase: 0,
          plant: -1 as const,
          swing: 0,
          preparationSteps: 0,
          loadedSide: -1,
          load: { x: -0.55, y: 0.1, side: -1, heading: 0, ax: 0, ay: 0, yaw: 0 },
        },
      ],
    ]),
    true,
  )
  const step = () =>
    move([p], [{ action: 'support', target: { x: 1, y: 0 }, facing: 0, swing: 0, reason: '' }])[0]
  assert.equal(step().plant, 0)
  let landed = false
  for (let i = 0; i < 20; i++) if (step().plant === 1) landed = true
  assert(landed)
})
