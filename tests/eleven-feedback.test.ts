import assert from 'node:assert/strict'
import test from 'node:test'
import { contest, drill, request, rolling, runner } from '../research/contact/drills.ts'
import { TICK_HZ } from '../src/types.ts'
import { OFFSET } from '../src/possession.ts'
import { simulate, stream, type MatchState } from '../src/small-match/engine.ts'
import { contactDistance, type Belief, type Brain, type Runner, type Sight } from '../src/small-match/model.ts'
import { intercept, periodPursuit } from '../src/small-match/player.ts'
import { coupled } from '../src/small-match/rules/compression.ts'
import { regulation } from '../src/eleven/formation.ts'
import { match, reference } from '../src/eleven/match.ts'
import { intensity, possession } from '../src/eleven/coaching.ts'
import { squadBrain, type Tune } from '../src/eleven/decisions.ts'

function liveDrill(players: Runner[], ball: ReturnType<typeof rolling>, seconds: number, sign: 1 | -1,
  active: 'home' | 'away' | 'both' = 'both') {
  const { options, from } = drill({ players, ball, seconds, command(p) {
    if (active !== 'away') throw Error('Expected live decisions')
    return { action: 'cover', target: p, facing: p.facing, swing: 0, reason: 'Hold the lane.' }
  } })
  options.period = { pitch: regulation, homeDirection: sign, circle: regulation.circle,
    players: active === 'home' ? from.players : players, opening: active === 'away' ? 1 : 0, startTick: 0, score: [0, 0] }
  if (active !== 'away') options.brains[0] = squadBrain(0, sign, regulation, possession, new Map())
  if (active !== 'home') options.brains[1] = squadBrain(1, sign, regulation, intensity, new Map())
  return { options, from }
}
test('a rolling ball squeezed between two boots has the same last touch after reordering or changing ends', () => {
  const d = contactDistance + OFFSET
  let touches: (string | undefined)[] | undefined
  for (const direction of [1, -1]) {
    const { from, options } = drill({
      players: [runner(-direction * d, 0, direction > 0 ? 0 : Math.PI, 3.3, 0, 4),
        runner(direction * d, 0, direction > 0 ? Math.PI : 0, 2.1, 1, 5)],
      ball: rolling(0, 0, direction * .6), seconds: .30,
      command: p => request({ x: p.x + p.vx * .25, y: p.y }, p.facing, 0, 'receive'),
    }, 2)
    const first = simulate(options, { from: structuredClone(from) })
    from.players.reverse()
    from.boots.reverse()
    const other = simulate(options, { from })
    assert.equal(new Set(first.events.map(e => e.player)).size, 2)
    const order = first.events.map(e => e.player)
    if (touches) assert.deepEqual(order, touches)
    touches = order
    assert.deepEqual(other.events, first.events)
    assert.deepEqual(other.frames.at(-1)!.ball, first.frames.at(-1)!.ball)
  }
})

test('three simultaneous impulses preserve the solved motion and each boot contribution on reorder', () => {
  const ball = rolling(0, 0, .6, -.3)
  const feet = [[1, 0, 2.7], [-.8, .6, 2.1], [-.6, -.8, 3.3]].map(([x, y, speed], index) =>
    ({ index, strike: false, normal: { x, y, z: 0 }, foot: { x: x * speed, y: y * speed, z: 0 } }))
  const first = coupled(ball, feet)
  assert(first.changes.every(c => Math.hypot(c.change.x, c.change.y) > 0))
  const other = coupled(ball, [...feet].reverse())
  assert.deepEqual(other.ball, first.ball)
  assert.deepEqual(other.changes.reverse(), first.changes)
})

