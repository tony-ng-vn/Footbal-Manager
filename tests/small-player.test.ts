import assert from 'node:assert/strict'
import test from 'node:test'
import { OFFSET } from '../src/possession.ts'
import { TICK_HZ } from '../src/types.ts'
import { makeSensor, type SensorMemory } from '../src/small-match/perception/sight.ts'
import { makeBrain, playerMemory } from '../src/small-match/player.ts'
import type { Belief, Runner, Sight, Support } from '../src/small-match/model.ts'

const support: Support = ({ self }) => ({
  action: 'cover', facing: self.facing, target: { x: self.x, y: self.y }, swing: 0, reason: 'Cover.'
})

function player(id: string, x: number, y = 0, team: 0 | 1 = 0): Runner {
  return { id, x, y, team, number: 7, keeper: false, facing: team ? Math.PI : 0, vx: 0, vy: 0 }
}

function scene(self: Runner, x: number, others: Runner[] = [], tick = 0): Sight {
  return { self, tick, others, justTouched: false, ball: { x, y: 0, vx: -16, vy: 4 } }
}

test('motion comes only from successive sightings and hidden truth cannot refresh a track', () => {
  const look = makeSensor()
  const me = player('me', 0)
  const mate = { ...player('mate', 6, 2), vx: -4, speed: 4 }
  const first = look(scene(me, 4, [mate, player('behind', -3)]))
  assert.deepEqual(first.ball, { x: 4, y: 0, vx: 0, vy: 0, age: 0 })
  assert.deepEqual(first.others.map(p => [p.id, p.vx, p.speed]), [['mate', 0, undefined]])

  const second = look(scene(me, 4.25, [{ ...mate, x: 6.1 }], 1))
  assert.equal(second.ball?.vx, 5)
  assert(Math.abs(second.others[0].vx - 2) < 1e-8)
  const blocked = scene(me, 8, [player('screen', 2, 0, 1), { ...mate, x: -5 }], 3)
  const estimate = look(blocked)
  assert.equal(estimate.ball?.age, 2 / TICK_HZ)
  assert(estimate.ball.x > 4.6 && estimate.ball.x < 4.76)
  const last = estimate.others.find(p => p.id === mate.id)!
  assert(last.x > 6.2 && last.age === 2 / TICK_HZ)
  assert.equal(makeSensor()(blocked).ball, undefined)
  const lost = look({ ...blocked, tick: 2 * TICK_HZ })
  assert.equal(lost.ball, undefined)
  assert.deepEqual(lost.others.map(p => p.id), ['screen'])
})

test('refreshing a sighting replaces both records in caller and restored memory', () => {
  const me = player('me', 0)
  const memory = playerMemory()
  makeSensor(memory.sensor)(scene(me, 4, [player('a', 2)]))
  for (const saved of [memory, structuredClone(memory)]) {
    const last = Object.freeze(saved.sensor.runners.get('a')!)
    Object.freeze(last.seen)
    const next = scene(me, 4, [player('a', 2.25)], 1)
    if (saved === memory) makeSensor(saved.sensor)(next)
    else makeBrain(support)(saved)(next)
    const current = saved.sensor.runners.get('a')!
    assert.notEqual(current, last)
    assert.notEqual(current.seen, last.seen)
    assert.equal(current.seen.vx, 5)
  }
})

test('a recorder using rest arguments still receives a detached intent', () => {
  const sight = scene(player('me', 0), 4)
  let recorded = false
  const decide = makeBrain(support, { record(_view, ...[intent]) {
    recorded = true
    intent.target.x = Infinity
  } })()
  assert.deepEqual(decide(sight), makeBrain(support)()(sight))
  assert.ok(recorded)
})

test('private sightings refresh changed runners without sharing records with a policy', () => {
  const views: Belief[] = []
  const decide = makeBrain(support, { record: view => views.push(view) })()
  const me = player('me', 0)
  const first = Object.freeze(player('a', 2, 1))
  const next = Object.freeze({ ...player('a', 2.25, .5, 1), number: 1, keeper: true })
  decide(scene(me, 4, [first]))
  Object.freeze(views[0].others[0])
  decide(scene(me, 4, [next], 1))
  assert.deepEqual(views[0].others[0], { ...first, age: 0 })
  assert.deepEqual(views[1].others[0], { ...next, vx: 5, vy: -10, age: 0 })
  views[1].others[0].x = 99
  decide(scene(me, 4, [], 2))
  assert.deepEqual(views[2].others[0], { ...next, x: 2.5, y: 0, vx: 5, vy: -10, age: 1 / TICK_HZ })
})

