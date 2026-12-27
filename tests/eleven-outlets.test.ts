import assert from 'node:assert/strict'
import test from 'node:test'
import { TICK_HZ } from '../src/types.ts'
import { readLine } from '../src/small-match/perception/line.ts'
import { projectRun } from '../src/small-match/perception/sight.ts'
import { outfield, running } from '../src/small-match/model.ts'
import { makeBrain, periodPursuit } from '../src/small-match/player.ts'
import { possession } from '../src/eleven/coaching.ts'
import { periodDefaults, squadBrain, squadPolicy, type Tune } from '../src/eleven/decisions.ts'
import { regulation } from '../src/eleven/formation.ts'
import type { Direction, Restart, Runner, Team } from '../src/small-match/model.ts'

function runner(team: Team, number: number, x: number, y: number, sign: Direction = 1): Runner {
  return { id: team + '-' + number, team, number, keeper: number === 1, x: x*sign, y: y*sign,
    vx: 0, vy: 0, facing: sign === 1 ? 0 : Math.PI }
}

test('a carry tied with a pass at the first step of the next observation still wins', () => {
  // Both strike at 0.05 s. Moving direct by epsilon changes the pass score by one rounding unit.
  const self = { ...runner(0, 8, -.6, 0), physical: { ...outfield, swingAcceleration: 1200 } }
  const sight = { tick: 0, self, others: [runner(0, 9, 2.25, 0)], justTouched: false,
    ball: { x: 0, y: 0, vx: 0, vy: 0 } }
  const tie = .09671402458551359
  for (const direct of [tie - Number.EPSILON, tie, tie + Number.EPSILON]) {
    const plan = { ...possession, direct }
    const full = squadBrain(0, 1, regulation, plan, new Map())()(sight)
    const bounded = squadBrain(0, 1, regulation, plan, new Map(), undefined, true, undefined, periodDefaults(regulation))()(sight)
    assert.equal(full.action, direct < tie ? 'pass' : 'carry')
    assert.deepEqual(bounded, full)
  }
})

test('a tuned or replaced scorer still sees every candidate in order even with shared pursuit', () => {
  const self = runner(0, 8, 41.4, 0)
  const sight = { tick: 0, self, others: [runner(0, 9, 50, 0)], justTouched: false,
    ownBoot: { x: 41.8, y: 0, phase: 0, plant: -1 as const, swing: 12, preparationSteps: 30 },
    ball: { x: 42, y: 0, vx: 0, vy: 0 } }
  for (const tuned of [true, false]) {
    const calls: string[] = []
    const tune: Tune = (support, options) => periodPursuit(regulation)!(support, options)
    const { support, options } = squadPolicy(0, 1, regulation, possession, new Map(), undefined, true,
      tuned ? tune : undefined, periodDefaults(regulation))(8, 0)
    const decide = makeBrain(support, options)()
    const original = options.value!
    let reads = 0
    const score: typeof original = (view, kick, facts) => {
      calls.push(kick.action)
      return kick.action === 'pass' ? 100 : original(view, kick, facts)
    }
    Object.defineProperty(options, 'value', { get() { reads++; return score } })
    assert.equal(decide(sight).action, 'pass')
    assert.deepEqual(calls.slice(0, 8), [...Array(6).fill('carry'), 'pass', 'shoot'])
    assert.equal(reads, calls.length)
  }
})

test('passing choices use the observed offside line and the restart exemption in both directions', () => {
  for (const sign of [1, -1] as const) {
    const player = (team: Team, n: number, x: number, y: number) => runner(team,n,x,y,sign)
    const self = player(0,6,-1,0), ball = { x: 0, y: 0, vx: 0, vy: 0 }
    function choose(line: number, kind: Restart['kind'], offside = true) {
      const decide = squadBrain(0, sign, regulation, possession, new Map(), undefined, offside)()
      const others = [player(0,8,19,1), player(0,7,6,9),
        player(1,1,42,0), player(1,4,10,8), player(1,5,line,-7)]
      const m = decide({ tick: 0, self, others, ball, justTouched: false,
        restart: { spot: ball, team: 0, kind, taker: self.id } })
      return m.aim!.x * sign
    }
    const clear = choose(24, 'indirect')
    assert.equal(clear, 19)
    assert.notEqual(choose(12, 'indirect'), clear)
    assert.equal(choose(12, 'indirect', false), clear)
    assert.equal(choose(12, 'kick-in'), clear)
    assert.equal(choose(12, 'goal-kick'), clear)
  }
})

