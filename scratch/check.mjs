import { readFileSync } from 'node:fs'
import { trial } from './stride.ts'
import assert from 'node:assert/strict'
const read = (f) => new Uint8Array(readFileSync('public/' + f)).buffer
const inputs = [
  read('stride.wasm'),
  read('actions.bin'),
  JSON.parse(readFileSync('public/human.json')).frames,
]
for (let i = 0; i < 3; i++) {
  const r = await trial(...inputs, i)
  assert.deepEqual(r, await trial(...inputs, i))
  assert(r.frames.every((f) => [...f.points.flat(), ...f.q.flat(), ...f.ball].every(Number.isFinite)))
  console.log(i, r.events.length, r.events.slice(0, 2), r.frames.at(-1).points[0])
  if (i === 2)
    for (let f of r.frames.filter((f) => f.k > 365 && f.k < 393)) console.log(f.k, f.points[21], f.ball)
}