test('both participants feel a simultaneous contact and retain it through a physical checkpoint', () => {
  for (const reverse of [false, true]) {
    const exercise = contest()
    if (reverse) exercise.players.reverse()
    const { options, from } = drill(exercise)
    options.period = { pitch: regulation, homeDirection: 1, circle: regulation.circle, opening: 0,
      players: from.players, startTick: 0, score: [0,0] }
    const messages = new Map<string, boolean>()
    const control = options.brains[0]
    const observe: Brain = () => {
      const decide = control()
      return sight => {
        messages.set(sight.self.id, sight.justTouched)
        return decide(sight)
      }
    }
    options.brains = [observe, observe]
    let saved: MatchState | undefined
    let touching = false
    for (const { events } of stream(options, { from, before(state) {
      if (state.last && state.last.time >= 0 && !saved) saved = structuredClone(state)
    } })) {
      if (events.length < 2) continue
      assert.equal(new Set(events.map(e => e.player)).size, 2)
      assert.deepEqual([...messages.values()], [true, true])
      touching = true
      break
    }
    assert(touching && saved)
    messages.clear()
    stream(options, { from: saved }).next()
    assert.deepEqual([...messages.values()], [true, true])
  }
})

test('an unseen change of the referee restriction cannot change the taker decision', () => {
  const runner = (id: string, x: number, number: number): Runner =>
    ({ id, x, y: 0, number, team: 0, keeper: false, facing: 0, vx: 0, vy: 0 })
  const self = runner('taker', -1, 9)
  function play(restrictedPlayer?: string) {
    let belief!: Belief
    const decide = squadBrain(0, 1, regulation, possession, new Map(), b => { belief = b })()
    const sight: Sight = { tick: 0, ball: { x: 0, y: 0, vx: 0, vy: 0 }, self, others: [],
      justTouched: false, restart: { kind: 'kickoff', team: 0, spot: { x: 0, y: 0 }, taker: self.id } }
    decide(sight)
    const pending = decide({ ...sight, tick: 1, restart: undefined, restrictedPlayer, justTouched: true })
    const first = belief.restrictedPlayer
    // The teammate is now within touching distance and both are in view.
    decide({ ...sight, tick: 2, restart: undefined, others: [{ ...runner('mate', .4, 5), y: .3 }] })
    return { pending, first, after: belief.restrictedPlayer }
  }
  const heard = play('taker')
  assert.deepEqual(play(undefined), heard)
  assert.equal(heard.first, 'taker')
  assert.equal(heard.after, undefined)
})

test('a taker who missed the other touch can feel a legal return after seeing the ball leave', () => {
  for (const keeper of [false, true]) {
    const self = { ...runner(keeper ? -50.1 : -.6, 0, 0, 0, 0, keeper ? 1 : 9), keeper }
    const spot = { x: self.x + .6, y: 0 }
    const restart: Sight['restart'] = { kind: keeper ? 'goal-kick' : 'kickoff', team: 0, taker: self.id, spot }
    let belief!: Belief
    const decide = squadBrain(0, 1, regulation, possession, new Map(), b => { belief = b })()
    function look(tick: number, away: number, justTouched: boolean, start = false) {
      decide({ tick, self, others: [], ball: { ...spot, x: spot.x + away, vx: 0, vy: 0 },
        restart: start ? restart : undefined, justTouched })
      return belief.restrictedPlayer
    }
    look(0, 0, false, true)
    assert.equal(look(1, .4, true), self.id)
    assert.equal(look(5, 2, true), self.id, 'the original sensation persists beyond release')
    assert.equal(look(12, 5, false), self.id)
    assert.equal(look(60, 0, false), self.id, 'time and proximity do not prove another touch')
    assert.equal(look(61, 0, true), undefined)
    look(90, 0, false, true)
    assert.equal(look(91, 0, true), self.id, 'a new restart clears the old evidence')
  }
})

test('tuned attention and observers share a private belief for just one decision', async () => {
  const fixture = reference(47029)
  fixture.halfSeconds = .2
  const expected = [...match(fixture)]
  const seen = new WeakSet<object>()
  let latest: Belief | undefined
  const tune: Tune = (support, options) => ({ support, options: { ...options,
    attention(view, action) {
      latest = view
      for (const item of [view, view.self, view.others, ...view.others]) {
        assert(!seen.has(item))
        seen.add(item)
      }
      return options.attention?.(view, action)
    },
  } })
  const game = match(fixture, { tune: [tune, tune], observe(view) {
    assert.equal(view, latest)
    for (const p of view.others) p.x = Infinity
  } })
  for (const sample of expected) {
    assert.deepEqual(game.next().value, sample)
    await Promise.resolve()
    assert(latest)
    latest.self.x = Infinity
    latest.others.length = 0
  }
})

