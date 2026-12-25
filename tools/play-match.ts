// Run a real fixture without a renderer. Optional short replay for other owners.
import { parseArgs } from 'node:util'
import { createWriteStream } from 'node:fs'
import { mkdtemp, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { createHash } from 'node:crypto'
import { createGzip } from 'node:zlib'
import { match, reference, type Command, type MatchSample } from '../src/eleven/match.ts'
import type { MatchFrame, Replay } from '../src/small-match/model.ts'
import { TICK_HZ } from '../src/types.ts'

const { values } = parseArgs({ options: {
  seconds: { type: 'string' }, seed: { type: 'string' }, record: { type: 'string' },
} })
const config = reference(values.seed === undefined ? undefined : Number(values.seed))
const seconds = Number(values.seconds ?? config.halfSeconds * 2)
if (!Number.isSafeInteger(config.seed) || config.seed < 0 || config.seed > 0xffffffff)
  throw new RangeError('Expected an unsigned 32-bit seed.')
if (values.record && seconds > 60) throw new RangeError('Use at most 60 seconds for an expanded recording.')
const replay: Pick<Replay, 'events' | 'frameHits'> = { events: [] }
const changes: Command[] = []
let final: MatchFrame, actors: string[] = [], longest = 0, longestEnd = 0, waiting = 0
let still = 0, idle = 0, idleEnd = 0, previous: MatchFrame | undefined

function observe(s: MatchSample) {
  const { frame } = s
  if (!frame.tick) actors = frame.players.map(p => p.id)
  if (frame.players.some((p,i) => p.id !== actors[i] || !Number.isFinite(p.x+p.y+p.facing)) ||
      !Number.isFinite(frame.ball.x + frame.ball.y + frame.ball.z)) throw Error('Invalid frame ' + frame.tick)
  waiting = frame.restart ? waiting + 1 : 0
  if (waiting > longest) { longest = waiting; longestEnd = frame.tick }
  still = !frame.restart && previous && Math.hypot(frame.ball.x - previous.ball.x, frame.ball.y - previous.ball.y) < .0005 ? still + 1 : 0
  if (still > idle) { idle = still; idleEnd = frame.tick }
  if (s.frameHits) (replay.frameHits ??= []).push(...s.frameHits)
  replay.events.push(...s.events)
  changes.push(...s.changes)
  previous = final = frame
}

// Keep the original JSON field order. The stream pulls frames as the file
// or compressor accepts them, so a slow disk cannot queue the whole match.
const samples = match(config, { seconds })
function* recording() {
  let chunk = `{"seed":${config.seed},"frames":[`
  let separator = ''
  for (const s of samples) {
    observe(s)
    chunk += separator + JSON.stringify(s.frame)
    if (chunk.length >= 256 * 1024) {
      yield chunk
      chunk = ''
    }
    separator = ','
  }
  yield chunk + '],' + JSON.stringify({ ...replay, changes, config, hz: TICK_HZ }).slice(1)
}

const started = performance.now()
if (values.record) {
  const dir = await mkdtemp(join(dirname(values.record), '.replay-'))
  const file = join(dir, 'output')
  try {
    const out = createWriteStream(file)
    if (values.record.endsWith('.gz')) await pipeline(recording(), createGzip(), out)
    else await pipeline(recording(), out)
    await rename(file, values.record)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
} else {
  for (const s of samples) observe(s)
}
const elapsed = performance.now() - started
const counts: Record<string, number> = {}
for (const e of replay.events) {
  const key = e.kind === 'strike' ? e.action! : e.restart ?? e.kind
  counts[key] = (counts[key] ?? 0) + 1
}
const digest = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex')
console.log(JSON.stringify({ seed: config.seed, seconds, tick: final!.tick, actors: new Set(actors).size,
  keepers: final!.players.filter(p => p.keeper).map(p => p.id), score: final!.score,
  events: replay.events.length, counts, frameHits: replay.frameHits?.length ?? 0,
  changes: [0, 1].map(team => changes.filter(c => c.team === team).length),
  longestRestart: [longest / TICK_HZ, longestEnd / TICK_HZ], longestStill: [idle / TICK_HZ, idleEnd / TICK_HZ],
  elapsedMs: Math.round(elapsed), speed: Math.round(seconds * 1000 / elapsed),
  peakMiB: Math.round(process.resourceUsage().maxRSS / 1024), eventHash: digest(replay.events),
  finalHash: digest(final!), coachHash: digest(changes) }))
