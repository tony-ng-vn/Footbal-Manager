import assert from 'node:assert/strict'
import test from 'node:test'
import { formation, regulation } from '../src/eleven/formation.ts'
import { reference } from '../src/eleven/match.ts'
import { drill, rolling } from '../research/contact/drills.ts'
import { squadBrain } from '../src/eleven/decisions.ts'
import { intensity, possession } from '../src/eleven/coaching.ts'
import { stream, type MatchState } from '../src/small-match/engine.ts'
import { attacks, indirect, waitForRestart, retreat } from '../src/small-match/rules/boundary.ts'
import { motor } from '../src/small-match/movement.ts'
import type { Direction, Period, Point, Restart, Runner, Team } from '../src/small-match/model.ts'
import { TICK_HZ } from '../src/types.ts'
import { DT } from '../src/physics/types.ts'
import { OFFSET } from '../src/possession.ts'

function trial(kind: Restart['kind'], sign: Direction, spot: Point, marker: Point) {
  const player = (team: Team, number: number, p: Point): Runner => ({
    id: 'runner' + team, number, team, x: p.x, y: p.y, vx: 0, vy: 0,
    keeper: number === 1, facing: (team === 0) === (sign === 1) ? 0 : Math.PI
  })
  const taker = player(0, 4, { x: spot.x - sign * .96, y: spot.y })
  const rival = player(1, 9, marker)
  const outlet = { ...player(0, 8, { x: spot.x + sign * (kind === 'corner' ? -12 : 12),
    y: spot.y * .4 - 6 }), id: 'outlet' }
  const players = [taker, rival, outlet]
  const zero = { x: 0, y: 0, z: 0 }
  const period: Period = { players, homeDirection: sign, opening: 0, startTick: 0, score: [0, 0],
    pitch: regulation, circle: regulation.circle }
  const from: MatchState = {
    seed: 88, tick: 0, players, spent: new Set(), ankles: new Map(), score: [0, 0], eventCount: 0,
    ball: { position: { ...spot, z: 0 }, velocity: zero, spin: zero },
    boots: players.map(p => ({ x: p.x + OFFSET * Math.cos(p.facing), y: p.y, phase: 0, plant: -1, swing: 0 })),
    restart: { kind, team: 0, spot, taker: taker.id }
  }
  return stream({ seed: 88, seconds: 10, period, motor, brains: [
    squadBrain(0, sign, regulation, possession, new Map()),
    squadBrain(1, sign, regulation, intensity, new Map()),
  ] }, { from })
}

test('both ends require the marker to leave the penalty area before the goal kick', () => {
  for (const sign of [1, -1] as const) {
    const spot = { x: -sign * 49.5, y: 0 }
    let held = 0, taken = false
    for (const { frame, events } of trial('goal-kick', sign, spot, { x: spot.x + sign * .7, y: 0 })) {
      const rival = frame.players[1]
      if (frame.tick === 0) assert(frame.restart?.waiting, 'the opponent starts on top of the ball')
      if (frame.restart?.waiting) {
        held++
        assert.equal(frame.ball.x, spot.x)
        assert.equal(frame.ball.y, spot.y)
        const taker = frame.intents[0]
        assert.equal(taker.swing, 0)
        if (taker.action === 'hold') {
          assert(taker.chosenAt !== undefined && taker.chosenAt <= frame.tick)
          assert(taker.aim, 'a waiting taker must retain the chosen aim')
        }
      }
      const kick = events.find(e => e.kind === 'strike')
      if (kick) {
        assert.equal(kick.player, 'runner0')
        assert(sign * rival.x >= -36 - 6 / TICK_HZ || Math.abs(rival.y) > 20.16)
        taken = true
        break
      }
    }
    assert(held > TICK_HZ)
    assert(taken, 'the opponent must be able to retreat and play must restart')
  }
})

