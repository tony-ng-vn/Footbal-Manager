import { decisionTicks, recordPossession, type Observation } from './possession.ts'
import { choose, forward, reflect, sightInput, type Network } from './pass-model.ts'
import { passOptions, passStart } from './pass-scenarios.ts'
import { rng } from './random.ts'

// The opponent's prior run is sampled separately from the pitch geometry.
// Its remaining duration is never part of the passer's observation.
export const trainingRuns = [0, 4, 8, 12, 16] as const
export function defenseFor(seed: number, runs: readonly number[] = trainingRuns) {
  if (!runs.length) throw new RangeError('Expected at least one possible defender response')
  return runs[Math.floor(rng(seed ^ 0xbf486821)() * runs.length)]
}

export function timingInput(seen: Observation) {
  return reflect(sightInput(seen))
}

export function timingPrediction(model: Network, x: number[], i: number) {
  const last = decisionTicks.length - 1
  return forward(model, [...x, (last-i)/last])
}

export function timingScores(model: Network, x: number[], i: number) {
  return timingPrediction(model, x, i).scores
}

function timingDecision(model: Network, seen: Observation, i: number) {
  const { scores, logits } = timingPrediction(model, timingInput(seen), i)
  return { tick: decisionTicks[i], scores, go: choose(logits) === 0, seen }
}

export function timingTrial(seed: number, model: Network, runTicks = defenseFor(seed), challenge = false, mirror = false) {
  const decisions: ReturnType<typeof timingDecision>[] = []
  let stop: number = decisionTicks.length
  const samples = recordPossession(passStart(seed,mirror,challenge), {
    ...passOptions(0,runTicks),
    shouldStart(seen) {
      const i = decisions.length
      const decision = timingDecision(model, seen, i)
      decisions.push(decision)
      if (decision.go) stop = i
      return decision.go
    },
  })
  return { samples, decisions, runTicks, stop }
}

// Only go or wait affects the possession. After a different choice the
// remaining private sightings no longer describe the same play.
export function rescoreTiming(trial: ReturnType<typeof timingTrial>, model: Network) {
  const decisions = []
  for (const { seen, go } of trial.decisions) {
    const decision = timingDecision(model, seen, decisions.length)
    if (decision.go !== go) return
    decisions.push(decision)
  }
  return { ...trial, decisions }
}
