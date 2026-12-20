// CPU only. Time the trained policy with already observed states, then add
// perception. The 22 copies do independent work on three-object scenes.
import assert from 'node:assert/strict'
import { cpus } from 'node:os'
import { TICK_HZ } from '../../src/types.ts'
import { decisionTicks, opening, play } from './drill.ts'
import { learned, models, selected } from './frozen.ts'
import { capture, memory, normal } from './perception.ts'

const copies = 22, openings = 128
const clips = Array.from({ length: openings }, (_, i) => {
  const { frames, outcome } = play(opening(47_000_000 + i), learned(), { record: true })
  return frames.filter(f => f.tick / TICK_HZ < (outcome.touch ?? outcome.end))
})
const decisions = copies * clips.reduce((s, c) => s + Math.ceil(c.length / decisionTicks), 0)
const frames = copies * clips.reduce((s, c) => s + c.length, 0)

function batch(sensor: boolean) {
  let checksum = 0
  for (const clip of clips) {
    const minds = Array.from({ length: copies }, () => learned())
    const trackers = sensor ? Array.from({ length: copies }, () => memory()) : []
    for (const f of clip) {
      const observe = f.tick % decisionTicks === 0
      if (!sensor && !observe) continue
      const [passer, self, defender] = f.players
      for (let i = 0; i < copies; i++) {
        const mind = sensor
          ? trackers[i](f.tick, capture({ passer, self, defender, ball: f.ball }, f.mind.gaze, normal)) : f.mind
        if (observe) checksum = Math.imul(checksum, 31) + minds[i].decide(mind, f.tick / decisionTicks) | 0
      }
    }
  }
  return checksum
}

function metrics(ms: number[]) {
  const sorted = [...ms].sort((a, b) => a - b)
  return { ms, medianMs: sorted[2], medianUsPerDecision: sorted[2] * 1000 / decisions,
    msPerSimSecondFor22: sorted[2] * TICK_HZ * copies / frames }
}

const expectation = batch(false)
assert.equal(batch(true), expectation)
const times: number[][] = [[], []]
for (let i = 0; i < 5; i++) {
  for (const k of i % 2 ? [1, 0] : [0, 1]) {
    const start = performance.now()
    const result = batch(Boolean(k))
    times[k].push(performance.now() - start)
    assert.equal(result, expectation)
  }
}
const model = models[selected]
console.log(JSON.stringify({
  cpu: cpus()[0].model, node: process.version, arch: process.arch, platform: process.platform,
  copies, openings, frames, decisions, checksum: expectation, selected, bytes: JSON.stringify(model).length,
  trees: model.trees.length, nodes: model.trees.flat().length,
  policy: metrics(times[0]), withPerception: metrics(times[1]),
}, null, 2))
