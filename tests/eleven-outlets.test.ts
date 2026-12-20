import assert from 'node:assert/strict'
import test from 'node:test'
import { TICK_HZ } from '../src/types.ts'
import { possession } from '../src/eleven/coaching.ts'
import { squadBrain } from '../src/eleven/decisions.ts'
import { regulation } from '../src/eleven/formation.ts'
import type { Direction, Restart, Runner, Team } from '../src/small-match/model.ts'

function runner(team: Team, number: number, x: number, y: number, sign: Direction = 1): Runner {
  return { id: team + '-' + number, team, number, keeper: number === 1, x: x*sign, y: y*sign,
    vx: 0, vy: 0, facing: sign === 1 ? 0 : Math.PI }
}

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
