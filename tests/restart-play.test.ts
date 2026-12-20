import assert from 'node:assert/strict'
import test from 'node:test'
import { regulation } from '../src/eleven/formation.ts'
import { simulate, type MatchState } from '../src/small-match/engine.ts'
import type { Brain, Direction, MatchOptions, Period, Point, Restart, Runner, Team } from '../src/small-match/model.ts'
import { motor, type Legs } from '../src/small-match/movement.ts'
import { waitForRestart } from '../src/small-match/rules/boundary.ts'
import { DT } from '../src/physics/types.ts'
import { OFFSET } from '../src/possession.ts'
import { TICK_HZ } from '../src/types.ts'

// Keep the same motor, plant and physical sweep. Only the input commands
// are fixed. Turn the entire arrangement around for the other half.
type Setup = {
  kind: Restart['kind'], spot: Point, aim: Point, swing: number,
  run?: number, stop?: number, mate?: Point, offside?: boolean, restore?: number
}

function kick(sign: Direction, setup: Setup) {
  const { kind, swing, run = -.48, stop = Infinity, offside = false } = setup
  const rotate = (p: Point) => ({ x: sign * p.x, y: sign * p.y })
  const spot = rotate(setup.spot), aim = rotate(setup.aim)
  const facing = Math.atan2(aim.y - spot.y, aim.x - spot.x)
  const along = (m: number) => ({ x: spot.x + m * Math.cos(facing), y: spot.y + m * Math.sin(facing) })
  const player = (team: Team, number: number, p: Point, facing: number): Runner => ({
    ...p, id: team + '-' + number, team, number, facing, vx: 0, vy: 0, keeper: number === 1
  })
  const taker = player(0, 8, along(-1.5), facing)
  const players = [taker, player(1, 1, rotate({ x: 20, y: -20 }), facing),
    player(1, 4, rotate({ x: 28, y: 22 }), facing)]
  if (setup.mate) players.push(player(0, 7, rotate(setup.mate), facing - Math.PI / 2))
  const zero = { x: 0, y: 0, z: 0 }
  const from: MatchState = {
    seed: 12, tick: 0, players, spent: new Set(), score: [0, 0], ankles: new Map(), eventCount: 0,
    boots: players.map(p => ({ x: p.x + OFFSET * Math.cos(p.facing), y: p.y + OFFSET * Math.sin(p.facing),
      swing: 0, phase: 0, plant: -1 })),
    ball: { position: { ...spot, z: 0 }, velocity: zero, spin: zero },
    restart: { kind, team: 0, taker: taker.id, spot }
  }
  const period: Period = { players, homeDirection: sign, opening: 0, startTick: 0, offside,
    score: [0, 0], pitch: regulation, circle: regulation.circle }
  const brain: Brain = () => ({ self, tick, restart }) => {
    const play = self.id === taker.id && tick < stop * TICK_HZ && (!restart || restart.kind === kind)
    return { action: play ? 'pass' : 'hold', facing: self.facing, target: play ? along(run) : self,
      swing: play ? swing : 0, reason: 'Exercise the restart.' }
  }
  const legs: Legs = new Map()
  const options: MatchOptions = { seed: 12, seconds: 6, period, brains: [brain, brain], motor: () => motor(legs) }
  let saved: { state: MatchState, legs: Legs } | undefined
  const result = simulate(options, { from, before(state) {
    if (state.tick === setup.restore) saved = structuredClone({ state, legs })
  } })
  if (setup.restore) {
    assert(saved)
    const { state, legs: resumed } = saved
    const tail = simulate({ ...options, motor: () => motor(resumed) }, { from: state })
    assert.deepEqual(tail.events, result.events.slice(state.eventCount))
    assert.deepEqual(tail.frames.at(-1), result.frames.at(-1))
  }
  return result
}

