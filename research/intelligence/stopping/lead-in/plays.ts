// Both choices replay from one release, with the same remaining defender run.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { passOptions } from '../../../../src/pass-scenarios.ts'
import { decisionTicks, recordPossession } from '../../../../src/possession.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { diagrams } from '../../../experiments/plays.ts'
import { opening } from './opening.ts'
import { responses } from './panels.ts'

const { groups } = JSON.parse(readFileSync(0, 'utf8'))
const shown = new Set<string>()
const rows = []
for (const [key, label] of Object.entries({ won: 'Rescue', lost: 'Loss', cleanLost: 'Clean loss' })) {
  const name = (['intermediate', 'odd'] as const).find(k => groups[k].examples[key])
  if (!name) continue
  const { first, n, examples } = groups[name]
  const { seed, runMs, positionMs, earlyMs } = examples[key]
  assert(Number.isSafeInteger(seed) && seed >= first && seed < first + n, 'Example outside the group')
  const run = responses[name](seed)
  assert.equal(runMs, run * 1000 / TICK_HZ, 'Saved defender run differs')
  const id = name + seed
  if (shown.has(id)) continue
  shown.add(id)
  const { world } = opening(seed)
  function play(ms: number, expected: boolean) {
    const tick = decisionTicks.find(t => t * 1000 / TICK_HZ === ms)
    assert(tick !== undefined, 'Invalid approach time')
    const frames = recordPossession(world, passOptions(tick, run))
    const result = outcome(frames.at(-1)!)
    assert.equal(key === 'cleanLost' ? result.clean : result.received, expected, 'Saved outcome differs')
    return frames
  }
  const position = play(positionMs, key !== 'won')
  const early = play(earlyMs, key === 'won')
  rows.push(`<details open>
    <summary><strong>${label} / Seed ${seed}</strong>
      <span>${name === 'intermediate' ? 'Primary' : 'Second'} unfamiliar / ${runMs} ms run</span></summary>
    <div>${diagrams(position, early, [`Position / ${positionMs} ms`, `Early / ${earlyMs} ms`])}</div>
  </details>`)
}

if (rows.length) console.log(`<section class="plays"><h2>Same release, different starts</h2>
  <p>These first examples use the saved approach times measured from release.
  Shirts mark the starting positions.
  Dashes track #3 and #7, the white line follows the ball and a blue dot marks the first defender touch.
  A clean loss can still end in a reception after a deflection.</p>
  <div class="panel">${rows.join('')}</div></section>`)
