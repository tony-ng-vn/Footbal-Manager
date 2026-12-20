// Use identical observed sequences for every controller. The acting
// receiver during recording is the original learner. No action taken
// inside the timed loop can change the next input or shorten a clip.
import assert from 'node:assert/strict'
import { cpus } from 'node:os'
import { TICK_HZ } from '../../src/types.ts'
import type { Attention } from './attention.ts'
import { decisionTicks, opening, play } from './drill.ts'
import { learned } from './frozen.ts'
import { capture, memory, normal } from './perception.ts'
import type { receive } from './players.ts'
import type { Model } from './policy.ts'

type Profile = { make: () => Attention, model: Model, selected: number | string, plan?: () => typeof receive }
const modes = ['policy', 'withPerception', 'withPlan'] as const
const copies = 22, openings = 128
const clips = Array.from({ length: openings }, (_, i) => {
  const { frames, outcome } = play(opening(47_000_000 + i), learned(), { record: true })
  return frames.filter(f => f.tick / TICK_HZ < (outcome.touch ?? outcome.end))
})
const decisions = copies * clips.reduce((s, c) => s + Math.ceil(c.length / decisionTicks), 0)
const frames = copies * clips.reduce((s, c) => s + c.length, 0)

function batch(profile: Profile, mode: number) {
  let gaze = 0, targets = 0
  for (const clip of clips) {
    const minds = Array.from({ length: copies }, () => profile.make())
    const trackers = mode ? Array.from({ length: copies }, () => memory()) : []
    const plans = mode === 2 ? Array.from({ length: copies }, () => profile.plan!()) : []
    const { x, y } = clip[0].mind.self
    const home = { x, y }
    for (const f of clip) {
      const observe = f.tick % decisionTicks === 0
      if (!mode && !observe) continue
      const [passer, self, defender] = f.players
      for (let i = 0; i < copies; i++) {
        const mind = mode
          ? trackers[i](f.tick, capture({ passer, self, defender, ball: f.ball }, f.mind.gaze, normal)) : f.mind
        if (observe) gaze = Math.imul(gaze, 31) + minds[i].decide(mind, f.tick / decisionTicks) | 0
        if (plans.length) {
          const p = plans[i](mind, home, false, {}).target
          targets = Math.imul(targets, 31) + Math.round(1000 * (p.x + p.y)) | 0
        }
      }
    }
  }
  return { gaze, targets }
}

function metrics(ms: number[]) {
  const sorted = [...ms].sort((a, b) => a - b), medianMs = sorted[Math.floor(ms.length / 2)]
  return { ms, medianMs, medianUsPerDecision: medianMs * 1000 / decisions,
    msPerSimSecondFor22: medianMs * TICK_HZ * copies / frames }
}

export function benchmark(profiles: Record<string, Profile>) {
  const tests = Object.entries(profiles).flatMap(([key, p]) => {
    const trials = modes.slice(0, p.plan ? 3 : 2).map((name, mode) =>
      ({ key, p, name, mode, expected: batch(p, mode), ms: [] as number[] }))
    for (const t of trials) assert.equal(t.expected.gaze, trials[0].expected.gaze)
    return trials
  })
  // Alternate ordering across repeats. Each test above already warmed up.
  for (let i = 0; i < 5; i++) {
    for (const t of i % 2 ? tests.toReversed() : tests) {
      const start = performance.now()
      const result = batch(t.p, t.mode)
      t.ms.push(performance.now() - start)
      assert.deepEqual(result, t.expected)
    }
  }
  return Object.fromEntries(Object.entries(profiles).map(([key, { model, selected }]) => {
    const rows = tests.filter(t => t.key === key)
    return [key, {
      cpu: cpus()[0].model, node: process.version, arch: process.arch, platform: process.platform,
      copies, openings, frames, decisions, checksum: rows[0].expected.gaze, selected,
      targetChecksum: rows[2]?.expected.targets, bytes: JSON.stringify(model).length,
      trees: model.trees.length, nodes: model.trees.flat().length,
      ...Object.fromEntries(rows.map(t => [t.name, metrics(t.ms)])),
    }]
  }))
}
