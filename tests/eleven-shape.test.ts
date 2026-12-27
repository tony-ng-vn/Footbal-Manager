import assert from 'node:assert/strict'
import test from 'node:test'
import { TICK_HZ } from '../src/types.ts'
import { DT } from '../src/physics/types.ts'
import { motor } from '../src/small-match/movement.ts'
import { intensity, possession } from '../src/eleven/coaching.ts'
import { runFacing, squadBrain, squadPolicy } from '../src/eleven/decisions.ts'
import { regulation } from '../src/eleven/formation.ts'
import type { Runner, Sight, Team } from '../src/small-match/model.ts'

const runner = (team: Team, number: number, x: number, y: number): Runner =>
  ({ id: team + '-' + number, number, team, x, y, keeper: false, facing: 0, vx: 0, vy: 0, speed: 0 })
const read = () => squadBrain(0, 1, regulation, intensity, new Map())()
const support = () => squadPolicy(0, 1, regulation, possession, new Map())(2, 0).support
const track = (team: Team, number: number, x: number, y: number, age = 0) =>
  ({ ...runner(team, number, x, y), age })

test('a restricted runner can trigger pressure without hiding the nearest eligible opponent', () => {
  const ball = { x: 0, y: 0, vx: 0, vy: 0, age: 0 }
  const view = { tick: 0, self: runner(0, 2, -5, 2), ball, justTouched: false, restrictedPlayer: '1-7' }
  function screen(x: number) {
    const others = [track(1, 7, x, 0), track(0, 4, -11, 0), track(1, 9, -9, 0)]
    return support()({ ...view, others }).action
  }
  assert.equal(screen(3.5 - 2 * Number.EPSILON), 'press')
  assert.equal(screen(3.5), 'cover')

  const far = { ...view, self: runner(0, 2, -34, 0) }
  const others = [track(1, 7, 0, 0), track(0, 8, 1, 0), track(1, 9, 1.75, 0, .5)]
  const move = support()({ ...far, others })
  assert.equal(move.action, 'cover')
  assert.deepEqual(move, support()({ ...far, others: others.slice(1) }))
  assert.equal(support()({ ...far, others: others.slice(0, 2) }).action, 'support')
})

test('control still considers a second contender beyond six metres until the lead reaches two', () => {
  const view = { tick: 0, self: runner(0, 2, -34, 0), justTouched: false,
    ball: { x: 0, y: 0, vx: 0, vy: 0, age: 0 } }
  const read = (gap: number) => support()({ ...view, others: [track(0, 8, 5.5, 0), track(1, 7, 0, -gap)] })
  assert.notDeepEqual(read(7), read(7.5))
  assert.deepEqual(read(7.5), read(8))
  assert.deepEqual(read(8), read(20))
})

test('a marker must beat four metres and the first equal age-adjusted gap', () => {
  const view = { tick: 0, self: runner(0, 2, 0, -0), justTouched: false,
    ball: { x: 30, y: 0, vx: 0, vy: 0, age: 0 } }
  const move = (...marks: ReturnType<typeof track>[]) =>
    support()({ ...view, others: [track(0, 8, 30, 0), ...marks] })
  assert.deepEqual(move(track(1, 7, 0, -4)), move())
  assert.notDeepEqual(move(track(1, 7, 0, -4 + 2 * Number.EPSILON)), move())
  const stale = track(1, 7, 0, 2.5, .5), fresh = track(1, 8, 0, -3.5)
  assert.deepEqual(move(stale, fresh), move(stale))
  assert.deepEqual(move(fresh, stale), move(fresh))
  assert.notDeepEqual(move(fresh), move(stale))
  assert.deepEqual(move({ ...stale, y: 1, age: .8 }), move())
})