test('private runner order survives edited tracks and a consumer changing its view', () => {
  const me = player('me', 0)
  const track = (id: string, x: number) => ({ tick: 0, seen: player(id, x) })
  const memory: SensorMemory = { runners: new Map([['b', track('b', 2)], ['a', track('a', 1)]]) }
  const look = makeSensor(memory)
  const view = (tick: number) => look(scene(me, -4, [], tick)).others
  const first = view(0)
  assert.deepEqual(first.map(p => p.id), ['a', 'b'])
  first.reverse()[0].id = 'changed'
  first[1].x = 99
  assert.deepEqual(view(1).map(p => [p.id, p.x]), [['a', 1], ['b', 2]])

  memory.runners.delete('a')
  memory.runners.set('c', track('c', 3))
  assert.deepEqual(view(2).map(p => p.id), ['b', 'c'])
  memory.runners.get('b')!.seen.id = 'z'
  assert.deepEqual(view(3).map(p => p.id), ['c', 'z'])
  memory.runners = new Map([['d', track('d', 4)], ['a', track('a', 5)]])
  assert.deepEqual(view(4).map(p => p.id), ['a', 'd'])
  assert.deepEqual(view(2 * TICK_HZ), [])
  assert.equal(memory.runners.size, 0)
})

test('private copies match measured fields in order and supplied tracks keep their extras', () => {
  const memory: Partial<SensorMemory> = {}
  const look = makeSensor(memory)
  const me = player('me', 0)
  const mate = { ...player('a', 2), facing: -0, speed: 6 }
  const sight = scene(me, 4, [mate])
  const [own] = look(sight).others
  memory.runners = new Map()
  const [supplied] = look(sight).others
  assert.deepEqual(own, supplied)
  assert.deepEqual(Object.keys(own), Object.keys(supplied))
  assert.equal(own.facing, -0)
  assert.equal('speed' in own, false)

  memory.runners = new Map([['a', { tick: 0, seen: mate }]])
  const [remembered] = look(scene(me, 4, [], 1)).others
  assert.deepEqual(remembered, { ...mate, age: 1 / TICK_HZ })
  assert.deepEqual(Object.keys(remembered), [...Object.keys(mate), 'age'])
})

test('switching runner maps preserves private sightings and expires shared tracks by key', () => {
  const memory: Partial<SensorMemory> = {}
  const look = makeSensor(memory)
  const me = player('me', 0)
  const view = (tick: number, others: Runner[] = []) => look(scene(me, -4, others, tick)).others
  const first = view(2, [player('b', 2), player('a', 1, 1)])
  first.reverse()[0].id = 'changed'
  assert.deepEqual(view(3).map(p => p.id), ['a', 'b'])

  const shared = new Map([
    ['old', { tick: 0, seen: player('a', 4) }],
    ['a', { tick: 4, seen: player('z', 5) }],
  ])
  memory.runners = shared
  assert.deepEqual(view(4).map(p => p.id), ['a', 'z'])
  shared.set('a', { tick: 5, seen: player('z', 6) })
  assert.deepEqual(view(5).map(p => p.x), [4, 6])
  const limit = 1.5 * TICK_HZ
  assert.deepEqual(view(limit + 1).map(p => p.id), ['z'])
  assert.deepEqual([...shared.keys()], ['a'])

  delete memory.runners
  assert.deepEqual(view(limit + 2).map(p => p.id), ['a', 'b'])
  assert.deepEqual(view(limit + 3), [])
  assert.deepEqual(view(limit + 4, [player('a', 8)]).map(p => p.x), [8])
})

test('a fresh restart clears previous sightings even with the same number of visible players', () => {
  const look = makeSensor()
  const me = player('me', 0)
  look(scene(me, 0, [player('a', 1), player('b', 1, 1)]))
  const restart = { kind: 'kickoff', team: 0, taker: 'me', spot: { x: 0, y: 0 } } as const
  const next = look({ ...scene(me, 0, [player('d', 2), player('c', 2, 2)], 1), restart })
  assert.deepEqual(next.others.map(p => p.id), ['c', 'd'])
  const waiting = look({ ...scene(me, 0, [], 2), restart })
  assert.deepEqual(waiting.others.map(p => p.id), ['c', 'd'])
})