test('retained observation and intent objects cannot steer the next physics step', () => {
  function replay(mutate: boolean) {
    const samples = []
    let target: {x: number} | undefined
    const game = match(reference(20261220), { seconds: 3, observe(view, intent) {
      if (view.self.id !== 'home-9') return
      target = intent.target
      if (mutate) {
        if (view.ball) view.ball.x += 3
        for (const other of view.others) other.vx += 2
        if (intent.aim) intent.aim.y -= 2
      }
    } })
    for (const { frame, events } of game) {
      // The frame has been handed out but physics has yet to run.
      if (mutate && target) target.x += 1
      samples.push([frame.ball, frame.boots[frame.players.findIndex(p => p.id === 'home-9')], events])
    }
    return samples
  }
  assert.deepEqual(replay(true), replay(false))
})

test('fresh pursuit agrees with independent searches after observers edit their sightings', () => {
  const fixture = reference(4567)
  fixture.teams.reverse()
  fixture.homeDirection = -1
  fixture.halfSeconds = 3
  fixture.teams[0].roster[3].physical = { speed: 7, acceleration: 12 }
  fixture.teams[1].roster[5].physical = { tapered: false }
  const independent: Tune = (support, options) => ({ support, options })
  const expected = match(fixture, { tune: [independent, independent] })
  const actual = match(fixture, { observe(view) {
    if (view.ball) view.ball.vx = -0
    for (const p of view.others) p.x = Infinity
  } })
  for (const sample of expected) assert.deepEqual(actual.next().value, sample)
  assert(actual.next().done)
})

test('a tuned team can retain and edit its own races while the other team shares pursuit', () => {
  const fixture = reference(4567)
  let retained: (() => void) | undefined
  const tune: Tune = (support, options) => ({ options, support(view, race) {
    const p = view.others.find(p => !p.age && p.race)
    if (!retained && p && race && view.ball?.age === 0) {
      const expected = intercept(p, view.ball, fixture.pitch)
      race(p).time = -1
      retained = () => assert.deepEqual(race(p), expected)
      retained()
    }
    return support(view, race)
  } })
  const expected = match(fixture, { seconds: 3 })
  for (const sample of match(fixture, { seconds: 3, tune: [tune, undefined] }))
    assert.deepEqual(sample, expected.next().value)
  assert(retained)
  retained()
})

test('mutable pitch limits and frozen getters keep independent pursuit searches', () => {
  const pitch = { ...regulation }
  assert.equal(periodPursuit(pitch), undefined)
  const dynamic = Object.freeze({ ...pitch, get width() { return pitch.width } })
  assert.equal(periodPursuit(dynamic), undefined)
  assert(periodPursuit(Object.freeze(pitch)))
})

test('two challengers can complete a side-on approach instead of endlessly changing feet', () => {
  for (const side of [1, -1]) {
    const y = side * 30
    const players = [runner(-.5, y + side * .6, Math.atan2(-side * .6, .5), 0, 0, 8),
      runner(.5, y + side * .6, Math.atan2(-side * .6, -.5), 0, 1, 11)]
    if (side < 0) players.reverse()
    const { options, from } = liveDrill(players, rolling(0, y), 3, 1)
    let touched = false
    for (const { events } of stream(options, { from })) {
      if (events.some(e => e.kind === 'touch' || e.kind === 'strike')) { touched = true; break }
    }
    assert(touched, 'both sighted the unguarded ball from one stride away')
  }
})