test('distant and stale runners still race in sighting order even after a closer teammate', () => {
  const ball = { x: 0, y: 0, vx: 10, vy: 0, age: 0 }
  const others = [track(0, 8, 1, 0), track(1, 7, 2, 0), track(1, 9, 10, 0, .8), track(0, 10, 14, 0)]
  const calls: string[] = []
  const move = support()({ tick: 0, self: runner(0, 2, -10, 0), ball, others, justTouched: false,
    restrictedPlayer: '1-7' }, p => {
    calls.push(p.id)
    return { point: p, time: p.number >= 9 ? 0 : 2, exitsFirst: false }
  })
  assert.deepEqual(calls, ['0-2', '0-8', '1-9', '0-10'])
  assert.equal(move.action, 'support')
})

function stationary(decide: ReturnType<typeof read>, self: Runner, others: Runner[], x: number, y: number, seconds: 1 | 2) {
  const observe = (tick: number) => decide({ tick, self, others, justTouched: false, ball: { x, y, vx: 0, vy: 0 } })
  let intent = observe(0)
  for (let tick = 1; tick < seconds * TICK_HZ; tick++) intent = observe(tick)
  return intent
}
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

test('support reads the direction of a pass running clear of the closest marker', () => {
  // The same ball position and the same three tracks at the last tick.
  // Only the observed approach distinguishes the two passes.
  for (const side of [-1, 1]) {
    function follow(way: number) {
      const decide = read()
      let action
      for (let tick = 0; tick <= 6; tick++) {
        const self = runner(0, 2, 0, -23)
        self.facing = Math.PI / 2
        const others = [runner(0, 8, 9 * side, 0), runner(1, 7, -8 * side, 1), runner(1, 6, -1.5 * side, 2.4)]
        const x = (tick - 6) * way * side * 12 / TICK_HZ
        action = decide({ tick, self, others, ball: { x, y: 0, vx: 0, vy: 0 }, justTouched: false }).action
      }
      return action
    }
    assert.equal(follow(1), 'support')
    assert.equal(follow(-1), 'cover')
  }
})

test('a small change in the run does not throw the opposite shoulder through a half turn', () => {
  for (const side of [-1, 1]) {
    const self = runner(0, 11, 0, 0)
    const ball = { x: 22, y: 0 }
    self.facing = side * 2.10
    function heading(angle: number) {
      const x = Math.cos(angle), y = -side * Math.sin(angle)
      self.vx = 3.7 * x
      self.vy = 3.7 * y
      return runFacing(self, ball, { x: 4.8 * x, y: 4.8 * y })
    }
    assert(Math.abs(heading(2.752) - heading(2.743)) < .02)
  }
})

test('a sustained change of direction can still open the other shoulder for a sprint', () => {
  for (const side of [-1, 1]) {
    const self = runner(0, 3, 0, 0)
    self.facing = side * 2.3
    const x = Math.cos(1.25), y = -side * Math.sin(1.25)
    const target = { x: 18 * x, y: 18 * y }
    self.vx = 3 * x
    self.vy = 3 * y
    const move = motor()
    for (let tick = 0; tick < 2 * TICK_HZ; tick++) {
      const facing = runFacing(self, { x: 25, y: 0 }, target)
      for (let i = 0; i < Math.round(1 / (TICK_HZ * DT)); i++)
        move([self], [{ action: 'cover', target, facing, swing: 0, reason: 'Recover' }], regulation)
    }
    assert(x * Math.cos(self.facing) + y * Math.sin(self.facing) > .7)
    assert(x * self.vx + y * self.vy > 4)
  }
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
      const move = stationary(decide, self, others, sign * 4, 0, 2)
      assert.equal(move.action, 'support')
      return sign * move.target.x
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
      const intent = stationary(decide, self, others, 4 * sign, 0, 1)
      assert.equal(intent.action, 'support')
      return sign * intent.target.x
    }
    assert(offer(12) <= 12, 'show on the playable side of a high line')
    assert(offer(23) > offer(12) + 5, 'follow the space offered by a deeper block')
    assert(offer(12, false) > 12, 'the training setting has no offside restriction')
  }
})

