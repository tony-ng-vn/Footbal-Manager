// Find demo openings where the learned team's first wait visibly changes the
// passage. Until that wait the two matches are the same match, so the clip
// shows one moment taken two ways. Counts are for the home team in the ten
// seconds after the wait, from the two real matches.
//   node research/rl/experiments/03-release-timing-ppo/clips.ts <final spec> [count] [offset]
import { play3 } from '../../core/arena.ts'
import { collector } from '../../core/metrics.ts'
import { seeds } from '../../core/seeds.ts'
import { readSpec } from '../../core/spec.ts'
import { field, type MatchEvent } from '../../../../src/small-match/model.ts'
import { names } from './features.ts'
import { choices } from './policy.ts'

const [path, count = '24', offset = '0'] = process.argv.slice(2)
const learned = readSpec(path), baseline = { label: 'baseline' }
function after(events: readonly MatchEvent[], from: number, to: number) {
  const c = collector(field)
  c.events(events.filter(e => e.time <= from))
  const a = c.result().metrics
  c.events(events.filter(e => e.time > from && e.time <= to))
  const b = c.result().metrics
  return { goals: b[0].goals - a[0].goals, conceded: b[1].goals - a[1].goals, direct: b[0].direct - a[0].direct,
    turnovers: b[0].turnovers - a[0].turnovers, shots: b[0].shots - a[0].shots }
}
for (const seed of seeds('03-release-timing-ppo', 'demo', Number(count), Number(offset))) {
  const left = await play3(baseline, baseline, seed, { events: true })
  const right = await play3(learned, baseline, seed, { events: true, collect: [true, false], explore: false })
  const waits = right.steps!.filter(s => s.act[0] !== 0)
  const first = waits[0]
  if (!first) { console.log(JSON.stringify({ seed, waits: 0 })); continue }
  const t = first.tick / 20
  const kick = ['pass', 'shoot', 'carry'].find(k => first.obs[names.indexOf(('is' + k[0].toUpperCase() + k.slice(1)) as typeof names[number])])
  console.log(JSON.stringify({ seed, time: t, agent: first.agent, choice: choices[first.act[0]], kick, waits: waits.length,
    left: after(left.events!, t, t + 10), right: after(right.events!, t, t + 10), score: { left: left.score, right: right.score } }))
}
