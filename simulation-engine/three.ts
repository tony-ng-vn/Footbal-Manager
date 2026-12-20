// From the repo root, use node simulation-engine/three.ts [first seed] [games].
// The existing replay audit deliberately runs twice, in order, on a single CPU.
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { evaluate } from '../research/small-match/evaluation/index.ts'
import { play } from '../src/small-match/index.ts'
import { publish } from './batch.ts'

const [start = '42', size = '1', ...extra] = process.argv.slice(2)
const first = Number(start), count = Number(size)
if (extra.length || !start.trim() || !Number.isSafeInteger(first) || first < 0 || !Number.isSafeInteger(count) ||
    count < 1 || first + count - 1 > 0xffffffff) {
  throw new RangeError('Expected a nonnegative 32-bit seed and a positive number of games within that range.')
}

const report = evaluate(play, Array.from({ length: count }, (_, i) => first + i))
const { matches, teams, failures, flags, verified } = report
const last = first + count - 1
const dir = fileURLToPath(new URL('../artifacts/small-match/', import.meta.url))
const file = `minutes-${first}-${last}.json`
mkdirSync(dir, { recursive: true })
publish(dir + file, JSON.stringify(report) + '\n')

const [home, away] = teams
const panel = count === 1 ? `Seed ${first}` : `Seeds ${first}–${last} · ${report.distinctBallPaths} distinct ball paths`
console.log(`${panel} · ${verified}/${count} passed replay and match checks`)
if (matches.length) {
  const passes = home.passes + away.passes
  console.log(`Amber ${home.goals} – ${away.goals} Cobalt${count === 1 ? '' : ' (total goals)'}`)
  console.log(`${home.direct + away.direct}/${passes} direct passes, including ` +
    `${home.openDirect + away.openDirect}/${home.openPasses + away.openPasses} from open play`)
  console.log(`${home.turnovers + away.turnovers} changes of control · ${home.shots + away.shots} shots`)
  for (const key of ['liveSeconds', 'longestRestart', 'longestStall'] as const) {
    const values = matches.map(m => m[key]).sort((a, b) => a - b)
    const median = (values[Math.floor(values.length / 2)] + values[Math.floor((values.length - 1) / 2)]) / 2
    const label = { liveSeconds: 'Time in play', longestRestart: 'Longest restart', longestStall: 'Longest spell within 0.5 m' }[key]
    console.log(label, count === 1 ? `${median.toFixed(2)} s`
      : `median ${median.toFixed(2)} s, range ${values[0]}–${values.at(-1)} s`)
  }
}
const labels: Record<string, string> = {
  'contact-burst': 'Several boot contacts in quick succession',
  'repeat-strike': 'The same player struck twice in quick succession',
  'fixed-offset': 'The ball stayed at a fixed distance and direction from a moving boot',
  'static-runner': 'A player moved less than one metre',
  'concentrated-contacts': 'One player made most of a team’s contacts',
  'restart-wait': 'Restart took at least six seconds',
  stall: 'Ball stayed within half a metre for at least five seconds',
}
for (const code of new Set(matches.flatMap(m => m.warnings.map(w => w.code)))) {
  const affected = matches.filter(m => m.warnings.some(w => w.code === code))
  const firstIssue = affected[0].warnings.find(w => w.code === code)!
  const when = code === 'concentrated-contacts' || code === 'static-runner' ? '' : `, ${firstIssue.time.toFixed(2)} s`
  console.warn(`Review · ${labels[code] ?? code} · ${affected.length}/${count} games` +
    ` · first at seed ${affected[0].seed}${when}`)
}
if (flags.length) console.warn('Review', flags)
for (const f of failures) console.error('Simulation failed', f)
for (const m of matches) {
  if (!m.reproducible) console.error('Replay differed', m.seed)
  if (m.errors.length) console.error('Audit errors', m.seed, m.errors)
}
console.log('Full report', 'artifacts/small-match/' + file)
if (!report.passed) process.exitCode = 1
