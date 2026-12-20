import assert from 'node:assert/strict'
import type { Belief, Point, Runner } from '../../../../../src/small-match/model.ts'
import type { Bid } from '../values/measure.ts'
import type { Rival } from './tracks.ts'

type Player = Belief['others'][number]
export type Forecast = {
  roll(ball: NonNullable<Belief['ball']>, seconds: number): Point
  projectRun(p: Player, seconds: number, age: number): Player
  meetingPoint(from: Point, to: Point, swing: number, runner: Runner): Point
  danger(rivals: Player[], from: Point, to: Point, pace: number, swing: number): number
}

// The archived chooser first moves each defender up to the expected
// release, then discounts the threat of someone last seen a while ago.
export function trace(tools: Forecast, { ball, self, others }: Belief, rivals: Rival[],
    { kick, delay, risk }: Bid, laterAge: boolean) {
  assert(ball && kick.action === 'carry' && kick.swing > 0)
  const start = delay ? tools.roll(ball, delay) : ball
  const end = tools.meetingPoint(start, kick.aim, kick.swing, self)
  const selected = new Map(rivals.map(r => [r.id, r]))
  function age(p: Player, side: 'early' | 'late') {
    const r = selected.get(p.id)
    return r?.early && r.late ? r[side]!.age : p.age
  }
  function project(side: 'early' | 'late') {
    const defenders = others.filter(p => p.team !== self.team)
      .map(p => tools.projectRun(p, delay, age(p, side)))
    const positions = defenders.filter(p => selected.has(p.id)).map(({ id, x, y }) => ({ id, x, y }))
    function cost(weight: 'early' | 'late') {
      const opponents = defenders.map(p => ({ ...p, age: age(p, weight) }))
      const danger = (players: Player[]) => tools.danger(players, start, end, 3, kick.swing)
      const value = danger(opponents)
      const each = opponents.map(p => danger([p]))
      assert.equal(value, Math.max(0, ...each))
      const leaders = opponents.filter((_, i) => value > 0 && each[i] === value).map(p => p.id)
      return { value, leaders }
    }
    const a = cost('early'), b = cost('late')
    return { positions, early: a.value, late: b.value, leaders: { early: a.leaders, late: b.leaders } }
  }
  const early = project('early'), late = project('late')
  assert.equal(laterAge ? late.late : early.early, risk)
  return { start, end, delay, early, late }
}