test('a covering teammate frees the next defender to track a second runner', () => {
  for (const team of [0, 1] as const) {
    const sign = team ? -1 : 1
    const rival = team ? 0 : 1
    function defend(cover: number) {
      const p = (t: Team, n: number, x: number, y: number) =>
        ({ ...runner(t, n, sign * x, sign * y), facing: team ? Math.PI : 0 })
      const decide = squadBrain(team, 1, regulation, possession, new Map())()
      const self = p(team, 6, -12, 4)
      const others = [p(team, 8, 0, 5.4), p(team, 4, -10, cover),
        p(rival, 8, 1.4, 3.6), p(rival, 9, -8, 3), p(rival, 7, -8, 10)]
      const intent = decide({ tick: 0, self, others, justTouched: false,
        ball: { x: sign, y: 4 * sign, vx: 0, vy: 0 } })
      assert.equal(intent.action, 'cover')
      return sign * intent.target.y
    }
    assert(defend(-12) < 4, 'protect the nearer central route')
    assert(defend(2) > 8, 'the nearer defender can protect the centre')
  }
})

test('a teammate in a different lane is not reliable cover just because they could run there', () => {
  const decide = squadBrain(0, 1, regulation, possession, new Map())()
  const self = runner(0, 6, -15, 4)
  const others = [runner(0, 8, 0, 5.4), runner(0, 4, -10, -.5),
    runner(1, 8, 1.4, 3.6), runner(1, 9, -8, 3)]
  const intent = decide({ tick: 0, self, others, justTouched: false,
    ball: { x: 1, y: 4, vx: 0, vy: 0 } })
  assert.match(intent.reason, /Track the runner/)
})

test('a high outlet can leave a deep runner with the nearer line of defence', () => {
  const decide = squadBrain(0, 1, regulation, possession, new Map())()
  const self = runner(0, 9, -10, 3)
  const others = [runner(0, 6, -16, 7), runner(0, 8, -3, 13),
    runner(1, 9, -11, 5), runner(1, 10, -2, 12)]
  self.facing = Math.PI / 2
  const intent = stationary(decide, self, others, -2, 11.5, 1)
  assert.equal(intent.action, 'cover')
  assert(intent.target.x > self.x, 'recover the outlet after being pulled back with cover in view')
})

test('a few centimetres of separation do not pull a marker across two lanes', () => {
  const decide = squadBrain(0, 1, regulation, possession, new Map())()
  function lane(tick: number, difference: number) {
    const self = runner(0, 6, -12, 0)
    const others = [runner(0, 8, 0, 1), runner(1, 8, 1, .7),
      runner(1, 9, -8, -5 + difference), runner(1, 7, -8, 5 + difference)]
    return decide({ tick, self, others, justTouched: false, ball: { x: 1, y: 0, vx: 0, vy: 0 } }).target.y
  }
  assert(lane(0, .02) < 0)
  assert(lane(1, -.02) < 0, 'keep tracking the first threat')
  for (let k = 2; k < TICK_HZ; k++) lane(k, -.15 * k)
  assert(lane(TICK_HZ, -3) > 0, 'follow the change once the other runner is clearly closer')
})

test('the first defender closes a controlled carrier more tightly with visible cover and pursues a loose touch', () => {
  for (const sign of [1, -1] as const) {
    function close(cover: number, rival: number) {
      const decide = squadBrain(0, sign, regulation, possession, new Map())()
      const self = { ...runner(0, 2, -5 * sign, 4 * sign), facing: -sign * Math.PI / 2 }
      const others = [runner(0, 4, -cover * sign, -sign), runner(1, 9, rival * sign, .1 * sign)]
      return decide({ tick: 0, self, others, justTouched: false, ball: { x: 0, y: 0, vx: 0, vy: 0 } })
    }
    const isolated = close(24, .75)
    const backed = close(9, .75)
    const loose = close(9, 4)
    assert.equal(isolated.action, 'press')
    assert.equal(backed.action, 'press')
    assert(sign * isolated.target.x < sign * backed.target.x)
    assert(sign * backed.target.x < 0)
    assert.equal(loose.action, 'chase')
    assert(Math.hypot(loose.target.x, loose.target.y) < 1)
  }
})