test('a player near the touchline can plant between two different routes around a stationary ball', () => {
  for (const side of [1, -1]) {
    // Two visible defenders cover the forward and inside carries from different distances.
    const x = -26.27, y = 32.7 * side
    const players = [
      { ...runner(x + .17, y + .75 * side, -1.64 * side, 0, 1, 3), vx: 2.47, vy: -.69 * side },
      runner(x - 2.08, y - 2.59 * side, .9 * side, 0, 0, 2),
      runner(x + 2.16, y - 5.96 * side, 1.9 * side, 0, 0, 7),
    ]
    const { options, from } = liveDrill(players, rolling(x, y), 4, 1, 'away')
    let played = false
    for (const { events } of stream(options, { from })) {
      if (events.some(e => e.kind === 'touch' || e.kind === 'strike')) { played = true; break }
    }
    assert(played, 'the approach should not oscillate forever between two viable touches')
  }
})

test('a runner can finish a change of direction with the forward and return lanes screened', () => {
  for (const side of [1, -1]) {
    // The carrier must choose between going around a standing screen or
    // coming back inside. Neither cut is guaranteed to beat the next defender.
    const x = 33.5, y = 19 * side
    const players = [
      { ...runner(x, y + .85 * side, -1.9 * side, 0, 1, 2), vy: -.7 * side },
      runner(x + 3, y - 3 * side, 2.35 * side, 0, 0, 11),
      runner(x + 6, y + 1.2 * side, -2.94 * side, 0, 0, 3),
      runner(x - 5, y - 2 * side, .6 * side, 0, 0, 10),
    ]
    const { options, from } = liveDrill(players, rolling(x, y), 4, -1, 'away')
    let moved = false
    for (const { frame, events } of stream(options, { from })) {
      if (events.some(e => e.kind === 'strike') || Math.hypot(frame.ball.x - x, frame.ball.y - y) > 1) {
        moved = true
        break
      }
    }
    assert(moved, 'finish a swing or move the ball away from the original spot')
  }
})

test('a known restricted taker is not a threat to control the next touch', () => {
  const decide = squadBrain(1, 1, regulation, intensity, new Map())()
  const taker = { ...runner(-51.4, -.25, 0, 0, 0, 1), keeper: true }
  const self = runner(-48, -.4, Math.PI, 0, 1, 10)
  const ball = { x: -50.85, y: -.45, vx: 0, vy: 0 }
  const view = { self, ball, others: [taker], justTouched: false }
  decide({ ...view, tick: 0, restart: { team: 0, kind: 'goal-kick', spot: ball, taker: taker.id } })
  const chase = decide({ ...view, tick: 1 })
  assert.equal(chase.action, 'chase')
})

test('a player follows a short touch in open space while the striking foot recovers', () => {
  for (const sign of [1, -1] as const) {
    const first = runner(-sign * .9, 0, sign > 0 ? 0 : Math.PI, 1.5)
    const { options, from } = liveDrill([first], rolling(0, 0), 3, sign, 'home')
    let time = -1, following = 0, separate = false, retouched = false
    for (const { frame, events } of stream(options, { from })) {
      if (events.some(e => e.kind === 'strike' && e.action === 'carry')) {
        if (time >= 0 && separate) retouched = true
        time = frame.tick
        separate = false
      }
      const boot = frame.boots[0]
      if (Math.hypot(boot.x - frame.ball.x, boot.y - frame.ball.y) > contactDistance + .1) separate = true
      if (time < 0 || frame.tick - time > 3) continue
      const p = frame.players[0]
      const intent = frame.intents[0]
      if (frame.tick > time && sign * (frame.ball.x - p.x) > .7) {
        assert(sign * (intent.target.x - p.x) > 0, 'step after the rolling ball')
        assert(p.vx * sign > 0, 'avoid stopping after each short touch')
        following++
      }
    }
    assert(following > 0)
    assert(retouched, 'a new strike follows a clear separation between boot and ball')
  }
})

