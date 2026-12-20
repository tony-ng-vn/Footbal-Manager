// Replay the two committed starts from one world against the same response.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { passOptions } from '../../../src/pass-scenarios.ts'
import { decisionTicks, recordPossession, type World } from '../../../src/possession.ts'
import { outcome } from '../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { diagrams } from '../../experiments/plays.ts'
import { responses } from './lead-in/panels.ts'

type Method = { key: string, label: string, step: 50 | 100 }

export function examples(start: (seed: number) => World, origin: string, base: Method, candidate: Method) {
  const { groups } = JSON.parse(readFileSync(0, 'utf8'))
  const shown = new Set<string>()
  const rows = []
  for (const [key, label] of Object.entries({ won: 'Rescue', lost: 'Loss', cleanLost: 'Clean loss' })) {
    const name = (['intermediate', 'odd'] as const).find(k => groups[k].examples[key])
    if (!name) continue
    const { first, n, examples } = groups[name]
    const { seed, runMs } = examples[key]
    const baseMs = examples[key][base.key + 'Ms']
    const candidateMs = examples[key][candidate.key + 'Ms']
    assert(Number.isSafeInteger(seed) && seed >= first && seed < first + n, 'Example outside the group')
    const run = responses[name](seed)
    assert.equal(runMs, run * 1000 / TICK_HZ, 'Saved defender run differs')
    const id = name + seed
    if (shown.has(id)) continue
    shown.add(id)
    const world = start(seed)
    function play(ms: number, method: Method, expected: boolean) {
      const tick = ms * TICK_HZ / 1000
      assert(Number.isInteger(ms) && ms % method.step === 0 && Number.isInteger(tick) &&
        tick >= 0 && tick <= decisionTicks.at(-1)!, 'Invalid approach time')
      const frames = recordPossession(world, passOptions(tick, run))
      const result = outcome(frames.at(-1)!)
      assert.equal(key === 'cleanLost' ? result.clean : result.received, expected, 'Saved outcome differs')
      return frames
    }
    const before = play(baseMs, base, key !== 'won')
    const after = play(candidateMs, candidate, key === 'won')
    rows.push(`<details open>
    <summary><strong>${label} / Seed ${seed}</strong>
      <span>${name === 'intermediate' ? 'Primary' : 'Second'} unfamiliar / ${runMs} ms run</span></summary>
    <div>${diagrams(before, after, [`${base.label} / ${baseMs} ms`, `${candidate.label} / ${candidateMs} ms`])}</div>
  </details>`)
  }

  if (rows.length) console.log(`<section class="plays"><h2>Same ${origin}, different starts</h2>
  <p>These first examples use the saved approach times measured from ${origin}.
  Shirts mark the starting positions.
  Dashes track #3 and #7, the white line follows the ball and a blue dot marks the first defender touch.
  A clean loss can still end in a reception after a deflection.</p>
  <div class="panel">${rows.join('')}</div></section>`)
}
