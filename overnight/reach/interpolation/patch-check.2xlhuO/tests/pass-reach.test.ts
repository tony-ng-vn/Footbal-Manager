import assert from 'node:assert/strict'
import test from 'node:test'
import { regulation } from '../src/eleven/formation.ts'
import { sideline } from '../src/eleven/match.ts'
import { impact } from '../src/physics/strike.ts'
import { DT } from '../src/physics/types.ts'
import { runner, rolling } from '../research/contact/drills.ts'
import { arrival, danger, meetingPoint, passSwing, passTime } from '../src/small-match/perception/reach.ts'
import { makeBrain } from '../src/small-match/player.ts'
import { advance } from '../src/small-match/turf.ts'

test('a dry square strike can reach shorter marks but stops before a long target', () => {
  for (const swing of [2.7, passSwing(7), 8.735, passSwing(40)]) {
    const ball = rolling(0, 0)
    assert(impact(ball, { x: swing, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }))
    const path = [0]
    while (ball.velocity.x > 0 && path.length <= 20 / DT) {
      advance(ball, { surface: 'dry', wind: { x: 0, y: 0, z: 0 } })
      path.push(ball.position.x)
    }
    assert.equal(ball.velocity.x, 0)
    const stop = path.at(-1)!
    for (const metres of [0, stop / 2, stop - .001, stop + .000001, 30, 37, 40]) {
      const tick = path.findIndex(x => x >= metres)
      const estimate = passTime(metres, swing)
      if (tick < 0) assert.equal(estimate, undefined)
      else assert(estimate !== undefined && Math.abs(estimate - tick * DT) <= .25)
    }
  }
})

test('an invalid swing or distance cannot become a timed option', () => {
  for (const swing of [0, -1, NaN, Infinity, 13]) {
    assert.equal(passTime(5, swing), undefined)
    assert.equal(meetingPoint({ x: 0, y: 0 }, { x: 5, y: 0 }, swing, runner(5, 0)), undefined)
  }
  for (const metres of [-1, NaN, Infinity]) assert.equal(passTime(metres, 11), undefined)
})

test('a teammate can come short of an unreachable aim, but cannot meet beyond the stop', () => {
  const from = { x: 0, y: 0 }
  for (const sign of [1, -1]) {
    for (const metres of [40, 70]) {
      const mate = runner(sign * metres, 0)
      const point = meetingPoint(from, mate, 11, mate)
      assert(point && point.x * sign > 0 && point.x * sign < 38)
      const time = passTime(Math.abs(point.x), 11)
      assert(time !== undefined && arrival(mate, point) + .2 <= time)
    }
    const far = runner(sign * 90, 0)
    assert.equal(meetingPoint(from, far, 11, far), undefined)
    const risk = (x: number, y: number, vy = 0) =>
      danger([{ ...runner(sign * x, y), vy, age: 0 }], from, far, 7, 11)
    assert(risk(10, 5, -5) > .5)
    assert(risk(10, 5, 5) < .5)
    assert.equal(risk(38, 0), 1, 'a defender beyond the stop can still step back')
    assert.equal(risk(90, 0), 0)
  }
})

test('the last moving part of a diagonal pass is available only to a runner who can get there', () => {
  const from = { x: -44, y: -20 }, aim = { x: 22, y: 29.5 }
  const meet = (speed: number) => meetingPoint(from, aim, 11,
    { ...runner(aim.x, aim.y), vx: .8 * speed, vy: .6 * speed })
  const point = meet(-6)
  assert(point)
  const distance = Math.hypot(point.x - from.x, point.y - from.y)
  assert(distance > 37 && passTime(distance, 11) !== undefined)
  assert.equal(meet(6), undefined)
})

test('a timed pass is priced only at an attainable meeting, with finite seconds', () => {
  const ball = { x: -45, y: 0, vx: 0, vy: 0 }
  const self = runner(-46, 0)
  function score(metres: number) {
    const meetings: number[] = []
    const decide = makeBrain(() => { throw new Error('Expected the taker to choose') }, {
      pitch: regulation, timedRoutes: true,
      value(_, option, facts) {
        assert(Number.isFinite(facts.seconds))
        if (option.action === 'pass') {
          const distance = facts.arrival.x - ball.x
          assert.equal(facts.seconds, passTime(distance, option.swing))
          meetings.push(distance)
        }
        return facts.base
      }
    })()
    decide({ tick: 0, self, ball, others: [runner(ball.x + metres, 0, 0, 0, 0, 9)],
      justTouched: false, restart: { team: 0, taker: self.id, kind: 'indirect', spot: ball } })
    return meetings
  }
  const short = score(40)
  assert(short.length === 1 && short[0] < 38)
  assert.deepEqual(score(90), [])
})

test('a run into the space behind the line requires the pass to reach that space', () => {
  for (const sign of [1, -1] as const) {
    const point = (x: number) => -sign * x
    const threat = (x: number) => sideline({
      tick: 0, ball: rolling(point(x), 18),
      players: [runner(point(48), -32, 0, 0, 0, 1), runner(point(23), -32, 0, 0, 0, 2),
        runner(point(x), 18, 0, 0, 1, 8), runner(point(22), 18, sign === 1 ? Math.PI : 0, 4, 1, 9)]
    }, 0, sign, regulation, true).behind
    assert.equal(threat(8), 1)
    assert.equal(threat(-13), 0)
  }
})