test('opponents leave a corner, touchline restart or indirect kick and a real strike releases play', () => {
  for (const [kind, spot, distance] of [
    ['corner', { x: 52.5, y: 34 }, 10.15],
    ['kick-in', { x: -7, y: -34 }, 2],
    ['indirect', { x: 19, y: 1 }, 9.15],
  ] as const) {
    let released = false
    const marker = { x: spot.x - (kind === 'indirect' ? 3 : 1), y: spot.y + (kind === 'indirect' ? 0 : -.9 * Math.sign(spot.y)) }
    for (const { frame, events } of trial(kind, 1, spot, marker)) {
      const r = frame.restart
      if (!frame.tick) {
        assert(r?.waiting, kind)
        const clear = retreat(r, spot, regulation, 1, .8)!
        assert(Math.abs(clear.x) <= 52.5 && Math.abs(clear.y) <= 34)
        assert(Math.hypot(clear.x - spot.x, clear.y - spot.y) >= distance)
        const defender = { ...frame.players[1], ...clear }
        assert(!waitForRestart(r, [defender], 1, regulation.circle, regulation))
        assert(!waitForRestart(r, [frame.players[0]], 1, regulation.circle, regulation))
      }
      if (events.some(e => e.kind === 'strike')) {
        const p = frame.players[1]
        assert(Math.hypot(p.x - spot.x, p.y - spot.y) >= distance - 6 / TICK_HZ)
        released = true
        break
      }
    }
    assert(released, kind)
  }
})

test('a defensive indirect beside either upright leaves enough room to plant and restart', () => {
  const { seed, teams } = reference(83167)
  const squads = teams.map(t => ({ roles: t.plan.roles, starter: t.starter }))
  for (const home of [1, -1] as const) for (const team of [0, 1] as const) {
    const sign = attacks(team, home)
    const spot = { x: -sign * 52.29, y: (team ? 1 : -1) * 3.71 }
    const period = formation(seed, regulation, [squads[0], squads[1]], home, 1, 0)
    period.offside = true
    const { options, from } = drill({ players: [...period.players], seconds: 10,
      ball: rolling(spot.x, spot.y), command() { throw Error('Expected the team controllers') } }, seed)
    options.period = period
    const brain = (i: Team) => squadBrain(i, home, regulation, teams[i].plan,
      new Map(teams[i].roster.map(p => [p.number, p])))
    options.brains = [brain(0), brain(1)]
    from.last = undefined
    from.pending = indirect(team, spot, regulation, home)
    let released = false
    for (const { frame, events } of stream(options, { from })) {
      if (!frame.tick) assert.equal(frame.restart?.kind, 'indirect')
      if (events.some(e => e.kind === 'strike' && e.team === team)) {
        released = true
        break
      }
    }
    assert(released, 'the taker could not reach the ball beside the post')
    // The attacking team must take an indirect on the goal area line.
    const other = indirect(team ? 0 : 1, spot, regulation, home)
    assert.deepEqual(other.spot, { x: -sign * 47, y: spot.y })
    const outside = { ...spot, y: regulation.goalAreaWidth / 2 + .01 }
    assert.deepEqual(indirect(team, outside, regulation, home).spot, outside)
  }
})

test('tiny changes between two similar exits leave time to prepare a strike', () => {
  for (const sign of [1, -1] as const) {
    const player = (number: number, x: number, y: number): Runner => ({
      id: 'r' + number, number, team: 0, x: sign * x, y: sign * y,
      vx: 0, vy: 0, keeper: number === 1, facing: sign === 1 ? 0 : Math.PI
    })
    const self = player(1, -.93, 0)
    const decide = squadBrain(0, sign, regulation, possession, new Map())()
    const move = motor()
    const ball = { x: 0, y: 0, vx: 0, vy: 0 }
    const restart: Restart = { kind: 'indirect', spot: { x: 0, y: 0 }, team: 0, taker: self.id }
    let prepared = false
    for (let tick = 0; tick < 4 * TICK_HZ; tick++) {
      // Two nearly square outlets shift their weight by six centimetres.
      const change = .06 * Math.sin(2 * Math.PI * tick / (.7 * TICK_HZ))
      const others = [player(2, 8 + change, 5), player(3, 8 - change, -5)]
      const intent = decide({ tick, self, others, ball, restart, justTouched: false })
      if (intent.swing > 0) { prepared = true; break }
      for (let i = 0; i < Math.round(1 / (TICK_HZ * DT)); i++) move([self], [intent], regulation)
    }
    assert(prepared, 'constant reselection left the taker shuffling across the stationary ball')
  }
})
