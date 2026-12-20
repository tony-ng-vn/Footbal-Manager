import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../../../src/types.ts'
import type { Belief, Runner } from '../../../../../src/small-match/model.ts'
import type { minute, Observer } from '../replay.ts'
import { atStrike, compare, privateLane, type Lane } from './lane.ts'

type Timing = ReturnType<typeof minute>['rows'][number]

export type Strike = {
  view: Belief, lane: Lane, revised: number, pressure: number, metres: number,
  end: number, time: number, players: Runner[], estimate: Pick<ReturnType<typeof compare>['estimate'], 'late' | 'combined'>
}

export function record(inspect?: (strike: Strike) => void) {
  const sensors = new Map<string, ReturnType<typeof privateLane>>()
  const requests: { view: Belief, lane: Lane | null }[] = []
  const bodies = new Map<number, Runner[]>()
  const observer: Observer = {
    decision(view, request) {
      const player = view.self.id
      if (!sensors.has(player)) sensors.set(player, privateLane())
      const lane = sensors.get(player)!(view, request)
      if (lane !== undefined) requests.push({ view, lane })
    },
    step(end, players) {
      // The engine sends copies after each inspected motor step.
      bodies.set(end, players)
    },
  }

  function finish(rows: Timing[]) {
    assert.equal(rows.length, requests.length)
    return rows.map(({ player, tick, revised, pressure, metres, contact, requestClean, clean, stop }, i) => {
      const { view, lane } = requests[i]
      assert(view.tick === tick && view.self.id === player)
      const delay = contact ? contact.time - tick / TICK_HZ : null
      const info = { player, tick, revised, metres, pressure, stop, requestClean, clean, delay, lane }
      if (!requestClean || !lane) return { ...info, score: null }
      assert(contact?.stroke?.inspected && contact.stroke.player === player && delay !== null && delay >= 0)
      const { end } = contact.stroke
      const players = bodies.get(end)
      assert(players && players.length === 22)
      const ids = new Set(lane.recent.map(p => p.id))
      const actual = atStrike(players.filter(p => ids.has(p.id)), end, contact.time)
      const scores = compare(lane, revised, delay, actual)
      inspect?.({ view, lane, revised, pressure, metres, end, time: contact.time, players, estimate: scores.estimate })
      return { ...info, score: { ...scores, actual, end } }
    })
  }
  return { observer, finish }
}

export type Reading = ReturnType<ReturnType<typeof record>['finish']>[number]
