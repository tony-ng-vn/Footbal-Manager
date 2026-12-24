// Record what the shipped pages play for a seed and two preset names, in the
// replay shape the 3D stage reads. It runs the game's own path, not a research
// TeamSpec: the 11v11 viewer's fixture (`reference` + `withLearned`) and its
// worker's options (`learnedOptions`), or the Match Lab's `watch` and
// `watchLearned`. So a preset research cannot express as a TeamSpec, such as
// the finisher, films exactly as `eleven.html?seed=S&away=finisher-unlimited`
// plays it.
//
//   node research/rl/media/record-game.ts --format 11v11 --seed 1130200015 \
//     --home hand-written --away finisher-unlimited --from 605 --to 622 --out f.json.gz
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { gzipSync } from 'node:zlib'
import { TICK_HZ } from '../../../src/types.ts'
import { match, reference, type MatchSample } from '../../../src/eleven/match.ts'
import { regulation } from '../../../src/eleven/formation.ts'
import { learnedOptions, withLearned } from '../../../src/learned/eleven.ts'
import { watchLearned } from '../../../src/learned/small.ts'
import { check, type Descriptor, type Format, type Teams } from '../../../src/learned/types.ts'
import { watch } from '../../../src/small-match/index.ts'
import { field } from '../../../src/small-match/model.ts'

const plain = 'hand-written'
const presets = resolve(dirname(new URL(import.meta.url).pathname), '../../../src/learned/presets')

// A preset by name, as the page's `?home=` and `?away=` read it.
function preset(format: Format, name: string): Descriptor | undefined {
  if (!name || name === plain) return
  const d = check(JSON.parse(readFileSync(resolve(presets, format, name + '.json'), 'utf8')), format)
  if (d.name !== name) throw new RangeError(`Preset file ${name}.json names itself ${d.name}`)
  return d
}

export function recordGame(format: Format, seed: number, names: [string, string], from: number, to: number) {
  const teams = names.map(n => preset(format, n)) as Teams
  const labels = teams.map(d => d?.label ?? 'Hand-written')
  const keep = (tick: number) => tick >= Math.round(from * TICK_HZ) && tick <= Math.round(to * TICK_HZ)
  if (format === '3v3') {
    // The Match Lab plays one minute.
    const replay = teams[0] || teams[1] ? watchLearned(seed, 60, teams) : watch(seed, 60)
    const frames = replay.frames.filter(f => keep(f.tick)).map(({ beliefs, ...f }) => f)
    return { meta: { env: '3v3', pitch: field, labels, hz: TICK_HZ, from, to, score: frames.at(-1)!.score, game: names },
      seed, frames, events: replay.events.filter(e => e.time >= from - 1e-9 && e.time <= to + 1e-9) }
  }
  const fixture = withLearned(reference(seed), teams)
  const frames: MatchSample['frame'][] = [], events: MatchSample['events'] = [], frameHits: NonNullable<MatchSample['frameHits']> = []
  let score: [number, number] = [0, 0]
  for (const s of match(fixture, { seconds: to, ...learnedOptions(fixture.learned) })) {
    score = s.frame.score
    if (keep(s.frame.tick)) {
      frames.push(s.frame)
      if (s.frameHits) frameHits.push(...s.frameHits)
    }
    if (s.frame.tick >= Math.round(from * TICK_HZ)) events.push(...s.events)
  }
  return { meta: { env: '11v11', pitch: regulation, labels, hz: TICK_HZ, from, to, score, game: names },
    seed, frames, events, ...(frameHits.length ? { frameHits } : {}) }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { values: v } = parseArgs({ options: { format: { type: 'string' }, env: { type: 'string' }, seed: { type: 'string' },
    home: { type: 'string' }, away: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' }, out: { type: 'string' } } })
  const format = (v.format ?? v.env) as Format
  if (!(format === '3v3' || format === '11v11') || !v.seed || !v.to || !v.out) {
    console.error('Usage: node research/rl/media/record-game.ts --format 3v3|11v11 --seed S [--home P] [--away P] [--from A] --to B --out F.json.gz')
    process.exit(1)
  }
  const replay = recordGame(format, Number(v.seed), [v.home ?? plain, v.away ?? plain], Number(v.from ?? 0), Number(v.to))
  mkdirSync(dirname(resolve(v.out)), { recursive: true })
  const text = JSON.stringify(replay)
  writeFileSync(v.out, v.out.endsWith('.gz') ? gzipSync(text) : text)
  console.error(`wrote ${v.out} (${replay.frames.length} frames, score ${replay.meta.score.join('-')})`)
}
