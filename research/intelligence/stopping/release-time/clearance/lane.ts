import assert from 'node:assert/strict'
import type { Belief, Intent, Runner } from '../../../../../src/small-match/model.ts'
import { epsilon } from '../../../../small-match/evaluation/events.ts'
import { projectLane, score, seconds } from '../../motion-window/forecast.ts'
import { pairedMotion } from '../../motion-window/window.ts'
import { secondsAt } from '../timing.ts'

const point = ({ x, y }: { x: number, y: number }) => ({ x, y })
const record = ({ id, x, y, vx, vy }: Runner) => ({ id, x, y, vx, vy })

export function privateLane() {
  const watch = pairedMotion()
  return (view: Belief, request?: Intent) => {
    const motion = watch(view, !!request)
    if (!request) return
    assert(motion && view.ball?.age === 0 && request.aim && request.action === 'pass')
    const { matched, early } = motion
    if (!matched.length) return null
    return { from: point(view.ball), to: point(request.aim),
      recent: matched.map(i => record(view.others[i])), older: matched.map(i => record(early[i])) }
  }
}

export type Lane = NonNullable<ReturnType<ReturnType<typeof privateLane>>>

// Use the same constant velocity within the step as the offside check.
// In particular, keep a boundary contact in its recorded swing step.
export function atStrike(players: Runner[], end: number, time: number) {
  const start = secondsAt(end - 1), finish = secondsAt(end)
  assert(time >= start - epsilon && time <= finish + epsilon)
  const back = Math.min(finish - start, Math.max(0, finish - time))
  return players.map(p => ({ id: p.id, x: p.x - p.vx * back, y: p.y - p.vy * back }))
}

export function compare({ from, to, recent, older }: Lane, revised: number, delay: number,
    actual: ReturnType<typeof atStrike>) {
  function predict(horizon: number) {
    const { prediction, points } = projectLane(from, to, recent, older, horizon)
    return { ...score(prediction, actual), points }
  }
  return { estimate: predict(revised), fixed: predict(seconds), hindsight: predict(delay) }
}
