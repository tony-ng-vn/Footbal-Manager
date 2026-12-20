// Frozen Experiment 002. Give the reader only the observations the simulator
// supplies while waiting. Do not fold the published 8,000 into new estimates.
import assert from 'node:assert/strict'
import { readPass, type Forecast } from '../../../src/pass-forecast.ts'
import { passOptions, passStart } from '../../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession } from '../../../src/possession.ts'
import { defenseFor, timingInput } from '../../../src/stopping.ts'
import { outcome } from '../../../src/timing-traces.ts'
import policy from '../stopping/results/policy.json' with { type:'json' }
import published from '../stopping/results/confirmation/primary.json' with { type:'json' }

export function forecastOptions(run:number) {
  const reader = readPass(policy as Forecast)
  let opening = -1, selected = -1
  const options = { ...passOptions(0,run), shouldStart(seen: Parameters<typeof timingInput>[0]) {
    const choice = reader.look(timingInput(seen))
    if (choice.index === 0) opening = decisionTicks[choice.start]
    if (choice.go) selected = decisionTicks[choice.index]
    return choice.go
  } }
  return { options, plan:() => ({opening,selected}) }
}

if (import.meta.main) {
  const t = performance.now()
  const counts = { now:0, opening:0, adaptive:0, revised:0, wins:0, losses:0 }
  for (let seed = 200000; seed < 208000; seed++) {
    const world = passStart(seed)
    const run = defenseFor(seed)
    const reader = forecastOptions(run)
    const adaptive = outcome(finishPossession(world,reader.options)).received
    const { opening, selected } = reader.plan()
    assert.ok(opening >= 0 && selected >= 0)
    const fixed = (tick:number) => outcome(finishPossession(world,passOptions(tick,run))).received
    const now = selected === 0 ? adaptive : fixed(0)
    const initial = opening === selected ? adaptive : opening === 0 ? now : fixed(opening)
    counts.now += +now
    counts.opening += +initial
    counts.adaptive += +adaptive
    counts.revised += +(opening !== selected)
    counts.wins += +(adaptive && !initial)
    counts.losses += +(initial && !adaptive)
  }
  assert.deepEqual(counts, { now:published.now.received, opening:published.opening.received,
    adaptive:published.adaptive.received, revised:published.revised, wins:published.vsOpening.wins, losses:published.vsOpening.losses })
  console.log('Exposed 002 replay', counts, 'seconds', (performance.now() - t)/1000)
}
