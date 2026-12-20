// Verify the saved history before drawing a pass from the episode.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { decisionTicks, recordPossession } from '../../../../src/possession.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { diagrams } from '../../../experiments/plays.ts'
import { score } from './episodes.ts'
import { roundsPerEpisode } from './schedule.ts'
import frozen from './results/frozen.json' with { type: 'json' }

const result = JSON.parse(readFileSync(0, 'utf8'))
const drawings: Record<string, string> = {}
for (const key of ['rescue', 'loss']) {
  const example = result.examples[key]
  if (!example) continue
  const { first, round, history } = example
  const index = (first - result.first) / (2 * roundsPerEpisode)
  assert(Number.isInteger(index) && index >= 0 && index < result.episodes)
  assert(Number.isInteger(round) && round >= 1 && round <= roundsPerEpisode)
  const rows = score(first, 1, frozen.counts)[0].intermediate.persistent
  assert.deepEqual(history, rows.slice(0, round), 'The example history did not reproduce')
  const row = rows[round - 1]
  const seed = first + 2 * round - 1
  const world = passStart(seed)
  function play(slot: number, expected: boolean) {
    const frames = recordPossession(world, passOptions(decisionTicks[slot], row.ticks))
    assert.equal(outcome(frames.at(-1)!).received, expected)
    return frames
  }
  const neutral = play(row.neutral[0], key === 'loss')
  const motion = play(row.motion[0], key === 'rescue')
  drawings[key] = diagrams(neutral, motion, ['Neutral / ' + 100 * row.neutral[0] + ' ms',
    'Motion / ' + 100 * row.motion[0] + ' ms'])
}
console.log(JSON.stringify(drawings))