test('the line uses the last sighting before allowing for a hidden opponent changing direction', () => {
  for (const sign of [1, -1] as const) {
    const self = runner(0, 6, 0, 5, sign)
    const ball = { x: 1, y: 0, vx: 0, vy: 0, age: 0 }
    const recent = [runner(1, 1, 42, -2, sign), runner(1, 4, 16, 9, sign)].map(p => ({ ...p, age: 0 }))
    const age = .75
    const seen = { ...runner(1, 5, 27, 7, sign), vx: sign * 4 }
    const hidden = { ...projectRun(seen, age), age }
    const view = { tick: 20, self, ball, justTouched: false, others: [...recent, hidden] }
    assert.equal(readLine(view, sign), 27 - running.speed * age)
    assert.equal(readLine({ ...view, others: recent }, sign), 16)
    assert.equal(readLine({ ...view, others: [recent[0], hidden] }, sign), undefined)
  }
})

test('a marked central route can make a wide exit worthwhile when the passer is pressed', () => {
  for (const sign of [1, -1] as const) {
    const p = (team: Team, n: number, x: number, y: number) => runner(team, n, x, y, sign)
    const self = p(0,6,-1,0), ball = { x: 0, y: 0, vx: 0, vy: 0 }
    function choose(blocked: boolean, wide: boolean) {
      const decide = squadBrain(0, sign, regulation, possession, new Map())()
      const others = [p(0,8,13,1), p(1,1,42,0), p(1,5,22,-1), p(1,9,1.5,-1.5),
        blocked ? p(1,4,8,1) : p(1,4,24,4)]
      if (wide) others.push(p(0,7,7,20))
      const m = decide({ tick: 0, self, others, ball, justTouched: false })
      return { x: sign * m.aim!.x, y: sign * m.aim!.y }
    }
    assert.deepEqual(choose(false, true), { x: 13, y: 1 })
    assert.deepEqual(choose(true, true), { x: 7, y: 20 })
    assert.notDeepEqual(choose(true, false), { x: 7, y: 20 })
  }
})

// Two sightings establish the direction of travel before the passer commits.
function againstRunner(sign: Direction, mate: [number, number], rival: [number, number], vx: number, vy: number, gap = 1) {
  const p = (team: Team, n: number, x: number, y: number) => runner(team, n, x, y, sign)
  const self = p(0, 6, -gap, 0), ball = { x: 0, y: 0, vx: 0, vy: 0 }
  const decide = squadBrain(0, sign, regulation, possession, new Map())()
  function sight(tick: number) {
    const t = (tick - 1) / TICK_HZ
    return { tick, self, ball, justTouched: false, others: [
      p(0, 8, ...mate), p(1, 1, 42, 4), p(1, 4, rival[0] + t * vx, rival[1] + t * vy), p(1, 5, 27, -1)
    ] }
  }
  decide({ ...sight(0), restart: { kind: 'indirect', team: 1, taker: '1-5', spot: ball } })
  const aim = decide(sight(1)).aim!
  return { x: sign * aim.x, y: sign * aim.y }
}

test('a defender can arrive from five metres away when already closing the passing lane', () => {
  for (const sign of [1, -1] as const) {
    const choose = (speed: number) => againstRunner(sign, [16, 0], [10, 5], 0, speed)
    assert.equal(choose(5).x, 16)
    assert.notEqual(choose(-5).x, 16)
  }
})

test('the passer allows for a defender stepping across while the boot is being prepared', () => {
  for (const sign of [1, -1] as const) {
    const choose = (speed: number) => againstRunner(sign, [16, 0], [5, 4], 0, speed, 1.5)
    assert.equal(choose(5).x, 16, 'running out of the lane')
    assert.notEqual(choose(-5).x, 16, 'arrives before a firm ball can get through')
  }
})

test('a sprinting challenger can close a carry before reaching the ball', () => {
  for (const sign of [1, -1] as const) {
    const choose = (speed: number) => againstRunner(sign, [4, 11], [7, -.7], speed, 0)
    assert.equal(Math.abs(choose(5).y), 0, 'carry straight into vacated space')
    assert(choose(-5).y > 0, 'avoid a straight touch into the challenge')
  }
})

test('a closer striker can use more of the far corner against an off-centre keeper', () => {
  for (const sign of [1, -1] as const) for (const side of [-1, 1]) {
    function choose(depth: number) {
      const line = regulation.length / 2
      const self = runner(0, 9, line - depth - .85, 0, sign)
      const keeper = runner(1, 1, line - 1.8, side * .65, sign)
      const ball = { x: sign * (line - depth), y: 0, vx: 0, vy: 0 }
      const decide = squadBrain(0, sign, regulation, possession, new Map())()
      const m = decide({ tick: 0, self, others: [keeper], ball, justTouched: false })
      assert.equal(m.aim!.x, sign * line)
      return -sign * side * m.aim!.y
    }
    const near = choose(7), far = choose(12)
    assert(near < regulation.goalWidth / 2)
    assert(near > far && far > 0)
  }
})

