import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { publish } from '../../simulation-engine/batch.ts'
import { fixed, full, track, type Attention } from './attention.ts'
import { opening, play, type Outcome, type Panel } from './drill.ts'
import { learned, models, randomActor, selected } from './frozen.ts'
import { interval, paired, summary } from './stats.ts'

const panels: Record<Panel, number> = {
  standard: 47_300_000, cut: 47_400_000, follow: 47_500_000, fast: 47_600_000,
  slowGaze: 47_700_000, sprint: 47_800_000,
}
const out = 'artifacts/scanning'
mkdirSync(out, { recursive: true })

function evaluate(panel: Panel) {
  const first = panels[panel], n = panel === 'standard' ? 12000 : 4000
  const start = performance.now()
  const kicks: (number | null)[][] = []
  const receipts = createHash('sha256')
  let plays = 0
  function collect(make: (i: number) => Attention) {
    return Array.from({ length: n }, (_, i) => {
      const { events, outcome } = play(opening(first + i, panel), make(i))
      const kick = events.find(e => e.who === 8 && e.kind === 'strike')
      const contact = [outcome.kick, kick?.speed ?? null]
      if (kicks[i]) assert.deepEqual(contact, kicks[i])
      else kicks[i] = contact
      receipts.update(JSON.stringify([first + i, outcome]) + '\n')
      plays++
      return outcome
    })
  }
  const baseline = collect(() => track)
  const random = collect(randomActor)
  const rule = collect(() => fixed)
  const all = collect(() => full)
  const fits = Object.fromEntries(Object.keys(models).map(s => [s, collect(() => learned(s))]))
  const frozen = fits[selected]
  const vs = (control: Outcome[]) => paired(frozen, control)
  const statuses = { track: baseline, random, fixed: rule, learned: frozen, full: all }
  const avg = (base: Outcome[]) => interval(base.map((o, i) => Object.values(fits)
    .reduce((s, r) => s + Number(r[i].retained) - Number(o.retained), 0) / Object.keys(fits).length))
  const report = {
    panel, first, n, selected, plays, receipt: receipts.digest('hex'),
    arms: Object.fromEntries(Object.entries(statuses).map(([key, list]) => [key, summary(list)])),
    vsTrack: vs(baseline), vsFixed: vs(rule), vsRandom: vs(random), vsFull: vs(all),
    receptionVsTrack: paired(frozen, baseline, 'received'), cleanVsTrack: paired(frozen, baseline, 'clean'),
    interceptionsVsTrack: paired(frozen, baseline, 'intercepted'),
    runs: Object.fromEntries(Object.entries(fits).map(([key, list]) => [key, {
      retained: list.filter(o => o.retained).length, received: list.filter(o => o.received).length,
      vsTrack: paired(list, baseline), vsFixed: paired(list, rule),
    }])),
    meanVsTrack: avg(baseline), meanVsFixed: avg(rule),
  }
  publish(out + '/' + panel + '.json', JSON.stringify(report, null, 2) + '\n')
  console.log(panel, n, 'vs tracking', report.vsTrack, 'vs fixed', report.vsFixed,
    'seconds', (performance.now() - start) / 1000)
}

for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(panels)) {
  assert.ok(Object.hasOwn(panels, name), 'Unknown panel')
  evaluate(name as Panel)
}