test('only eligible direct restarts can score and another player can make an indirect goal legal', () => {
  for (const sign of [1, -1] as const) {
    const spot = { x: 40, y: 0 }, aim = { x: regulation.length / 2, y: 0 }
    const cases: [Restart['kind'], Point, boolean][] = [
      ['indirect', spot, false], ['kick-in', { x: 46, y: 34 }, false],
      ['indirect', { x: -41, y: 0 }, true], ['goal-kick', { x: -49.5, y: 0 }, true],
      ['kick-in', { x: -46, y: 34 }, true]
    ]
    for (const [kind, spot, own] of cases) {
      const { events, frames } = kick(sign, { kind, spot, aim: own ? { x: -aim.x, y: 0 } : aim, swing: 12 })
      assert.equal(events[0].kind, 'strike')
      assert(!events.some(e => e.kind === 'goal'), kind)
      const award = events.find(e => e.kind === 'restart')!
      assert.equal(award.restart, own ? 'corner' : 'goal-kick')
      assert.equal(award.team, 1)
      assert.deepEqual(frames.at(-1)?.score, [0, 0])
    }
    const { events } = kick(sign, { kind: 'indirect', spot, aim, swing: 12, mate: { x: 45, y: .60 } })
    assert(events.some(e => e.kind === 'touch' && e.player === '0-7'))
    assert(events.some(e => e.kind === 'goal' && e.team === 0))
  }
})

test('a kick with continuous contact remains one play until separation, including across a checkpoint', () => {
  for (const sign of [1, -1] as const) {
    const setup: Setup = { kind: 'kickoff', spot: { x: 0, y: 0 }, aim: { x: 10, y: 0 },
      run: 10, swing: 5, restore: 14 }
    const { events } = kick(sign, setup)
    assert.equal(events[0].kind, 'strike')
    const repeated = events.find(e => e.kind === 'touch')!
    assert(sign * repeated.position.x > 2)
    const award = events.find(e => e.kind === 'restart')
    assert.equal(award?.restart, 'indirect')
    assert.equal(award.team, 1)
    assert.deepEqual(award.position, repeated.position)
    const held = kick(sign, { ...setup, swing: 1.6 }).events.filter(e => e.time <= 1.15)
    assert(held.filter(e => e.kind === 'touch').length > 10)
    assert(!held.some(e => e.kind === 'restart'))
  }
})

test('the attacking indirect free kick is brought to the goal area line only for an offence inside it', () => {
  for (const sign of [1, -1] as const) {
    for (const swing of [4, 5]) {
      const { events } = kick(sign, { kind: 'goal-kick', spot: { x: -49.5, y: 0 },
        aim: { x: -42, y: 0 }, swing, run: 10 })
      const infringement = events.find(e => e.kind === 'touch')!
      const award = events.find(e => e.kind === 'restart')
      assert.equal(award?.restart, 'indirect')
      assert.equal(award.team, 1)
      assert.equal(award.position.x, swing === 4 ? -sign * 47 : infringement.position.x)
    }
    const free: Restart = { kind: 'indirect', team: 0, spot: { x: 47 * sign, y: 0 }, taker: '0-8' }
    const keeper: Runner = { id: '1-1', keeper: true, team: 1, number: 1,
      x: sign * 52.5, y: 0, facing: 0, vx: 0, vy: 0 }
    const wait = (p: Runner) => waitForRestart(free, [p], sign, regulation.circle, regulation)
    assert(!wait(keeper))
    assert(wait({ ...keeper, x: sign * 52 }))
    assert(wait({ ...keeper, y: 4 }))
  }
})

test('the post can separate the ball and boot within a single physics step', () => {
  for (const sign of [1, -1] as const) for (const x of [52.325, 52.339]) {
    const { events, frameHits } = kick(sign, { kind: 'indirect',
      spot: { x: -x, y: 3.66 }, aim: { x: -52.5, y: 3.66 }, swing: 10, run: .1, stop: .6 })
    const hit = frameHits?.[0]!
    const back = events.find(e => e.kind === 'touch')!
    assert(events[0].time < hit.time && hit.time < back.time)
    assert.equal(Math.floor(events[0].time / DT), Math.floor(back.time / DT))
    const second = events.find(e => e.kind === 'second-touch')
    if (x === 52.325) assert.equal(second?.time, back.time)
    else assert(second === undefined || second.time > back.time)
  }
})

test('a direct kick-in stays exempt from offside through a loaded contact', () => {
  for (const sign of [1, -1] as const) for (const swing of [1.6, 5]) {
    const { events } = kick(sign, { kind: 'kick-in', spot: { x: 40, y: 34 },
      aim: { x: 40, y: 0 }, swing, run: 10, stop: .45, mate: { x: 40.6, y: 32.5 }, offside: true })
    assert(events.some(e => e.player === '0-7' && e.kind === 'touch'))
    assert(!events.some(e => e.kind === 'offside'))
  }
})