test('a receiver can glance inside during a pass and still has to see through a clear lane', () => {
  for (const sign of [1, -1] as const) {
    function receive(blocked: boolean, ticks: number) {
      const self = runner(0, 6, 0, 10, sign)
      self.facing = sign > 0 ? Math.PI : 0
      const forward = runner(0, 8, 8, 4, sign)
      const others = blocked ? [forward, runner(1, 3, 4, 7, sign)] : [forward]
      const views: { gaze: number, seen?: number }[] = []
      const decide = squadBrain(0, sign, regulation, possession, new Map(), view => {
        assert.equal(view.ball?.age, 0, 'the pass stays in sight')
        views.push({ gaze: view.gaze!, seen: view.others.find(p => p.id === forward.id)?.age })
      })()
      // The sensor infers velocity from positions. Vary time to prepare
      // while keeping the last few metres of the delivery identical.
      for (let tick = 0; tick <= ticks; tick++) {
        const ball = { x: -sign * (.7 + (ticks - tick) * 9 / TICK_HZ), y: 10 * sign, vx: 0, vy: 0 }
        decide({ tick, self, ball, others, justTouched: false })
      }
      return views
    }
    const calm = receive(false, 18)
    assert.equal(calm[0].seen, undefined)
    assert(calm.some(v => v.seen === 0), 'check behind before receiving')
    assert(calm.at(-1)!.seen! <= .5, 'keep a recent track when facing the ball again')
    assert(Math.cos(calm.at(-1)!.gaze - calm[0].gaze) > .95)
    assert(receive(true, 18).every(v => v.seen === undefined), 'a player in the way blocks the glance')
    assert(receive(false, 4).every(v => v.seen === undefined), 'no time to look round')
  }
})

test('a carrier can look infield after a touch without losing the ball or seeing through a marker', () => {
  for (const sign of [1, -1] as const) {
    function play(touched: boolean, blocked: boolean) {
      const self = runner(0, 7, 0, 27, sign)
      const outlet = runner(0, 8, -8, 19, sign)
      const others = blocked ? [outlet, runner(1, 2, -4, 23, sign)] : [outlet]
      const sightings: boolean[] = []
      const decide = squadBrain(0, sign, regulation, possession, new Map(), view => {
        assert.equal(view.ball?.age, 0)
        sightings.push(view.others.some(p => p.id === outlet.id && p.age === 0))
      })()
      for (let tick = 0; tick <= 4; tick++) {
        const ball = { x: sign * (.72 + 3 * tick / TICK_HZ), y: 27 * sign, vx: 0, vy: 0 }
        decide({ tick, self, ball, others, justTouched: tick > 0 && touched })
      }
      return sightings
    }
    const check = play(true, false)
    assert(!check[0] && !check[1], 'the runner starts outside the field of view')
    assert(check.includes(true), 'check for a trailing option after playing the ball')
    assert(!play(false, false).includes(true), 'stay focused on a loose ball')
    assert(!play(true, true).includes(true), 'a screen still hides the passing option')
  }
})

test('a clear cutback can open a better angle than another touch along the goal line', () => {
  for (const sign of [1, -1] as const) {
    function considersPass(x: number, blocked = false) {
      const p = (team: Team, n: number, x: number, y: number) => runner(team, n, x, y, sign)
      const facing = .7
      const self = p(0, 3, x - .9 * Math.cos(facing), -17 - .9 * Math.sin(facing))
      self.facing += facing
      const ball = { x: x * sign, y: -17 * sign, vx: 0, vy: 0 }
      const mate = p(0, 11, x - 4, -7)
      const others = [mate, p(1, 1, 50, 0), p(1, 4, 49, 6)]
      if (blocked) others.push(p(1, 5, x - 1.4, -12.1))
      const decide = squadBrain(0, sign, regulation, possession, new Map())()
      const { aim } = decide({ tick: 0, self, others, ball, justTouched: false })
      return aim?.x === mate.x && aim.y === mate.y
    }
    assert(considersPass(48))
    assert(!considersPass(48, true), 'a defender can close the return lane')
    assert(!considersPass(10), 'the same pass in midfield loses ground with no shooting angle nearby')
  }
})

test('an incoming pass leaves more room to settle when the observed challenger is late', () => {
  for (const sign of [1, -1] as const) {
    function approach(y?: number) {
      const self = runner(0, 7, 0, 0, sign)
      self.facing += Math.PI
      const others = y === undefined ? [] : [runner(1, 4, -1.5, y, sign)]
      const read = squadBrain(0, sign, regulation, possession, new Map())()
      const see = (tick: number) => read({ tick, self, others, justTouched: false,
        ball: { x: sign * (-8.45 + tick * .45), y: 0, vx: 0, vy: 0 } })
      see(0)
      const choice = see(1)
      assert.equal(choice.action, 'receive')
      assert.equal(choice.swing, 0)
      return sign * choice.target.x
    }
    const close = approach(1.6)
    assert(approach(8) > close)
    assert.equal(approach(), close, 'missing evidence does not buy time')
  }
})
