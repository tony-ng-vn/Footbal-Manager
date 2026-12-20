import assert from 'node:assert/strict'
import test from 'node:test'
import { intensity } from '../src/eleven/coaching.ts'
import { squadBrain } from '../src/eleven/decisions.ts'
import { regulation } from '../src/eleven/formation.ts'
import type { Runner, Sight, Team } from '../src/small-match/model.ts'

const runner = (team: Team, number: number, x: number, y: number): Runner =>
  ({ id: team + '-' + number, number, team, x, y, keeper: false, facing: 0, vx: 0, vy: 0, speed: 0 })
const read = () => squadBrain(0, 1, regulation, intensity, new Map())()
// The wide defender has the ball and both contenders in view.
// Keep the two lines of sight clear while varying just the relative distances.
function scene(tick: number, us: number, them: number): Sight {
  return { tick, self: runner(0, 2, -22, 6),
    others: [runner(0, 8, 0, -us), runner(1, 7, 0, them)],
    ball: { x: 0, y: 0, vx: 0, vy: 0 }, justTouched: false }
}

test('a marginal crossing in a contested lane does not reverse a full-back across the pitch', () => {
  const decide = read()
  for (let t = 0; t < 15; t++) decide(scene(t, 2.79 - .11 * (14 - t), 2.8 + .11 * (14 - t)))
  const a = decide(scene(15, 2.79, 2.8))
  const b = decide(scene(16, 2.81, 2.8))
  assert.equal(a.action, 'support')
  assert(Math.hypot(b.target.x - a.target.x, b.target.y - a.target.y) < 6)
  assert.equal(b.action, a.action)
})

test('sustained opposite evidence changes individual positioning and both players can recover', () => {
  const a = read(), b = read()
  for (let t = 0; t < 25; t++) { a(scene(t, 1, 4)); b(scene(t, 4, 1)) }
  for (let t = 25; t < 31; t++) {
    const lead = (30 - t) * .25
    a(scene(t, 2.5 - lead, 2.5 + lead)); b(scene(t, 2.5 + lead, 2.5 - lead))
  }
  const attack = a(scene(31, 2.5, 2.5)), defend = b(scene(31, 2.5, 2.5))
  assert.equal(attack.action, 'support')
  assert.equal(defend.action, 'cover')
  assert(attack.target.x > defend.target.x + 15)
  for (let t = 32; t < 55; t++) { a(scene(t, 5, 1)); b(scene(t, 1, 5)) }
  assert.equal(a(scene(55, 5, 1)).action, 'cover')
  assert.equal(b(scene(55, 1, 5)).action, 'support')
})

test('the body opens towards a long recovery run while the player can still watch play', () => {
  const decide = read()
  const view = scene(0, 4, 1)
  view.self.x = -7
  view.self.y = -12
  view.self.facing = Math.atan2(12, 7)
  let move = decide(view)
  const focus = view.self.facing
  for (let tick = 1; tick < 24; tick++) {
    const turn = move.facing - view.self.facing
    view.self.facing += Math.min(.3, Math.max(-.3, turn))
    move = decide({ ...view, tick })
  }
  const dx = move.target.x - view.self.x, dy = move.target.y - view.self.y
  const along = (Math.cos(move.facing) * dx + Math.sin(move.facing) * dy) / Math.hypot(dx, dy)
  assert.equal(move.action, 'cover')
  assert(Math.hypot(dx, dy) > 10)
  assert(along > .7, 'the runner should be able to accelerate towards cover')
  assert(Math.cos(move.facing - focus) > -.25, 'retain the ball in peripheral vision')
})

test('a free wide outlet can hold its lane when the ball shifts by a few centimetres', () => {
  const decide = read()
  const view = scene(0, 1, 5)
  // The full-back is already in the intended wide lane at halfway.
  view.self.x = .35 * regulation.length / 2 + intensity.line
  view.self.y = .85 * regulation.width / 2
  view.self.facing = Math.atan2(-view.self.y, -view.self.x)
  for (let tick = 0; tick < 40; tick++) decide({ ...view, tick })
  const move = decide({ ...view, tick: 40, ball: { ...view.ball, x: .18 } })
  assert.equal(move.action, 'support')
  assert.deepEqual(move.target, { x: view.self.x, y: view.self.y })
})
