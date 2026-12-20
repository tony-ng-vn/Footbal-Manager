import assert from 'node:assert/strict'
import { test } from 'node:test'
import { opening, play } from './drill.ts'
import { capture, memory, normal } from './perception.ts'
import { features, controller, type Model } from './policy.ts'

test('side features are mirrored and contain no cue to a hidden opening side', () => {
  const s = opening(47000002)
  const frame = (sign: number) => capture({ self: s.receiver, passer: s.passer, ball: s.ball.position,
    defender: { x: s.receiver.x + 1, y: s.receiver.y + sign } }, Math.PI, normal)
  const x = features()(memory()(0, frame(1)))
  const y = features()(memory()(0, frame(-1)))
  assert.deepEqual(x, y)
  assert.ok(x[0].every((v, i) => v === x[1][i] && Number.isFinite(v)))
})

test('zero advantage leaves attention on the estimated ball and a missing track is finite', () => {
  const zero: Model = { trees: [[[-1, 0, -1, -1]]] }
  const actor = controller(zero)
  const mind = { self: opening(47000002).receiver, gaze: 0 }
  assert.ok(features()(mind).flat().every(Number.isFinite))
  assert.equal(actor.decide(mind, 0), 0)
  assert.equal(play(opening(47000003), controller(zero)).outcome.scans.length, 0)
})

test('a repeated empty look changes sector memory without revealing a rival', () => {
  const encode = features()
  const self = opening(47000012).receiver
  const before = encode({ self, gaze: self.facing })
  encode({ self, gaze: self.facing + 1 })
  const after = encode({ self, gaze: self.facing })
  assert.deepEqual(before[0].slice(0, 7), after[0].slice(0, 7))
  assert.notDeepEqual(after[0], after[1])
})
