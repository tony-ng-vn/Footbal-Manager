import { TICK_HZ } from '../../src/types.ts'
import type { CoachView } from '../../src/eleven/coaching.ts'
import type { MatchFrame, Runner } from '../../src/small-match/model.ts'
import { distance } from '../../src/small-match/model.ts'
import { passDanger, passSwing } from '../../src/small-match/perception/reach.ts'
import { offsideBounds } from '../../src/small-match/rules/offside.ts'

type PublicFrame = Pick<MatchFrame, 'ball' | 'control'> & { players: Runner[] }
export type Reading = CoachView & {
  control?: number, outlets: number | null, x: number, breach: boolean
}

// Match frames are sampled before the next physical interval. Ignore intents,
// decision metadata and player beliefs. The reference home side attacks +x.
export function observe(view: CoachView, { players, ball, control }: PublicFrame): Reading {
  const holder = players.find(p => p.id === control)
  const opponents = players.filter(p => p.team === 1)
  const { line } = offsideBounds({ players, player: opponents[0], ball, direction: -1 })
  const breach = holder?.team === 1 && -ball.x > line
  let outlets = null
  if (view.possession === 'us' && view.progress < 0) {
    const us = players.filter(p => p.team === 0)
    const carrier = us.reduce((a, b) => distance(ball, a) <= distance(ball, b) ? a : b)
    const { limit } = offsideBounds({ players, player: carrier, ball, direction: 1 })
    const rivals = opponents.map(p => ({ ...p, age: 0 }))
    outlets = us.filter(p => {
      const length = distance(ball, p)
      return p !== carrier && p.x <= limit && length >= 2 && length <= 18 &&
        passDanger(rivals, ball, p, passSwing(length)) < .5
    }).length
  }
  return { ...view, control: holder?.team, outlets, x: ball.x, breach }
}

export type Signals = { shortOptions: number | null, escapeRate: number | null, breaches: number }

export function signals(history: Reading[]): Signals {
  const tick = history.at(-1)!.tick
  let last: Reading | undefined, start: Reading | undefined
  let attempts = 0, success = 0, breaches = 0, shortOptions = null
  for (const r of history) {
    if (r.tick <= tick - 90 * TICK_HZ) continue
    if (last && r.tick !== last.tick + TICK_HZ) {
      // The sideline skips stoppages. Censor unfinished episodes across gaps.
      last = start = undefined
      shortOptions = null
    }
    if (r.breach && !last?.breach) breaches++
    if (r.outlets !== null && tick - r.tick <= 15 * TICK_HZ) shortOptions = r.outlets
    const crowded = r.possession === 'us' && r.progress < 0 && r.pressure >= 2
    if (start) {
      const escaped = r.control === 0 && r.pressure < 2 && r.x >= start.x + 5
      if (escaped || r.control === 1 || r.tick - start.tick >= 8 * TICK_HZ) {
        attempts++
        if (escaped) success++
        start = undefined
      }
    }
    if (!start && crowded && !(last?.possession === 'us' && last.progress < 0 && last.pressure >= 2)) start = r
    last = r
  }
  return { shortOptions, escapeRate: attempts ? success / attempts : null, breaches }
}