test('players scan with their body, pursue a rolling ball and leave a closer teammate space', () => {
  const brain = makeBrain(support)
  const decide = brain()
  const me = player('me', 0)
  const scan = decide(scene(me, -4))
  assert.equal(scan.action, 'scan')
  assert.notEqual(scan.facing, me.facing)
  assert.equal(decide(scene(me, 5, [], 1)).action, 'chase')
  const meet = decide(scene(me, 4.7, [], 2))
  assert.equal(meet.action, 'receive')
  assert(meet.target.x < 4.7 && meet.swing === 0)
  assert.equal(brain()(scene(me, 5, [player('closer', 4, 1)])).action, 'cover')
  assert.equal(brain()(scene(me, -4)).action, 'scan')
})

test('either side of a moving ball calls for an opposite turn, without a powered kick', () => {
  for (const y of [-.16, .16]) {
    const receive = makeBrain(support)()
    const me = player('me', 0, y)
    receive(scene(me, 1.85))
    const intent = receive(scene(me, 1.45, [], 1))
    assert.equal(intent.action, 'receive')
    assert.equal(intent.swing, 0)
    assert.ok(Math.abs(y + OFFSET * Math.sin(intent.facing)) < 1e-8)
  }
})

test('a runner chases the last playable point of a diagonal ball heading out', () => {
  const chase = makeBrain(support)()
  const me = { ...player('me', 0, -7.5), facing: -Math.PI / 2, vy: -4.4 }
  const first = scene(me, 1)
  first.ball.y = -8.25
  chase(first)
  const next = scene(me, 1.2, [], 1)
  next.ball.y = -8.55
  const intent = chase(next)
  assert.equal(intent.action, 'chase')
  assert(intent.target.y >= -11 && intent.target.y < -10)
  // Just clipping y would still aim along the touchline beyond the exit.
  assert(intent.target.x < 1.2 + (11 - 8.55) * 2 / 3)
})

test('space, range and opposition change the intended kick without awarding contact', () => {
  const choose = (sight: Sight) => makeBrain(support)()(sight)
  const me = player('me', -.5)
  const outlet = player('outlet', 7, 2)
  const pass = choose(scene(me, 0, [outlet]))
  assert.equal(pass.action, 'pass')
  assert.deepEqual(pass.aim, { x: 7, y: 2 })
  assert.equal(choose(scene(me, 0, [outlet, player('marker', 5, 1, 1)])).action, 'carry')
  for (const team of [0, 1] as const) {
    const sign = team ? -1 : 1
    const shooter = player('me', 9.5 * sign, 0, team)
    const shot = choose(scene(shooter, 10 * sign))
    assert.equal(shot.action, 'shoot')
    assert.equal(shot.aim?.x, 16 * sign)
    assert(shot.swing > 0 && shot.swing <= 12)
    assert(Math.abs(shot.target.x - shooter.x) < .1)
  }
})

test('a spent foot has to come back before another attempt at a slow ball', () => {
  const decide = makeBrain(support)()
  const start = scene(player('me', -.6), 0)
  const reset = decide({ ...start, recovering: true })
  assert.equal(reset.swing, 0)
  assert.ok(reset.target.x < start.self.x)
  assert.ok(decide({ ...start, tick: 1, recovering: false }).swing > 0)
})

test('only the designated taker approaches a restart, lining up an inward kick', () => {
  const kickoff = scene(player('taker', 0, 11.5), 12)
  kickoff.self.facing = -Math.PI / 2
  kickoff.others = [player('mate', 0, 6)]
  kickoff.restart = { kind: 'kick-in', spot: { x: 0, y: 11 }, team: 0, taker: 'taker' }
  const brain = makeBrain(support)
  assert.equal(brain()({ ...kickoff, self: player('other', 0, 10) }).action, 'cover')
  const kick = brain()(kickoff)
  assert(kick.aim && kick.aim.y < 11)
  assert(kick.target.y > 11)
  kickoff.restart = { ...kickoff.restart, kind: 'corner', spot: { x: 16, y: 11 } }
  kickoff.self.x = 16
  const corner = brain()(kickoff)
  assert(corner.aim && corner.aim.x < 16 && corner.aim.y < 11)
})

