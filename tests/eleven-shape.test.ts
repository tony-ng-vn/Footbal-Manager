import assert from 'node:assert/strict'
import test from 'node:test'
import { TICK_HZ } from '../src/types.ts'
import { DT } from '../src/physics/types.ts'
import { motor } from '../src/small-match/movement.ts'
import { intensity, possession } from '../src/eleven/coaching.ts'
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

test('a player can step out of an occluded sight line without following a hidden ball', () => {
  function search(range: number) {
    const self = runner(0, 9, 0, 0), decide = read(), move = motor()
    const others = [runner(1, 6, 3, 0)]
    const scans = []
    for (let tick = 0; tick < TICK_HZ * 2; tick++) {
      const intent = decide({ tick, self, others, justTouched: false, ball: { x: range, y: 0, vx: 0, vy: 0 } })
      if (intent.action !== 'scan') break
      scans.push(intent)
      for (let i = 0; i < Math.round(1 / (TICK_HZ * DT)); i++) move([self], [intent], regulation)
    }
    return { scans, self }
  }
  const near = search(4), far = search(7)
  assert(far.scans.length > 0)
  assert.deepEqual(near.scans.slice(0, far.scans.length), far.scans)
  assert(near.scans.length < TICK_HZ * 2, 'the player should clear the obstruction')
  assert(Math.abs(near.self.facing) < Math.PI, 'avoid a full spin')
})

test('a deep defender can step when the vacated channel is covered, and hold if it opens', () => {
  // Two colleagues already cover the space but are level with or slightly
  // ahead of this player. Repeat from the opposite end with the other team.
  for (const team of [0, 1] as const) {
    const sign = team === 0 ? 1 : -1
    const other = team === 0 ? 1 : 0
    function build(cover: boolean, threat: boolean) {
      const player = (side: Team, number: number, x: number, y: number) =>
        ({ ...runner(side, number, sign*x, sign*y), facing: sign === 1 ? 0 : Math.PI })
      const decide = squadBrain(team, 1, regulation, possession, new Map())()
      const self = player(team, 4, -18, 6)
      const others = [player(team, 6, 3.5, -1), player(team, 3, -16, -15)]
      if (cover) others.push(player(team, 5, -15, 0), player(team, 2, -16, 16))
      if (threat) others.push(player(other, 7, -17, 8))
      let move
      for (let tick = 0; tick < 2 * TICK_HZ; tick++) {
        move = decide({ tick, self, others, ball: { x: sign * 4, y: 0, vx: 0, vy: 0 }, justTouched: false })
      }
      assert.equal(move!.action, 'support')
      return sign * move!.target.x
    }
    const released = build(true, false)
    assert(released > build(false, false) + 4, 'offer a midfield option when the area is protected')
    assert(released > build(true, true) + 4, 'recognise the runner behind the cover')
  }
})

test('an attacker checks the last line while waiting for the pass, in either direction', () => {
  for (const sign of [1, -1] as const) {
    function offer(line: number, offside = true) {
      const decide = squadBrain(0, sign, regulation, possession, new Map(), undefined, offside)()
      const self = { ...runner(0, 9, sign * 16, sign * 15), facing: -sign * Math.PI / 2 }
      const others = [runner(0, 8, 4 * sign, -sign),
        runner(1, 4, line * sign, -12 * sign), runner(1, 5, (line + 3) * sign, -7 * sign)]
      let intent
      for (let tick = 0; tick < TICK_HZ; tick++) {
        intent = decide({ tick, self, others, justTouched: false, ball: { x: 4 * sign, y: 0, vx: 0, vy: 0 } })
      }
      assert.equal(intent!.action, 'support')
      return sign * intent!.target.x
    }
    assert(offer(12) <= 12, 'show on the playable side of a high line')
    assert(offer(23) > offer(12) + 5, 'follow the space offered by a deeper block')
    assert(offer(12, false) > 12, 'the training setting has no offside restriction')
  }
})
