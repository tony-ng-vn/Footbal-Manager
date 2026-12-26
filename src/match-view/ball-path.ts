import type { Frame } from '../types.ts'
import type { FrameImpact, MatchEvent, Point } from '../small-match/model.ts'

type BallPoint = { time: number, position: Point & { z?: number } }
type Ball = Frame['ball']

// A contact belongs to the first observation that can show its result.
// Keep impacts out of the event indices used by highlights and the scoreboard.
export function ballPath(events: MatchEvent[], hits: FrameImpact[] | undefined, hz: number, first: number,
  frames: { restart?: { kind: string } | string }[]) {
  const resultTick = ({ time }: BallPoint) => Math.min(frames.length - 1, Math.ceil(time * hz - 1e-9) - first)
  const ticks = events.map(resultTick)
  const cuts = new Set<number>()
  const paths: BallPoint[][] = []
  events.forEach((e, i) => {
    if (e.kind === 'restart') cuts.add(ticks[i])
    else if (e.kind !== 'control') (paths[ticks[i]] ??= []).push(e)
  })
  let previous: string | undefined
  for (const [i, { restart }] of frames.entries()) {
    const kind = typeof restart === 'string' ? restart : restart?.kind
    if (kind && kind !== previous) cuts.add(i)
    previous = kind
  }
  if (hits?.length) {
    for (const hit of hits) (paths[resultTick(hit)] ??= []).push(hit)
    paths.forEach(path => path.sort((a, b) => a.time - b.time))
  }

  // Touches and crossings have no height. Interpolate each axis only between
  // points that record it, then hold the last value until a restart placement.
  function sample(tick: number, a: Ball, b: Ball, cut: boolean, ball = { ...a }) {
    const i = Math.floor(tick)
    for (const axis of ['x', 'y', 'z'] as const) {
      let from = a[axis], start = i
      let to: number | undefined, stop = i + 1
      for (const point of paths[i + 1] ?? []) {
        const value = point.position[axis]
        if (value === undefined) continue
        const time = point.time * hz - first
        if (time > tick) {
          to = value
          stop = time
          break
        }
        from = value
        start = time
      }
      to ??= cut ? from : b[axis]
      ball[axis] = from + (tick - start) / (stop - start) * (to - from)
    }
    return ball
  }
  return { ticks, cuts, paths, sample }
}