test('the space to reach the next touch changes how firmly a runner pushes the ball', () => {
  for (const sign of [1, -1] as const) {
    function carry(depth: number) {
      const self = runner(-sign * .9, 0, sign > 0 ? 0 : Math.PI, 2)
      const other = runner(sign * depth, sign * .8, sign === 1 ? Math.PI : 0, 0, 1, 7)
      const decide = squadBrain(0, sign, regulation, possession, new Map())()
      return decide({ tick: 0, self, others: [other],
        ball: { x: 0, y: 0, vx: 0, vy: 0 }, justTouched: false })
    }
    const open = carry(20)
    const close = carry(7)
    assert.equal(open.action, 'carry')
    assert.equal(close.action, 'carry')
    assert(open.swing > close.swing, 'keep the ball closer near a challenger')
  }
})

function strikeDrill(sign: 1 | -1, action: string, velocity: number, lane = 0) {
  const x = action === 'shoot' ? 39 : -7
  const players = [runner((x - .98) * sign, 0, sign === 1 ? 0 : Math.PI, 1.65, 0, 8),
    runner(-32 * sign, 29 * sign, 0, 0, 1, 4)]
  if (action === 'pass') players.push(runner((x + 14) * sign, lane * sign, sign === 1 ? Math.PI : 0, 0, 0, 9))
  const { options, from } = drill({ players, seconds: 1, ball: rolling(x * sign, 0, velocity * sign),
    command: p => ({ action: 'support', target: p, facing: p.facing, swing: 0, reason: 'Wait.' }) })
  options.period = { pitch: regulation, homeDirection: sign, circle: regulation.circle,
    players, opening: 0, startTick: 0, score: [0, 0] }
  const live = squadBrain(0, sign, regulation, possession, new Map())
  const wait = options.brains[0]
  options.brains[0] = () => {
    const play = live(), hold = wait()
    return sight => sight.self.number === 8 ? play(sight) : hold(sight)
  }
  return stream(options, { from })
}

test('an angled approach tracks a lateral roll before the foot can start a swing', () => {
  for (const direction of [1, -1] as const) {
    const self = runner(direction * 41, .6, direction === 1 ? 0 : Math.PI)
    const approach = (vy: number) => {
      const decide = squadBrain(0, direction, regulation, possession, new Map())()
      // See the first position without committing to a shot from it.
      // Compare plants after choosing from exactly the same goal angle.
      const read = (tick: number) => decide({ tick, self, others: [], justTouched: false,
        restart: tick === 0 ? { kind: 'indirect', team: 1, taker: 'away-4',
          spot: { x: direction * 42.5, y: -.05 * vy } } : undefined,
        ball: { x: direction * 42.5, y: (tick - 1) * .05 * vy, vx: 0, vy } })
      read(0)
      return read(1)
    }
    const still = approach(0)
    for (const vy of [-1, 1]) {
      const moving = approach(vy)
      assert.deepEqual(moving.aim, still.aim)
      assert.equal(moving.swing, 0)
      assert((moving.target.y - still.target.y) * vy > 0)
    }
  }
})

test('an aligned player can step through a ball rolling away for a pass or a shot', () => {
  for (const sign of [1, -1] as const) for (const action of ['pass', 'shoot']) {
    let struck = false
    for (const { frame, events } of strikeDrill(sign, action, 2.6)) {
      if (!frame.tick) assert.equal(frame.intents[0].action, action)
      if (events.some(e => e.kind === 'strike' && e.player === frame.players[0].id && e.action === action)) struck = true
    }
    assert(struck, 'close the gap before the ball slows to walking pace')
  }
})

test('an angled outlet changes where the player presents the boot behind a visible ball', () => {
  for (const sign of [1, -1] as const) for (const lane of [-1.8, 1.8]) {
    let error: number | undefined
    for (const { frame, events } of strikeDrill(sign, 'pass', 0, lane)) {
      const pass = events.find(e => e.kind === 'strike' && e.action === 'pass')
      if (!pass) continue
      const dx = frame.ball.x - pass.position.x, dy = frame.ball.y - pass.position.y
      // Perpendicular miss projected to the waiting player's distance in metres.
      const receiver = frame.players.find(p => p.number === 9)!
      const x = receiver.x - pass.position.x, y = receiver.y - pass.position.y
      error = Math.abs(dx * y - dy * x) / Math.hypot(dx, dy)
      break
    }
    assert(error !== undefined && error < OFFSET + contactDistance, `missed the stationary outlet line by ${error} m`)
  }
})

