import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { forecast, type Forecast } from '../../../../src/pass-forecast.ts'
import { passInput, reflect } from '../../../../src/pass-model.ts'
import { passStart } from '../../../../src/pass-scenarios.ts'
import { likelihood, plan } from '../opponent-history/belief.ts'
import frozen from '../opponent-history/results/frozen.json' with { type: 'json' }
import { roundsPerEpisode } from '../opponent-history/schedule.ts'
import { attempt } from '../ordinary-passes/attempt.ts'
import { series as ordinary } from '../ordinary-passes/series.ts'
import policy from '../results/policy.json' with { type: 'json' }
import { estimate, type Signal } from './observer.ts'

const calibration = likelihood(frozen.counts.motion)
const length = roundsPerEpisode * 2
type Episode = ReturnType<typeof ordinary>[number]
type Played = Pick<ReturnType<typeof attempt>, 'result' | 'before'>

function memory(key: 'mixed' | 'half') {
  const past: Signal[] = []
  return {
    decide(values: number[][]) {
      const probability = estimate(past, calibration)[key]
      return { probability, slot: plan(values, probability) }
    },
    record(cue: Signal) {
      past.push(cue)
      if (past.length > 4) past.shift()
    },
  }
}

function compare(first: number, baseline: Episode) {
  const openings = Array.from({ length }, (_, i) => {
    const world = passStart(first + i)
    const values = forecast(policy as Forecast, reflect(passInput(world)))
    // An exact schedule and start reproduce the same body motion and cue.
    const extra = new Map<string, Played>()
    return { world, values, extra }
  })

  function replay(rows: Episode['intermediate']['persistent']) {
    const mixed = memory('mixed'), half = memory('half')
    return rows.map((row, i) => {
      const { values, world, extra } = openings[i]
      const a = mixed.decide(values), b = half.decide(values)
      // Only the simulator uses this opening's actual defender response.
      const { ticks, before, observedBefore, pBefore, neutral, immediate, wait, forecast } = row
      if (!i) assert(a.slot === neutral[0] && b.slot === neutral[0])
      function play(slot: number): Played {
        if (slot === before[0]) return { result: before, before: observedBefore }
        const key = ticks + '/' + slot
        if (!extra.has(key)) extra.set(key, attempt(world, ticks, slot))
        return extra.get(key)!
      }
      const left = play(a.slot), right = play(b.slot)
      mixed.record(left.before)
      half.record(right.before)
      return { ticks, before, observedBefore, pBefore, neutral, immediate, wait, forecast,
        mixed: left.result, half: right.result, probability: { mixed: a.probability, half: b.probability },
        cue: { mixed: left.before, half: right.before } }
    })
  }

  function group(panel: Episode['intermediate']) {
    return { persistent: replay(panel.persistent), independent: replay(panel.independent),
      switching: replay(panel.switching) }
  }
  return { flip: baseline.flip, intermediate: group(baseline.intermediate), odd: group(baseline.odd) }
}

export function series(first: number, n: number) {
  return ordinary(first, n).map((episode, i) => compare(first + i * length, episode))
}

if (import.meta.main) {
  const { first, n } = JSON.parse(readFileSync(0, 'utf8'))
  console.log(JSON.stringify(series(first, n)))
}
