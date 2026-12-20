import assert from 'node:assert/strict'
import test from 'node:test'
import { passOptions, passStart } from '../src/pass-scenarios.ts'
import { compareApproaches, decisionTicks, finishPossession, recordPossession, startingWorld,
  type World } from '../src/possession.ts'

function check(world: World, run: number, ticks: readonly number[]) {
  const initial = structuredClone(world)
  const replay = recordPossession(world, passOptions(ticks.at(-1)!, run))
  const starts = ticks.filter(t => t < replay.at(-1)!.frame.tick)
  const { views, ends } = compareApproaches(world, passOptions(0, run), ticks)
  assert.deepEqual(views, starts.map(t => replay[t].decisions.find(d => d.seen.self.id === 'home-8')!.seen))
  assert.deepEqual(ends, starts.map(t => finishPossession(world, passOptions(t, run))))
  assert.deepEqual(world, initial)
  return { views, ends }
}

test('branches preserve absolute deadlines, observations and all terminal state', () => {
  for (const run of [0, 6, 16]) {
    const world = passStart(280011, true, true)
    world.players.reverse()
    check(world, run, decisionTicks)
    check(world, run, [1, 7, 13])
  }
})

test('a collision changes velocity without rewriting a runner commitment at the branch', () => {
  const world = startingWorld(280021, 0)
  const [passer, , defender] = world.players
  Object.assign(defender, { x: passer.x + .59, y: passer.y, vx: -2.2, vy: .4 })
  const { views } = check(world, 16, [1, 3, 9, 12, 18])
  assert.notEqual(views[0].others.find(p => p.id === defender.id)!.vx, defender.vx)
})

test('a touch before a branch keeps the original control timer and ends later choices', () => {
  const world = startingWorld(100035, 0)
  world.players[2].x = -5.8
  const ticks = Array.from({ length: 21 }, (_, i) => i)
  const { views, ends } = check(world, 0, ticks)
  assert.ok(views.length < ticks.length)
  const late = ends.at(-1)!, earlier = ends.at(-2)!
  assert.equal(late.control, 'away-3')
  assert.equal(late.frame.tick, views.length)
  assert.ok(earlier.touches.length > 0)
  assert.notEqual(late.touches[0], earlier.touches[0])
  assert.notEqual(late.ball, earlier.ball)
})
