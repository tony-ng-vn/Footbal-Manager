// Replay the first reported rescue and loss without consulting other timings.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { passOptions, passStart } from '../../../src/pass-scenarios.ts'
import { decisionTicks, recordPossession } from '../../../src/possession.ts'
import { outcome } from '../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { diagrams } from '../../experiments/plays.ts'
import { intermediateFor } from './comparison.ts'

const { first, n, examples } = JSON.parse(readFileSync(0, 'utf8')).groups.intermediate
const rows = ['won', 'lost'].map(key => {
  const example = examples[key]
  if (!example) return ''
  const { seed, runMs, currentMs, earlyMs } = example
  assert(Number.isSafeInteger(seed) && seed >= first && seed < first + n, 'Example outside the primary group')
  const run = intermediateFor(seed)
  assert.equal(runMs, run * 1000 / TICK_HZ, 'Saved defender run differs')
  function play(ms: number, expected: boolean) {
    const tick = decisionTicks.find(t => t * 1000 / TICK_HZ === ms)
    assert(tick !== undefined && tick >= decisionTicks[2], 'Expected an approach at or after 200 ms')
    const frames = recordPossession(passStart(seed), passOptions(tick, run))
    assert.equal(outcome(frames.at(-1)!).received, expected, 'Saved reception differs')
    return frames
  }
  const current = play(currentMs, key === 'lost')
  const early = play(earlyMs, key === 'won')
  return `<details open>
    <summary><strong>${key === 'won' ? 'Rescue' : 'Loss'} / Seed ${seed}</strong><span>Run ends at ${runMs} ms</span></summary>
    <div>${diagrams(current, early, [`Current / ${currentMs} ms`, `Early / ${earlyMs} ms`])}</div>
  </details>`
}).join('')

if (rows) console.log(`<section class="plays"><h2>What changed on the pitch?</h2>
  <p>These are the first examples in the primary group.
  The two passers chose different start times on the same play.
  Shirts mark starting positions, dashed lines track the players and the white line follows the ball.
  A blue dot marks the first defender touch.</p>
  <div class="panel">${rows}</div></section>`)