test('a taker can look behind them and leaves the next touch for somebody else', () => {
  const decide = makeBrain(support)()
  const start = scene(player('me', -1.5), 0, [player('mate', -5, 4)])
  start.restart = { kind: 'kickoff', spot: { x: 0, y: 0 }, team: 0, taker: 'me' }
  assert.equal(decide(start).action, 'scan')
  const seen = decide({ ...start, tick: 1, self: { ...start.self, facing: .9 } })
  assert.ok(seen.aim && seen.aim.y > 0)
  const loose = scene(player('me', -.5), 0, [], 2)
  assert.equal(decide({ ...loose, restrictedPlayer: 'me' }).action, 'cover')
  assert.notEqual(decide({ ...loose, tick: 3 }).action, 'cover')
})

test('a taker too close for a backswing makes room, then follows through on the same aim', () => {
  const take = makeBrain(support)()
  const start = scene(player('me', -13.54), -13, [player('mate', -7)])
  start.restart = { kind: 'goal-kick', spot: { x: -13, y: 0 }, team: 0, taker: 'me' }
  const prep = take(start)
  assert(prep.swing === 0 && prep.target.x < -13.75)
  const begin = take({ ...start, tick: 5, self: player('me', -13.86) })
  assert(begin.swing > 0 && begin.target.x > -13.6)
  const through = take({ ...start, tick: 8, self: player('me', -13.64), others: [player('late', -5, 2)] })
  assert.deepEqual(through.aim, begin.aim)
  assert.equal(through.swing, begin.swing)
})

test('observing an earlier stop shortens the next lead for that runner only', () => {
  function lead(stop: boolean, adapt: boolean, substitute = false) {
    const decide = makeBrain(support, { adapt })()
    const me = player('me', -.5)
    for (let tick = 0; tick < 14; tick++) {
      const x = stop && tick < 11 ? (tick ? 6.7 : 6.6) : 7 + (tick - 14) / 10
      const id = substitute && tick < 12 ? 'sub' : 'mate'
      decide(scene(me, 0, [player(id, x, 2)], tick))
    }
    const intended = decide(scene(me, 0, [player('mate', 7, 2)], 14))
    assert.equal(intended.action, 'pass')
    return intended.aim!.x
  }
  // The last three observations, including the current 2 m/s run, agree.
  const fixed = lead(false, false)
  assert.equal(lead(true, false), fixed)
  assert.equal(lead(true, true, true), fixed)
  assert(lead(true, true) < lead(false, true))
})

test('asking for another look leaves the ball live and lets a new sighting change the plan', () => {
  const start = scene(player('me', -.5), 0, [player('outlet', 7, 2)])
  const blocked = { ...start, tick: 1, others: [...start.others, player('marker', 5, 1, 1)] }
  for (const choice of ['delay', 'reconsider'] as const) {
    const decide = makeBrain(support, { release(view, plan) {
      assert.equal(view.ball?.vx, 0)
      plan.target.x = 100 // a policy must not be able to move the player
      return view.tick === 0 ? choice : 'go'
    } })()
    const first = decide(start)
    assert.equal(first.swing, 0)
    assert.notEqual(first.target.x, 100)
    assert.equal(decide(blocked).action, choice === 'delay' ? 'pass' : 'carry')
  }
  const late = makeBrain(support, { release: () => assert.fail('Prior swing in progress') })()
  assert.equal(late({ ...start, bootSwing: 2 }).action, 'pass')
})

test('shot margins reflect whether the approach can actually correct contact', () => {
  function targets(placeContact: boolean, restart: boolean) {
    const aims: number[] = []
    const decide = makeBrain(support, { timedRoutes: true, placeContact,
      value(view, kick, { base }) {
        if (kick.action === 'shoot') aims.push(kick.aim.y)
        return base
      } })()
    const sight = scene(player('me', 4), 5, [player('mate', 9, 3)])
    if (restart) sight.restart = { team: 0, kind: 'indirect', spot: { x: 5, y: 0 }, taker: 'me' }
    decide(sight)
    return Math.max(...aims)
  }
  assert(targets(false, true) > 0)
  assert.equal(targets(true, true), targets(false, true))
  assert(targets(true, false) > targets(false, false))
})