test('a defender can see the ball exposed behind a turning opponent at either pressing distance', () => {
  for (const sign of [1, -1] as const) for (const plan of [intensity, possession]) {
    function challenge(gap: number, facing: number) {
      const self = { ...runner(0, 2, -gap * sign, 0), facing: sign > 0 ? 0 : Math.PI }
      const others = [{ ...runner(1, 7, .6 * sign, .2), facing }, runner(0, 4, -2.75 * sign, 5.1)]
      const decide = squadBrain(0, sign, regulation, plan, new Map())()
      const view = { self, others, justTouched: false, ball: { x: 0, y: 0, vx: 0, vy: 0 } }
      decide({ ...view, tick: 0 })
      return decide({ ...view, tick: 1 })
    }
    const away = sign > 0 ? 0 : Math.PI
    for (const gap of [1.399, 1.401]) {
      assert.equal(challenge(gap, away + Math.PI).action, 'press')
      assert.notEqual(challenge(gap, away).action, 'press')
    }
    assert.equal(challenge(3.2, away).action, 'press', 'allow the carrier time to turn back')
  }
})

test('a second presser can screen an outlet from their own side without crowding the first defender', () => {
  for (const side of [-1, 1]) {
    const decide = squadBrain(0, 1, regulation, intensity, new Map())()
    const self = runner(0, 8, -4, 6 * side)
    const others = [runner(0, 6, -2.2, -.5 * side), runner(0, 4, -6, -2 * side),
      runner(1, 9, .75, .2 * side), runner(1, 7, 1, 12 * side)]
    self.facing = -.8 * side
    const press = decide({ tick: 0, self, others, justTouched: false,
      ball: { x: 0, y: 0, vx: 0, vy: 0 } })
    assert.equal(press.action, 'press')
    assert(press.target.y * side > 3)
    assert(Math.abs(press.target.x - press.target.y * side / 12) < .8)
  }
})

test('a midfielder finds a passing angle around a screen and leaves room for a teammate', () => {
  for (const sign of [-1, 1] as const) {
    const offer = (y: number, occupied?: number) => {
      const decide = squadBrain(0, sign, regulation, possession, new Map())()
      const self = runner(0, 8, 17 * sign, 11 * sign)
      self.facing = Math.atan2(-self.y, -self.x)
      const others = [runner(0, 6, -.6 * sign, .3 * sign), runner(1, 7, 8 * sign, y * sign)]
      if (occupied !== undefined) others.push(runner(0, 7, 15.5 * sign, occupied * sign))
      const intent = stationary(decide, self, others, 0, 0, 2)
      assert.equal(intent.action, 'support')
      const point = intent.target
      const gap = Math.abs(8 * point.y - y * point.x) / Math.hypot(point.x, point.y)
      return { gap, move: Math.hypot(point.x - self.x, point.y - self.y), y: sign * point.y }
    }
    const blocked = offer(6)
    const open = offer(-10)
    assert(blocked.gap > 2, 'move across the defender to offer an angle')
    assert(open.move < 1, 'the unmarked channel is already open')
    assert(offer(-10, 9).y > 12, 'give a teammate on the inside room to turn')
    assert(offer(-10, 14).y < 10, 'step infield if the teammate is outside')
  }
})

