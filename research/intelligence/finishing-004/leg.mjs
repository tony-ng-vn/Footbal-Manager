// Measure the original shots under the separate leg study's travel budget.
// No changed controller, collision response or retrospective goal labels.
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { fileURLToPath } from 'node:url'
import { DT } from '../../../src/physics/types.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { recorder } from '../../contact/recorder.mjs'
import { feasibility, fastest } from '../../contact/feasibility.mjs'
import { limits } from '../../contact/stroke.mjs'

if (process.env.FINISHING_REV !== '5eaa8dd248a6cc3ec783e3d6083de517d840c8ab')
  throw Error('Use the historical component study snapshot in components.md')

// The recorder attaches once, before the simulator is first imported.
const run = await recorder()
const { attempt } = await import('./approach.ts')
const { loadActor } = await import('./individual.ts')
const { moments } = await import('./transfer.ts')
const file = fileURLToPath(new URL('open-play.json', import.meta.url))

// Reapply the six recorded intents from the exact checkpoint. Only the
// evaluator sees the resulting trace. Require equality through the strike.
function trace(shot, replay, event) {
  const { state, legs } = structuredClone(shot.cp)
  const { seed, tick } = state
  const stop = Math.min(replay.frames.at(-1).tick, Math.floor(event.time * TICK_HZ) + 1)
  let slot = 0
  const recorded = () => {
    const index = slot++
    return sight => replay.frames[sight.tick - tick].intents[index]
  }
  const options = { seed, seconds: stop / TICK_HZ, brains: [recorded, recorded], motor: () => motor(legs) }
  const sample = run({ options, from: state }, { keep: step => Math.abs(step - event.time / DT) <= 1.01 })
  assert(isDeepStrictEqual(sample.replay.frames, replay.frames.slice(0, stop - tick + 1)), 'Frame drift')
  assert(isDeepStrictEqual(sample.replay.events, replay.events.slice(0, sample.replay.events.length)), 'Event drift')
  const hit = sample.hits[0]
  assert.equal(hit.kind, 'strike')
  assert.equal(hit.index, shot.point.index)
  assert.equal(hit.time, event.time)
  const step = sample.rows.find(r => r.step === hit.step)
  assert(step)
  return { step, hit }
}

function check(shot, actor) {
  let stroke
  const { hit, powered, first, direct } = attempt(shot, actor, false, (replay, end) => {
    const event = replay.events.find(e => e.kind !== 'control')
    if (event?.kind !== 'strike' || event.player !== shot.first.self.id || event.time >= (end + 1) / TICK_HZ) return
    const { step, hit } = trace(shot, replay, event)
    stroke = feasibility(step, hit)
  })
  assert.equal(powered, !!stroke)
  const kind = !stroke ? 'other' : stroke.excluded ? 'excluded'
    : stroke.spanRoom < 0 || stroke.relative > limits.speed ? 'outside'
    : stroke.exceeds ? 'position' : 'inside'
  return { hit, powered, first, direct, kind, stroke }
}

const match = loadActor(file, 'match').actor, drill = loadActor(file, 'drill').actor
const [start, count] = process.argv.includes('--development') ? [1450, 1] : [6044000, 128]
const rows = []
for (let seed = start; seed < start + count; seed++) {
  for (const shot of moments(seed)) {
    rows.push({ seed, tick: shot.point.tick, player: shot.first.self.id,
      a: check(shot, match), b: check(shot, drill) })
  }
}
function totals(side, other) {
  return Object.fromEntries(['outside', 'position', 'inside', 'excluded', 'other'].map(kind => {
    const group = rows.filter(r => r[side].kind === kind)
    const goals = group.filter(r => r[side].direct)
    return [kind, { count: group.length, goals: goals.length, exclusive: goals.filter(r => !r[other].direct).length }]
  }))
}
console.log(JSON.stringify({ start, count, fastest, limits, match: totals('a', 'b'), drill: totals('b', 'a'),
  rows: process.argv.includes('--rows') ? rows : undefined }))
