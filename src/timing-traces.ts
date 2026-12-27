// Offline labels and coaching overlays only. None of these rollouts are
// available to the running policy.
import { compareApproaches, decisionTicks, finishPossession, type Sample, type World } from './possession.ts'
import { passOptions, passStart } from './pass-scenarios.ts'
import { defenseFor, timingInput } from './stopping.ts'
import { TICK_HZ } from './types.ts'

export function outcome({ touches, control }: Sample) {
  const kicked = touches[0]?.player === 'home-8' && touches[0].action === 'pass'
  const received = kicked && control === 'home-7'
  return {
    received, clean: received && !touches.some(t => t.player === 'away-3'),
    intercepted: control === 'away-3', retained: control?.startsWith('home-') ?? false,
    loose: !control, kickTime: kicked ? touches[0].time : null,
  }
}

export function timingOutcomes(start: World, runTicks: number) {
  const { ends } = compareApproaches(start, passOptions(0, runTicks))
  // A terminal tick has no branch, but the payoff table still needs every delay.
  return decisionTicks.map((wait, i) => outcome(ends[i] ?? finishPossession(start, passOptions(wait, runTicks))))
}

export function scanTimings(seed: number, runTicks: number = defenseFor(seed), challenge = false) {
  const start = passStart(seed, false, challenge)
  const x: number[][] = []
  const hold = finishPossession(start, {
    ...passOptions(0, runTicks),
    shouldStart(seen) {
      x.push(timingInput(seen))
      return false
    },
  })
  // A row is useful only if every option shares the same waiting prefix.
  if (x.length !== decisionTicks.length || !x.every(v => v.length === 6 && v.every(Number.isFinite))
      || hold.touches[0]?.time < decisionTicks.at(-1)! / TICK_HZ) {
    throw new Error('Invalid waiting trace for seed ' + seed)
  }
  const outcomes = timingOutcomes(start, runTicks)
  return { x, y: outcomes.map(o => Number(o.received)), outcomes, expired: outcome(hold) }
}
