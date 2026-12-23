// Rebuild the generated parts of research/rl/SHOWCASE.md from the experiments'
// own results.json files, so no number in the summary table is typed by hand.
// The registered expectation and the independent replication are short notes
// in notes.json, because they are sentences, not measurements.
//
//   node research/rl/showcase/build.mjs [--check]
//
// --check exits 1 if SHOWCASE.md is out of date and writes nothing.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const notes = read(join(here, 'notes.json'))

const signed = (x, digits) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(digits)
const digitsFor = h => Math.max(Math.abs(h.delta), ...h.ci95.map(Math.abs)) >= 10 ? 1 : Math.abs(h.delta) >= 1 ? 2 : 3
const count = n => Math.round(n).toLocaleString('en-US')
const verdicts = { win: 'Win', null: 'No clear difference', loss: 'Loss' }

const rows = [], studies = []
const total = { games: 0, chances: 0, simulatedMinutes: 0, decisions: 0, cpuHours: 0 }
// A drill counts chances of a few seconds each (07, 09), not matches.
const drill = sims => /chance/i.test(sims?.gamesLabel ?? '')
for (const id of readdirSync(join(root, 'experiments')).sort()) {
  const file = join(root, 'experiments', id, 'results.json')
  if (!existsSync(file) || id.startsWith('00-')) continue
  const r = read(file)
  if (r.sample) continue
  const h = r.headline, d = digitsFor(h), note = notes.experiments[id] ?? {}
  const result = `${signed(h.delta, d)} ${note.unit ?? h.unit} (${signed(h.ci95[0], d)} to ${signed(h.ci95[1], d)}), ${count(h.n)} ${note.unitOfN ?? 'openings'}`
  // Follow-up studies change the hand-written game rather than train a policy. They get their own table.
  ;(note.kind === 'game' ? studies : rows).push([
    `[${id.slice(0, 2)}](experiments/${id}/REPORT.md)`,
    note.short ?? r.title,
    note.expected ?? '',
    result,
    (verdicts[h.verdict] ?? h.verdict) + (note.verdictNote ? ` ${note.verdictNote}` : ''),
    note.replication ?? 'Not yet re-run',
    count(r.simulations.games),
  ])
  for (const key of ['simulatedMinutes', 'decisions', 'cpuHours']) total[key] += r.simulations[key] ?? 0
  total[drill(r.simulations) ? 'chances' : 'games'] += r.simulations.games ?? 0
}

const header = ['#', 'Question', 'Registered expectation', 'Final result (95% interval)', 'Verdict', 'Independent re-run', 'Games']
const grid = (first, list) => [[first, ...header.slice(1)], header.map((_, i) => i === 6 ? '---:' : '---'), ...list].map(c => `| ${c.join(' | ')} |`).join('\n')
const table = grid('#', rows)
const extra = notes.verification ?? { games: 0 }
const studied = studies.length ? ` and ${studies.length} follow-up ${studies.length === 1 ? 'study' : 'studies'}` : ''
const totals = `${rows.length} experiments${studied}, ${count(total.games)} games and ${count(total.chances)} drill chances, ` +
  `${count(total.simulatedMinutes / 60)} hours of simulated football, ` +
  `${(total.decisions / 1e9).toFixed(1)} billion player decisions and about ${total.cpuHours.toFixed(1)} CPU hours. ` +
  `The independent re-runs added ${count(extra.games)} games and drill chances.`

const file = join(root, 'SHOWCASE.md')
let text = readFileSync(file, 'utf8')
const fill = (name, body) => {
  const pattern = new RegExp(`(<!-- ${name}:begin -->)[\\s\\S]*?(<!-- ${name}:end -->)`)
  if (!pattern.test(text)) throw new Error(`SHOWCASE.md has no ${name} markers`)
  text = text.replace(pattern, (_, a, b) => `${a}\n${body}\n${b}`)
}
fill('table', table)
fill('totals', totals)
if (studies.length) fill('studies', grid('#', studies))
if (process.argv.includes('--check')) {
  if (text !== readFileSync(file, 'utf8')) { console.error('SHOWCASE.md is out of date: run node research/rl/showcase/build.mjs'); process.exit(1) }
} else {
  writeFileSync(file, text)
  console.log(`${rows.length} experiments and ${studies.length} follow-up studies written to ${file}`)
}
