import assert from 'node:assert/strict'
import test from 'node:test'
import { simulate, type MatchState } from '../src/small-match/engine.ts'
import type { Boot, Brain, Period, Runner, Team } from '../src/small-match/model.ts'
import { regulation } from '../src/eleven/formation.ts'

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