test('a keeper can leave a clear miss but still guards a runner, a post or a slowing ball', () => {
  for (const sign of [1, -1] as const) for (const side of [1, -1]) {
    function read(vx: number, vy: number, threat = false) {
      const self = { ...runner(-50.5 * sign, 0, sign > 0 ? 0 : Math.PI, 0, 0, 1), keeper: true }
      const others = [runner((threat ? -47 : -15.5) * sign, side * (threat ? 4 : 12), 0, 0, 1, 9)]
      const decide = squadBrain(0, sign, regulation, possession, new Map())()
      function at(tick: number) {
        const t = tick / TICK_HZ
        const ball = { x: sign * (-40.5 - t * vx), y: side * (2 + vy * t), vx: 0, vy: 0 }
        return decide({ tick, self, others, ball, justTouched: false })
      }
      at(0)
      return at(1)
    }
    const wide = read(10, 2.5)
    assert.equal(wide.action, 'cover')
    assert(Math.abs(wide.target.y) < regulation.goalWidth / 2)
    assert.equal(read(10, 2.5, true).action, 'receive')
    assert.equal(read(10, 1.45).action, 'receive')
    assert.equal(read(4, 1).action, 'receive')
  }
})

test('the keeper covers the observed shot path behind a nearer defender', () => {
  for (const sign of [1, -1] as const) for (const side of [1, -1]) {
    const self = { ...runner(-50.5 * sign, 0, sign > 0 ? 0 : Math.PI, 0, 0, 1), keeper: true }
    const others = [runner(-48.5 * sign, 3 * side, 0, 0, 0, 4)]
    function offer(speed: number) {
      const decide = squadBrain(0, sign, regulation, possession, new Map())()
      function view(tick: number) {
        const ball = { x: sign * (-38.5 - speed * tick / TICK_HZ), y: 2 * side, vx: 0, vy: 0 }
        return decide({ tick, self, others, ball, justTouched: false })
      }
      view(0)
      const move = view(1)
      assert.equal(move.action, 'cover')
      assert(sign * move.target.x < sign * others[0].x)
      if (speed === 12) assert(sign * move.target.x <= sign * self.x, 'let the defender challenge first')
      return side * move.target.y
    }
    assert(offer(12) > 1.75, 'protect the shot lane if the challenge fails')
    assert(offer(2) < 1, 'close the angle if the ball will stop short')
  }
})

test('a player screened by an upright cannot claim an uncontested ball through the post', () => {
  // Cover both a trapped boot and a clear boot with no room to plant.
  for (const sign of [-1, 1] as const) for (const [side, dx, dy] of [[1, .267, .067], [-1, .38, .2]]) {
    const line = -sign * regulation.length / 2, edge = side * regulation.goalWidth / 2
    const ball = rolling(line + sign * dx, edge + side * dy)
    const x = line - sign * .14, y = edge - side * .31
    const back = runner(x, y, Math.atan2(ball.position.y - y, ball.position.x - x), 0, 0, 5)
    const forward = runner(line + sign * 2.9, edge, sign > 0 ? Math.PI : 0, 0, 1, 9)
    const players = [back, runner(-42 * sign, 11 * side, Math.PI, 0, 0, 4), forward]
    const { options, from } = liveDrill(players, ball, 5, sign)
    // A folded boot starts on the same side of the upright as the hip.
    from.ankles.set(0, { x: x - from.boots[0].x, y: y - from.boots[0].y })
    Object.assign(from.boots[0], { x, y })
    let played = false
    for (const { frame, events } of stream(options, { from })) {
      if (!frame.tick) {
        assert.equal(frame.intents[0].swing, 0)
        assert.notEqual(frame.intents[2].action, 'press', 'an unreachable ball is loose')
      }
      if (events.some(e => e.kind === 'strike' || e.kind === 'touch')) { played = true; break }
    }
    assert(played, 'waiting for control on the other side of the post froze play')
  }
})
