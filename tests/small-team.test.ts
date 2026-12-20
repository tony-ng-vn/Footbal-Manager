import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief, Point, Team } from '../src/small-match/model.ts'
import { field } from '../src/small-match/model.ts'
import { support } from '../src/small-match/team.ts'

const player = (team: Team, number: number, x: number, y: number) => ({
  team, id: [team, number].join('-'), number, x, y, keeper: false, facing: 0, vx: 0, vy: 0, age: 0
})
const ball = { x: 0, y: 0, vx: 0, vy: 0, age: 0 }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const see = (self: ReturnType<typeof player>, ...others: Belief['others']): Belief =>
  ({ tick: 20, self, others, ball, justTouched: false })

test('a support run opens a pass and yields to a newly blocked lane', () => {
  const belief = see(player(0, 7, 3, 4), player(0, 8, -.5, 0), player(0, 9, -3, -4))
  const open = support(belief)
  assert.equal(open.action, 'support')
  assert.equal(open.swing, 0)
  assert(open.target.x > belief.self.x)
  assert(open.target.y > 0)
  const marker = player(1, 7, open.target.x / 2, open.target.y / 2)
  const blocked = support({ ...belief, others: [...belief.others, marker] })
  const cross = Math.abs(blocked.target.x * marker.y - blocked.target.y * marker.x)
  assert(cross / distance(ball, blocked.target) > 1)
  assert.deepEqual(support({ ...belief, others: [...belief.others, { ...marker, age: 10 }] }), open)
})

test('cover protects the goal and shifts to a free runner when the shot is screened', () => {
  const me = player(0, 7, -6, 3)
  const chaser = player(0, 8, -2, 0)
  const carrier = player(1, 8, .3, 0)
  const runner = player(1, 9, -6, 6)
  const alone = support(see(me, chaser, carrier, runner))
  assert.equal(alone.action, 'cover')
  assert(alone.target.x < chaser.x && Math.abs(alone.target.y) < 1)
  const screened = support(see(me, chaser, carrier, runner, player(0, 9, -7, 0)))
  assert(screened.target.x < runner.x)
  assert(distance(screened.target, runner) < distance(alone.target, runner))
  assert(distance(screened.target, alone.target) > 3)
  // Without sight of each other, cover the reachable side of the goal mouth.
  const opposite = support(see(player(0, 9, -6, -3), chaser, carrier))
  assert(alone.target.y > 0 && opposite.target.y < 0)
})

test('teammates separate from a crowd using just their own sightings, in either direction', () => {
  const first = player(0, 7, 2, .35), second = player(0, 9, 2, -.35)
  const mate = player(0, 8, -.4, 0), rival = player(1, 9, 5, 0)
  const seen = see(first, second, mate, rival)
  const before = structuredClone(seen)
  const a = support(seen)
  const b = support(see(second, first, mate, rival))
  assert(distance(a.target, b.target) > 4)
  assert.deepEqual(seen, before)
  assert.deepEqual(support({ ...seen, tick: 100, others: seen.others.toReversed() }), a)
  const flip = (p: typeof first) => player(p.team === 0 ? 1 : 0, p.number, -p.x, p.y)
  const away = support(see(flip(first), flip(second), flip(mate), flip(rival)))
  assert.equal(away.action, a.action)
  assert(distance(away.target, { x: -a.target.x, y: a.target.y }) < 1e-8)
})

test('reachable space breaks a tie for the same outlet or defensive screen', () => {
  for (const team of [0, 1] as const) {
    const side = team === 0
      ? [player(0, 7, -5, 4), player(0, 9, -6, 6), player(0, 8, -.5, 0)]
      : [player(0, 7, -7, 5), player(0, 9, -7, -5), player(0, 8, -1, 0)]
    const targets = side.slice(0, team === 0 ? 2 : 3).map(self => support({
      ...see(self, ...side.filter(p => p !== self)),
      restart: { team, taker: team === 0 ? side[2].id : 'other', kind: 'kickoff', spot: ball }
    }).target)
    for (const [i, t] of targets.entries()) {
      for (const u of targets.slice(i + 1)) assert(distance(t, u) > 2)
    }
  }
})

test('lost sight prompts a scan, but a known restart gives an infield target clear of the taker', () => {
  const seen = see(player(0, 7, 16.5, 11.5))
  for (const unseen of [undefined, { ...ball, age: 10 }]) {
    const scan = support({ ...seen, ball: unseen })
    assert.equal(scan.action, 'scan')
    assert(scan.facing !== seen.self.facing && Number.isFinite(scan.facing))
    assert(scan.target.x < field.length / 2 && scan.target.y < field.width / 2)
  }
  for (const team of [0, 1] as const) {
    for (const [kind, x, y] of [['kickoff', 0, 0], ['corner', 16, 11], ['kick-in', -10, 11],
      ['goal-kick', -13, 0]] as const) {
      const spot = { x, y }
      const restart = { kind, team, spot, taker: 'other' }
      const intent = support({ ...seen, ball: undefined, restart })
      assert.equal(intent.action, team === 0 ? 'support' : 'cover')
      assert.equal(intent.swing, 0)
      assert(distance(intent.target, spot) >= (team === 0 ? 2 : 3))
      if (kind === 'kickoff') assert(intent.target.x < 0)
      assert(Math.abs(intent.target.x) < field.length / 2 && Math.abs(intent.target.y) < field.width / 2)
      // Here the player starts beyond the opposite corner. On a kickoff
      // they turn to run home, then watch the ball once back in their half.
      const face = kind === 'kickoff' ? intent.target : spot
      assert(Math.abs(intent.facing - Math.atan2(face.y - seen.self.y, face.x - seen.self.x)) < 1e-14)
    }
  }
})
