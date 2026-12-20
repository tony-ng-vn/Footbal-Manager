import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import type { Belief, Intent, MatchEvent, MatchFrame, Team } from '../../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { range } from '../../outlet/outlet.ts'
import { horizon } from '../../../small-match/release/trials.ts'
import { choices, history } from './window.ts'
import { type forecast, score, seconds } from './forecast.ts'

export const duration = 60
const next = seconds * TICK_HZ
const whistles = new Set(['out', 'goal', 'restart', 'offside'])
type Sample = { frame: MatchFrame, events: MatchEvent[] }
type Observe = (view: Belief, plan: Intent) => void
type Row = ReturnType<typeof choices> & {
  tick: number, player: string, rivals: number, long: boolean,
  gap: ReturnType<typeof score> | null
}

export function eligible(view: Belief, plan: Intent, requesting: boolean, swing: number) {
  return !view.restart && !view.recovering && !requesting && !swing && plan.action === 'pass' &&
    plan.swing > 0 && view.tick <= (duration - horizon) * TICK_HZ
}

export function observeMinute(focal: Team, play: (observe?: Observe) => Iterable<Sample>, verify: boolean) {
  const timelines = new Map<string, ReturnType<typeof history>>()
  const requests = new Set<string>()
  const pending: { row: Row, lane: ReturnType<typeof forecast> }[] = []
  const rows: Row[] = []
  const views = new Map<string, { view: Belief, plan: Intent }>()
  const observed = createHash('sha256')
  let ticks = 0
  const collect: Observe = (view, plan) => {
    assert.equal(view.tick, ticks)
    assert(!views.has(view.self.id))
    views.set(view.self.id, { view, plan })
  }

  for (const sample of play(collect)) {
    const { frame, events } = sample
    assert.equal(frame.tick, ticks++)
    assert.equal(views.size, 22)
    assert.equal(frame.players.length, 22)
    if (verify) observed.update(JSON.stringify(sample))
    // A whistle invalidates only the future gap. The choice stays in rows.
    if (frame.restart || events.some(e => whistles.has(e.kind))) pending.length = 0
    while (pending.length && pending[0].row.tick + next === frame.tick) {
      const { row, lane } = pending.shift()!
      row.gap = score(lane, frame.players)
    }
    for (const [i, p] of frame.players.entries()) {
      if (p.team !== focal) continue
      const { view, plan } = views.get(p.id)!
      assert.equal(view.self.team, focal)
      if (verify) assert.deepEqual(plan, frame.intents[i])
      if (!timelines.has(p.id)) timelines.set(p.id, history())
      const offer = eligible(view, plan, requests.has(p.id), frame.boots[i].swing)
      if (plan.swing > 0) requests.add(p.id)
      else requests.delete(p.id)
      const input = timelines.get(p.id)!(view, offer ? plan : undefined)
      if (!input) continue
      assert(offer && view.ball && view.ball.age === 0 && plan.aim)
      const rivals = view.others.filter(q => q.team !== focal).length
      const long = Math.hypot(plan.aim.x - view.ball.x, plan.aim.y - view.ball.y) > range
      const row: Row = { tick: frame.tick, player: p.id, rivals, long, ...choices(input), gap: null }
      if (!row.paired) assert(row.early === row.late && row.still === row.late && row.combined === row.late)
      rows.push(row)
      if (input.lane) pending.push({ row, lane: input.lane })
    }
    views.clear()
  }
  assert.equal(ticks, duration * TICK_HZ + 1)
  assert.equal(timelines.size, 11)
  assert.equal(pending.length, 0)
  let digest
  if (verify) {
    digest = observed.digest('hex')
    const plain = createHash('sha256')
    for (const sample of play()) plain.update(JSON.stringify(sample))
    assert.equal(digest, plain.digest('hex'), 'Observer changed the match')
  }
  return { rows, digest }
}
