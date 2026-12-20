import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { forecast, type Forecast } from '../../../../src/pass-forecast.ts'
import { passInput, reflect } from '../../../../src/pass-model.ts'
import { passStart } from '../../../../src/pass-scenarios.ts'
import { trainingRuns } from '../../../../src/stopping.ts'
import { playOpening } from '../opening_trials.ts'
import policy from '../results/policy.json' with { type: 'json' }
import { belief, likelihood, plan, type Counts } from './belief.ts'
import { calendar, panels, roundsPerEpisode, settings } from './schedule.ts'
import { probe } from './signal.ts'

type Calibration = { motion: Counts[], outcomes: Counts[] }
type Result = ReturnType<typeof playOpening>['forecast']
type Row = {
  probeTicks: number, observed: boolean | null, received: boolean, ticks: number,
  pMotion: number, pOutcomes: number,
  motion: Result, outcomes: Result, neutral: Result, immediate: Result, wait: Result, forecast: Result
}

function range(first: number, n: number) {
  assert(Number.isSafeInteger(first) && first >= 0 && Number.isSafeInteger(n) && n > 0 && first + n <= 2**32)
}

export function calibrate(first: number, n: number): Calibration {
  range(first, n)
  const empty = () => trainingRuns.map(() => ({ positive: 0, available: 0 }))
  const motion = empty(), outcomes = empty()
  for (let seed = first; seed < first + n; seed++) {
    const start = passStart(seed)
    const plays = trainingRuns.map(ticks => probe(start, ticks))
    for (const [i, play] of plays.entries()) {
      assert.equal(play.motion === null, plays[0].motion === null, 'Response-dependent cue availability')
      if (play.motion !== null) {
        motion[i].available++
        motion[i].positive += Number(play.motion)
      }
      outcomes[i].available++
      outcomes[i].positive += Number(play.received)
    }
  }
  return { motion, outcomes }
}

function memory(motion: [number, number], outcomes: [number, number]) {
  const seen: (boolean | null)[] = [], received: boolean[] = []
  return (play: ReturnType<typeof probe>, values: number[][]) => {
    seen.push(play.motion)
    received.push(play.received)
    const pMotion = belief(seen, motion), pOutcomes = belief(received, outcomes)
    return { pMotion, pOutcomes, motion: plan(values, pMotion), outcomes: plan(values, pOutcomes) }
  }
}

export function score(first: number, n: number, counts: Calibration) {
  assert(Number.isSafeInteger(n) && n > 0)
  range(first, n * roundsPerEpisode * 2)
  const motion = likelihood(counts.motion), outcomes = likelihood(counts.outcomes)
  assert(counts.outcomes[0].available > 0 && counts.motion[0].available <= counts.outcomes[0].available &&
    counts.outcomes.every(c => c.available === counts.outcomes[0].available) &&
    counts.motion.every(c => c.available === counts.motion[0].available), 'Inconsistent calibration availability')

  return Array.from({ length: n }, (_, i) => {
    const seed = first + i * roundsPerEpisode * 2
    const { flip, rounds } = calendar(seed)
    const group = (): Record<typeof settings[number], Row[]> => ({ persistent: [], switching: [], independent: [] })
    const episode = { flip, intermediate: group(), odd: group() }
    const players = panels.flatMap(panel => settings.map(setting =>
      ({ panel, setting, decide: memory(motion, outcomes) })))
    for (const [round, schedule] of rounds.entries()) {
      const previous = passStart(seed + 2 * round), current = passStart(seed + 2 * round + 1)
      const values = forecast(policy as Forecast, reflect(passInput(current)))
      const neutral = plan(values, .5)
      // Cache only within this opening. Each player remembers its own probe.
      const probes = new Map<number, ReturnType<typeof probe>>()
      const choices = players.map(({ panel, setting, decide }) => {
        const probeTicks = schedule[panel].probe[setting]
        if (!probes.has(probeTicks)) probes.set(probeTicks, probe(previous, probeTicks))
        const play = probes.get(probeTicks)!
        const choice = decide(play, values)
        return { panel, setting, probeTicks, play, choice }
      })
      // Reveal the target response only after everyone has committed. Score
      // identical reactions and starts together, with a separate live reader.
      const byTicks = new Map<number, typeof choices>()
      for (const c of choices) {
        const ticks = schedule[c.panel].target[c.setting]
        if (!byTicks.has(ticks)) byTicks.set(ticks, [])
        byTicks.get(ticks)!.push(c)
      }
      for (const [ticks, group] of byTicks) {
        const slots = [neutral, ...group.flatMap(c => [c.choice.motion, c.choice.outcomes])]
        const actions = Object.fromEntries(slots.map(s => [s, s]))
        const played = playOpening(current, ticks, actions, 100)
        const bySlot = new Map<number, Result>()
        for (const action of Object.values(played)) {
          if (typeof action === 'number') continue
          assert(action && Number.isInteger(action[0]) && action[0] >= 0 && action[0] <= 10)
          bySlot.set(action[0], action)
        }
        assert(played.immediate && played.wait && slots.every(s => bySlot.has(s)))
        for (const { panel, setting, probeTicks, play, choice } of group) {
          episode[panel][setting].push({
            probeTicks, observed: play.motion, received: play.received, ticks,
            pMotion: choice.pMotion, pOutcomes: choice.pOutcomes,
            motion: bySlot.get(choice.motion)!, outcomes: bySlot.get(choice.outcomes)!, neutral: bySlot.get(neutral)!,
            immediate: played.immediate, wait: played.wait, forecast: played.forecast,
          })
        }
      }
    }
    return episode
  })
}

if (import.meta.main) {
  const { first, n, phase, counts } = JSON.parse(readFileSync(0, 'utf8'))
  assert(phase === 'practice' || phase === 'score')
  console.log(JSON.stringify(phase === 'practice' ? calibrate(first, n) : score(first, n, counts)))
}
