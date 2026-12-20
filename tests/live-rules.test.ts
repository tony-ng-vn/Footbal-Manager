import assert from 'node:assert/strict'
import test from 'node:test'
import { simulate, type MatchState } from '../src/small-match/engine.ts'
import type { Boot, Brain, Period, Runner, Team } from '../src/small-match/model.ts'
import { drill, request, rolling, runner as athlete } from '../research/contact/drills.ts'
import { regulation } from '../src/eleven/formation.ts'
import { motor } from '../src/small-match/movement.ts'

// Feed a stationary ball to the real sweep. The static motor holds each boot
// still apart from the passer's swing. A blocked lane never reaches the runner.
function pass(direction: 1 | -1, receiver: number, blocked = false) {
  function runner(team: Team, number: number, x: number, y = 0): Runner {
    const facing = number === 8 ? direction : -direction
    return { id: team + '-' + number, number, team, x: x * direction, y,
      keeper: number === 1, facing: facing < 0 ? Math.PI : 0, vx: 0, vy: 0 }
  }
  const players = [runner(0,8,9.4), runner(0,7,receiver), runner(1,4,17,blocked ? 0 : 5), runner(1,1,40)]
  const boots: Boot[] = players.map((p, i) => ({
    x: p.x + .4 * Math.cos(p.facing), y: p.y, swing: i ? 0 : 10, phase: 0, plant: -1
  }))
  const position = { x: 10 * direction, y: 0, z: 0 }, zero = { x: 0, y: 0, z: 0 }
  const from: MatchState = {
    seed: 12, tick: 0, players, spent: new Set(), boots, score: [0,0], ankles: new Map(),
    ball: { position, velocity: zero, spin: zero }, eventCount: 0,
    last: { time: -1, team: 0, kind: 'touch', player: '0-8', position }
  }
  const period: Period = { pitch: regulation, homeDirection: direction, circle: regulation.circle,
    opening: 0, players, startTick: 0, score: [0,0], offside: true }
  const brain: Brain = () => ({ self }) => ({ action: 'pass', facing: self.facing, reason: 'Test the lane.',
    target: self, swing: self.number === 8 ? 10 : 0 })
  return simulate({ seed: 12, seconds: 1, period, brains: [brain,brain], motor: () => () => boots.map(b => ({...b})) }, { from })
}

test('the live whistle follows the active touch, never the first position or a blocked pass', () => {
  for (const sign of [1, -1] as const) {
    const { events } = pass(sign, 18.6)
    const offence = events.find(e => e.kind === 'offside')
    assert(offence && offence.time > .4 && offence.player === '0-7')
    const restart = events.find(e => e.kind === 'restart')
    assert(restart && restart.team === 1 && restart.restart === 'indirect')
    assert.deepEqual(restart.position, offence.position)
    for (const legal of [pass(sign,16), pass(sign,18.6,true)])
      assert(!legal.events.some(e => e.kind === 'offside'))
  }
})

// Vary only the blocking player's start. One clearance is in the same
// 120 Hz step as the shot. The next is in the following step.
function block(x: number, swing: number, onside = false, unopposed = false) {
  const close = x > 47
  const start = close ? 48 : 36
  const players = [
    athlete(start - 1.5, 0),
    athlete(onside ? start - .01 : close ? 48.2 : 41, close ? (onside ? 1.1 : 1.5) : 1.2,
      close ? -Math.PI / 2 : 0, 0, 0, 7),
    athlete(38, 12, 0, 0, 1, 4),
    athlete(x, unopposed ? 5 : close ? -.5282754963 : 0, close ? 2 * Math.PI / 3 : Math.PI, 0, 1, 1),
  ]
  const { options, from } = drill({
    players, ball: rolling(start, 0), seconds: 5, command(p, t) {
      if (p.number === 8) return request({ x: start - .48, y: 0 }, p.facing, swing)
      if (p.number === 7 && !close && t >= 1.25) return request({ x: p.x, y: 0 }, p.facing)
      return request(p, p.facing, p.number === 1 ? 5 : 0)
    }
  })
  options.period = { pitch: regulation, homeDirection: 1, circle: regulation.circle,
    opening: 0, players, startTick: 0, score: [0,0], offside: true }
  return simulate(options, { from }).events
}

test('a powered save preserves the flag on either side of a physics step boundary', () => {
  for (const x of [48.345, 48.355]) {
    assert(block(x, 12, false, true).some(e => e.kind === 'goal'))
    const events = block(x, 12)
    assert(events.some(e => e.kind === 'strike' && e.player === 'away-1'))
    assert(events.some(e => e.kind === 'offside' && e.player === 'home-7'))
    assert(!block(x, 12, true).some(e => e.kind === 'offside'))
  }
})

test('the unopposed rolling path distinguishes a long save from clearing a ball that stops short', () => {
  for (const swing of [7.2, 7.3, 5.3]) {
    const reaches = block(45.61, swing, false, true).some(e => e.kind === 'goal')
    assert.equal(reaches, swing > 6)
    const events = block(45.61, swing)
    assert(events.some(e => e.kind === 'strike' && e.player === 'away-1'))
    assert(events.some(e => e.player === 'home-7'))
    assert.equal(events.some(e => e.kind === 'offside'), reaches, 'swing ' + swing)
  }
})

test('a controlled attempt can glance off the boot without a powered strike', () => {
  function clearance(controlled: boolean, swing: number) {
    // The defender is moving forwards. The ball clips the side of the
    // planted boot. It cannot take the power of the requested swing.
    const back = athlete(0, 0, 0, 1, 1, 4)
    const players = [back, athlete(8, 2, 0, 0, 0, 9)]
    const { options, from } = drill({ players, ball: rolling(.50, .18), seconds: .05,
      command: p => request({ x: p.x + 1, y: p.y }, 0, p.team ? swing : 0) })
    options.period = { pitch: regulation, homeDirection: 1, circle: regulation.circle,
      opening: 0, players, startTick: 0, score: [0,0], offside: true }
    from.offside = { 0: new Set(['home-9']), 1: new Set() }
    if (controlled) from.control = back.id
    options.motor = () => motor(new Map([[back.id, { phase: 0, plant: -1, swing, preparationSteps: 12 }]]))
    const events = simulate(options, { from }).events
    assert.equal(events[0].kind, 'touch')
    assert(!events.some(e => e.kind === 'strike'))
    return from.offside[0].has('home-9')
  }
  assert(clearance(true, 0), 'proximity alone is insufficient')
  assert(clearance(false, 7), 'a deflection while stretching for the ball')
  assert(!clearance(true, 7), 'misplaying a ball under control still counts as playing it')
})
