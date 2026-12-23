import test from 'node:test'
import assert from 'node:assert/strict'
import { path, recording, tape, scripts } from './path.ts'

test('steering uses the command prefix alone across all recorded drills', () => {
  for (const name in scripts) {
    const commands = tape(name)
    for (const mode of [0, 1, 2]) {
      const split = Math.floor(commands.length * 0.63)
      assert.deepEqual(path(commands.slice(0, split), mode), path(commands, mode).slice(0, split))
    }
  }
})
test('steering differences never move the reference ball or contact times', () => {
  const cues = tape('Continuous drill')
  const ref = recording(path(cues, 0), cues)
  assert.equal(ref.events.length, 3)
  for (const mode of [1, 2]) {
    const other = recording(path(cues, mode), cues)
    assert.notDeepEqual(other.frames, ref.frames)
    assert.deepEqual(other.balls, ref.balls)
    assert.deepEqual(other.events, ref.events)
  }
})