test('a defender alongside a running carrier covers the next stride before planning a kick', () => {
  for (const sign of [1, -1] as const) {
    function shadow(speed: number, visible: boolean) {
      const decide = squadBrain(0, sign, regulation, possession, new Map())()
      function observation(tick: number) {
        const ago = (1 - tick) / TICK_HZ
        const self = { ...runner(0, 5, sign * (.75 + 3 * ago), sign * .68), vx: -3 * sign,
          facing: sign === 1 ? -2.4 : .74 }
        const other = runner(1, 8, sign * (.65 + 3 * ago), 0)
        return { tick, self, others: visible ? [other] : [], justTouched: false,
          ball: { x: speed * ago * sign, y: 0, vx: 0, vy: 0 } }
      }
      decide(observation(0))
      return decide(observation(1))
    }
    const kept = shadow(3, true)
    assert.equal(kept.action, 'press')
    assert(kept.target.x * sign < 0, 'recover into the path to goal')
    assert.equal(kept.swing, 0)
    assert.notEqual(shadow(10, true).action, 'press', 'pursue an overrun ball')
    assert.notEqual(shadow(3, false).action, 'press', 'a hidden carrier cannot cause a retreat')
  }
})

test('a first defender can step in from the inside when the touchline cuts off the escape', () => {
  for (const side of [-1, 1]) {
    function approach(y: number) {
      const decide = read()
      const self = runner(0, 2, -4, y - side)
      const others = [runner(1, 7, .6, y)]
      const move = decide({ tick: 0, self, others, justTouched: false, ball: { x: 0, y, vx: 0, vy: 0 } })
      assert.equal(move.action, 'press')
      assert(move.target.x < 0)
      if (y) assert(side * (move.target.y - y) < 0)
      return Math.hypot(move.target.x, move.target.y - y)
    }
    const edge = approach(side * (regulation.width / 2 - .6))
    assert(edge < approach(0) - 1, 'close by at least a step when the outside route is blocked')
  }
})

test('limited onside space preserves different support depths in a wide attack', () => {
  for (const sign of [-1, 1] as const) for (const number of [9, 8]) {
    function offer(depth: number) {
      const plan = structuredClone(intensity)
      plan.roles.find(r => r.number === number)!.attack[0] = depth
      const decide = squadBrain(0, sign, regulation, plan, new Map())()
      const self = { ...runner(0, number, 24 * sign, 0), facing: sign === 1 ? 0 : Math.PI }
      const others = [runner(0, 2, 37 * sign, 31 * sign),
        runner(1, 4, 42 * sign, 13 * sign), runner(1, 5, 46 * sign, 6 * sign)]
      const intent = stationary(decide, self, others, 37 * sign, 30 * sign, 2)
      assert.equal(intent.action, 'support')
      return sign * intent.target.x
    }
    const drop = offer(.29), advanced = offer(.57)
    assert(advanced <= 42)
    assert(advanced > drop + 3, 'the deeper option still leaves room to receive on a different line')
  }
})

test('a pressing defender can check for cover without reading through an opponent', () => {
  for (const sign of [1, -1] as const) for (const wing of [-1, 1]) {
    function close(blocked: boolean) {
      const p = (team: Team, number: number, x: number, y: number) =>
        ({ ...runner(team, number, sign * x, wing * y), facing: sign > 0 ? 0 : Math.PI })
      const self = p(0, 2, -4, 21), backup = p(0, 4, -10, 17)
      const others = [backup, p(1, 7, .6, 20.7)]
      if (blocked) others.push(p(1, 8, -7, 19))
      const seen: boolean[] = []
      let heading = 0
      const decide = squadBrain(0, sign, regulation, possession, new Map(), v => {
        assert.equal(v.ball?.age, 0, 'keep the ball in peripheral vision')
        heading = v.gaze!
        seen.push(v.others.some(q => q.id === backup.id && !q.age))
      })()
      const standOff = (tick: number) => {
        const { target } = decide({ tick, self, others, justTouched: false,
          ball: { x: 0, y: 21 * wing, vx: 0, vy: 0 } })
        return Math.hypot(target.x, target.y - 21 * wing)
      }
      const start = standOff(0)
      for (let t = 1; t < 5; t++) standOff(t)
      const end = standOff(5)
      assert.equal(seen[0], false)
      assert.equal(seen.some(Boolean), !blocked)
      for (let t = 6; t <= 12; t++) standOff(t)
      assert(sign * Math.cos(heading) > .99, 'finish the glance and face the ball again')
      return start - end
    }
    assert(close(false) > .5)
    assert.equal(close(true), 0)
  }
})

