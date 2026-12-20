import assert from 'node:assert/strict'
import test from 'node:test'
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
