import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { frozenOpening, type Forecast } from '../../../../src/pass-forecast.ts'
import { passInput, reflect } from '../../../../src/pass-model.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { recordPossession, type World } from '../../../../src/possession.ts'
import { timingInput } from '../../../../src/stopping.ts'
import { belief, likelihood, plan } from '../opponent-history/belief.ts'
import frozen from '../opponent-history/results/frozen.json' with { type: 'json' }
import { calendar, panels, roundsPerEpisode, settings } from '../opponent-history/schedule.ts'
import policy from '../results/policy.json' with { type: 'json' }
import { attempt, readAttempt } from './attempt.ts'

type Play = ReturnType<typeof attempt>
type Row = {
  ticks: number, pBefore: number, pThrough: number, postContact: boolean,
  observedBefore: Play['before'], observedThrough: Play['through'],
} & Record<'before' | 'through' | 'neutral' | 'immediate' | 'wait' | 'forecast', Play['result']>

const calibration = likelihood(frozen.counts.motion)
const length = 2 * roundsPerEpisode

// A reader sees only its previous played signals and the current opening.
function memory() {
  const window: (boolean | null)[] = []
  return {
    decide(values: number[][]) {
      const probability = belief(window, calibration)
      return { probability, slot: plan(values, probability) }
    },
    learn(signal: boolean | null) {
      window.push(signal)
      if (window.length > 4) window.shift()
    },
  }
}

// The live forecaster can change its mind. Once it starts, any fixed
// choice of that same start has the same physical trajectory and sights.
function replays(world: World, ticks: number, opening: ReturnType<typeof frozenOpening>) {
  const reader = opening.reader()
  let slot: number | undefined
  const samples = recordPossession(world, { ...passOptions(0, ticks), shouldStart(seen) {
    const choice = reader.look(timingInput(seen))
    if (choice.go) slot = choice.index
    return choice.go
  } })
  assert(slot !== undefined, 'No live start')
  const live = readAttempt(samples, slot)
  const plays = new Map<number, Play>([[slot, live]])
  return {
    forecast: live.result,
    start(i: number) {
      if (!plays.has(i)) plays.set(i, attempt(world, ticks, i))
      return plays.get(i)!
    },
  }
}

function episode(first: number) {
  const schedule = calendar(first)
  const group = (): Record<typeof settings[number], Row[]> => ({ persistent: [], switching: [], independent: [] })
  const rows = { flip: 2 * schedule.flip, intermediate: group(), odd: group() }
  const players = panels.flatMap(panel => settings.map(setting =>
    ({ panel, setting, before: memory(), through: memory() })))
  for (let i = 0; i < length; i++) {
    const world = passStart(first + i)
    const opening = frozenOpening(policy as Forecast)
    const values = opening.forecast(reflect(passInput(world)))
    const neutral = plan(values, .5)
    const choices = players.map(player => ({
      player, before: player.before.decide(values), through: player.through.decide(values),
    }))
    // Reuse the two halves of each scheduled pair as consecutive attempts.
    // No player sees either response before committing to the corresponding start.
    const results = new Map<number, ReturnType<typeof replays>>()
    for (const { player, before, through } of choices) {
      if (i === 0) assert(before.slot === neutral && through.slot === neutral)
      const { panel, setting } = player
      const ticks = schedule.rounds[Math.floor(i / 2)][panel][i % 2 ? 'target' : 'probe'][setting]
      if (!results.has(ticks)) results.set(ticks, replays(world, ticks, opening))
      const play = results.get(ticks)!
      const early = play.start(before.slot), full = play.start(through.slot)
      player.before.learn(early.before)
      player.through.learn(full.through)
      rows[panel][setting].push({
        ticks, pBefore: before.probability, pThrough: through.probability,
        observedBefore: early.before, observedThrough: full.through,
        postContact: full.before === null && full.through !== null,
        before: early.result, through: full.result, neutral: play.start(neutral).result,
        immediate: play.start(0).result, wait: play.start(1).result, forecast: play.forecast,
      })
    }
  }
  return rows
}

export function series(first: number, n: number) {
  assert(Number.isSafeInteger(first) && first >= 0 && Number.isSafeInteger(n) && n > 0 && first + n * length <= 2**32)
  return Array.from({ length: n }, (_, i) => episode(first + i * length))
}

if (import.meta.main) {
  const { first, n } = JSON.parse(readFileSync(0, 'utf8'))
  console.log(JSON.stringify(series(first, n)))
}
