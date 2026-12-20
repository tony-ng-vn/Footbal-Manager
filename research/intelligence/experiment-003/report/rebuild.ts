// Rebuild the data island from the frozen policies. The report works offline.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { passStart } from '../../../../src/pass-scenarios.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import type { Sample } from '../../../../src/possession.ts'
import { attempt } from '../adaptation/trial.ts'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
const { primary, odd } = JSON.parse(read('../adaptation/confirmation.json'))
const delivery = JSON.parse(read('../revision/delivery.json'))
const clip = (x: number) => Math.round(x * 100) / 100
function example(key: string) {
  const [seed, run] = primary.examples[key]
  function replay(mode: 'plan' | 'update') {
    const trace: Sample[] = []
    const result = attempt(mode, passStart(seed), run, 2, trace)
    const last = trace.at(-1)!
    const xy = ({x, y}: {x: number, y: number}) => [clip(x), clip(y)]
    const ids = ['home-8', 'home-7', 'away-3']
    const frames = trace.map(({frame}) => [...xy(frame.ball),
      ...ids.flatMap(id => xy(frame.players.find(p => p.id === id)!))])
    const touches = last.touches.map(t => [clip(t.time), ids.indexOf(t.player)])
    return { frames, touches, control: last.control ?? null, received: result.received,
      second: result.request[5], direct: result.direct }
  }
  const plan = replay('plan'), update = replay('update')
  assert.deepEqual(plan.frames.slice(0, 6), update.frames.slice(0, 6))
  return { seed, run, plan, update }
}
const examples = ['deflection', 'loss', 'directWin', 'late'].map(example)
assert.ok(examples[0].update.received && !examples[0].plan.received)
assert.ok(!examples[1].update.received && examples[1].plan.received)
assert.ok(examples[2].update.direct)
assert.deepEqual(examples[3].plan.frames, examples[3].update.frames)
const data = { hz: TICK_HZ, examples, n: primary.n, totals: primary.totals,
  counts: delivery.summary, physical: primary.physical, odd: odd.totals.update.received - odd.totals.plan.received }
const path = new URL('report.html', import.meta.url)
const html = read('report.html')
const slot = /(<script type="application\/json" id="evidence">)[^<]*(<\/script>)/
assert.match(html, slot)
const replacement = html.replace(slot, '$1' + JSON.stringify(data) + '$2')
if (process.argv.includes('--check')) assert.ok(replacement === html, 'Replay data is out of date')
else writeFileSync(path, replacement)
