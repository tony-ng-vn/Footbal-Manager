// Run only in the temporary export of the controller that made the recording.
import assert from 'node:assert/strict'
import { match } from '../../../src/eleven/match.ts'
import { load, eyes } from './recording.ts'
import { image } from './sightings.ts'

const data = load(process.argv[2])
assert.equal(data.frames.length, 1201)
assert.equal(data.events.length, 165)
const readers = eyes(data)
const current = new Map()
const events = []
const wire = value => JSON.parse(JSON.stringify(value))
// Before the first motor step the live runner can lack its cosmetic speed.
// Match the recorder's derived speed without changing either velocity.
const tracks = ({ tick, self, ball, others }) => wire({ tick, ball, others,
  self: { ...self, speed: self.speed ?? Math.hypot(self.vx, self.vy) } })
let checked = 0
for (const sample of match(structuredClone(data.config), {
  seconds: (data.frames.length - 1) / data.hz,
  observe(view) {
    assert.ok(!current.has(view.self.id))
    current.set(view.self.id, tracks(view))
  },
})) {
  const frame = data.frames[sample.frame.tick]
  assert.deepEqual(wire(sample.frame), frame)
  events.push(...sample.events)
  assert.equal(current.size, readers.length)
  for (const [i, p] of frame.players.entries()) {
    const { view } = readers[i](image(frame, p), false)
    assert.deepEqual(tracks(view), current.get(p.id))
    checked++
  }
  current.clear()
}
assert.deepEqual(wire(events), data.events)
assert.equal(checked, data.frames.length * 22)
console.log('Matched', checked, 'private player and ball observations,', data.frames.length, 'frames and', events.length, 'events.')