test('pressing space depends on relative pace and whether the inside runner can cover', () => {
  for (const sign of [1, -1] as const) {
    function space(running: number, matching: number, support: number) {
      const decide = squadBrain(0, sign, regulation, possession, new Map())()
      function frame(tick: number) {
        const t = (tick - 1) / TICK_HZ
        const self = { ...runner(0, 2, -3.5 * sign, (1 + matching * t) * sign),
          facing: -sign * Math.PI / 2, vy: matching * sign }
        const others = [runner(1, 7, .6 * sign, (.3 + running * t) * sign),
          runner(0, 4, -7 * sign, (-2 + support * t) * sign)]
        return decide({ tick, self, others, justTouched: false,
          ball: { x: 0, y: running * t * sign, vx: 0, vy: 0 } })
      }
      frame(0)
      const press = frame(1)
      assert.equal(press.action, 'press')
      return -sign * press.target.x
    }
    const level = space(3.5, 3.5, 0)
    assert(level + .4 < space(3.5, 0, 0), 'leave room when the carrier can turn across the defender')
    assert(level + .4 < space(3.5, 3.5, -6), 'a teammate running away cannot cover the same lane')
  }
})

test('a hidden defender cannot pull a supporting midfielder back faster than a visible retreat', () => {
  for (const sign of [1, -1] as const) {
    function run(step: boolean, number = 10) {
      const p = (team: Team, n: number, x: number, y: number) =>
        ({ ...runner(team, n, x * sign, y * sign), facing: sign === 1 ? 0 : Math.PI })
      const self = p(0, number, 5, -5)
      const last = p(1, 1, 44, 7)
      let age = -1
      const decide = squadBrain(0, sign, regulation, possession, new Map(), v => {
        age = v.others.find(o => o.id === last.id)?.age ?? -1
      })()
      function at(tick: number) {
        // The near defender crosses the line of sight to the keeper.
        const seconds = Math.max(0, tick - 40) / TICK_HZ
        const others = [p(0, 7, 8, -12), last, p(1, 4, 29 - (step ? 6 * seconds : 0), 12),
          p(1, 5, 18, seconds ? -1 : -.7)]
        const choice = decide({ tick, self, others, justTouched: false,
          ball: { x: 10 * sign, y: -9 * sign, vx: 0, vy: 0 } })
        return sign * choice.target.x
      }
      for (let t = 0; t < 52; t++) at(t)
      const before = at(52)
      assert.equal(age, .6)
      const after = at(53)
      assert.equal(age, .65)
      return { before, after }
    }
    const hold = run(false)
    assert(hold.before - hold.after < 1, JSON.stringify(hold))
    assert(run(true).after < hold.after - 1, 'respect a defender seen stepping up')
    const striker = run(false, 9)
    assert(striker.after <= 28, 'still respect the second-last defender with a stride to spare')
    assert(striker.before - striker.after < 1, 'the final run and the shape use the same estimate')
  }
})

test('a restricted taker cannot supply possession evidence for either team', () => {
  function position(view: Sight, restrictedPlayer?: string) {
    const decide = squadBrain(0, 1, regulation, intensity, new Map(), undefined, true,
      (support, options) => ({ support, options: { ...options, estimateTouches: false, contest: () => false } }))()
    const sample = (tick: number) => decide({ ...view, tick, restrictedPlayer })
    sample(0)
    return sample(1)
  }
  const us = scene(0, 1, 3), them = scene(0, 3, 1)
  assert.equal(position(us).action, 'support')
  assert.equal(position(us, us.others[0].id).action, 'cover')
  assert.equal(position(them).action, 'cover')
  assert.equal(position(them, them.others[1].id).action, 'support')
  const alone = { ...us, others: [], self: runner(0, 2, -1, 0) }
  const loose = position(alone, alone.self.id)
  assert.equal(loose.action, 'cover')
  assert(Number.isFinite(loose.target.x + loose.target.y))
})
