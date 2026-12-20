// Time the full set of private sensors, including memory and occlusion.
// Replaying fixed inputs prevents a different run from shortening the job.
// Every player qualifies for the maximum number of attention decisions.
// This is a CPU load test, not a policy evaluation.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { cpus, loadavg } from 'node:os'
import { pathToFileURL } from 'node:url'
import { makeSensor } from '../../../src/small-match/perception/sight.ts'
import { turn } from '../../../src/small-match/perception/gaze.ts'
import { memory, receiver } from '../integration/attention.ts'
import { load, width } from './recording.ts'
import { image } from './sightings.ts'

const { match } = await import(pathToFileURL(process.argv[3]).href)
const data = load(process.argv[2])
const seconds = (data.frames.length - 1) / data.hz
const profiles = data.frames[0].players.map(p => width(data, p))
const tape = data.frames.slice(0, -1).map(f => f.players.map(p => image(f, p)))
const expected = tape.length * profiles.length
assert.equal(expected, 26400)

function sense(mode) {
  const sensors = profiles.map(offset => {
    const gaze = mode === 'body' ? undefined : {}
    const state = memory()
    return { gaze, state, attention: gaze && receiver(mode, state), see: makeSensor(undefined, offset, gaze) }
  })
  let updates = 0, decisions = 0, tracks = 0, checksum = 0
  for (const tick of tape) {
    for (let i = 0; i < sensors.length; i++) {
      const { gaze, see, state, attention } = sensors[i]
      const raw = tick[i]
      if (gaze) turn(gaze, raw.self.facing, raw.tick)
      const view = see(raw)
      if (attention) {
        const next = state.next
        gaze.target = attention(view, 'support')
        if (state.next !== next) decisions++
      }
      updates++
      tracks += view.others.length
      checksum += (view.gaze ?? view.self.facing) + (gaze?.target ?? 0) + (view.ball?.age ?? -1)
    }
  }
  return { updates, decisions, tracks, checksum }
}

function run(mode) {
  if (mode === 'match') return Array.from(match(structuredClone(data.config), { seconds }))
  return sense(mode)
}

function validate(mode, result) {
  if (mode !== 'match') {
    assert.equal(result.updates, expected)
    assert.equal(result.decisions, mode === 'learned' ? 22 * seconds * 5 : 0)
    assert.ok(Number.isFinite(result.checksum) && result.tracks > 0)
    return result
  }
  const digest = x => hash('sha256', JSON.stringify(x))
  assert.equal(digest(result.map(r => r.frame)), digest(data.frames), 'Different match frames')
  assert.equal(digest(result.flatMap(r => r.events)), digest(data.events), 'Different events')
  return { frames: result.length, events: data.events.length }
}

const modes = ['body', 'track', 'learned', 'match']
const startLoad = loadavg()
const work = Object.fromEntries(modes.map(mode => [mode, validate(mode, run(mode))]))
assert.equal(new Set(modes.slice(0, 3).map(mode => work[mode].checksum)).size, 3)
const samples = []
const profile = process.argv[4] === 'profile'
for (let round = 0; round < (profile ? 2 : 8); round++) {
  // Each configuration occupies each position in the sequence twice.
  const order = modes.slice(round % 4).concat(modes.slice(0, round % 4))
  for (const mode of round < 4 ? order : order.reverse()) {
    const cpu = process.cpuUsage(), start = performance.now()
    const out = run(mode)
    const elapsed = performance.now() - start, spent = process.cpuUsage(cpu)
    assert.deepEqual(validate(mode, out), work[mode])
    samples.push({ round, mode, elapsedMs: elapsed, cpuMs: (spent.user + spent.system) / 1000 })
  }
}
console.log(JSON.stringify({ node: process.version, chip: cpus()[0].model, logical: cpus().length,
  startLoad, endLoad: loadavg(), seconds, seed: data.seed, work, samples }, null, 2))
