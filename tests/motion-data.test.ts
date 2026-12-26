import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { unpackMotion } from '../src/body/motion-data.ts'
import { loadMotion, loadMovements } from '../src/body/movement.ts'
import { packMotion } from '../tools/pack-motion.ts'

test('a broken motion body gets one fresh download from the same URL', async t => {
  const requests: [string, RequestCache?][] = []
  t.mock.method(globalThis, 'fetch', async (url: string, options?: RequestInit) => {
    requests.push([url, options?.cache])
    if (requests.length === 1) return new Response(new ReadableStream({
      start(controller) { controller.enqueue(Uint8Array.of(1)) },
      pull(controller) { controller.error(new TypeError('Connection reset')) },
    }))
    return new Response(Uint8Array.of(2, 3))
  })
  const buffer = await loadMotion('recordings', 'Missing recordings')
  assert.deepEqual(new Uint8Array(buffer), Uint8Array.of(2, 3))
  assert.deepEqual(requests, [['/motion/recordings.bin', undefined], ['/motion/recordings.bin', 'reload']])
})

test('motion download stops after the second network failure', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Offline') })
  await assert.rejects(loadMovements(), /Offline/)
  assert.equal(request.mock.callCount(), 2)
})

test('motion HTTP errors, cancellation and malformed files are final', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))
  await assert.rejects(loadMovements(), /Could not load player movement/)
  request.mock.mockImplementation(async () => { throw new DOMException('Cancelled', 'AbortError') })
  await assert.rejects(loadMovements(), { name: 'AbortError' })
  request.mock.mockImplementation(async () => new Response(Uint8Array.of(0)))
  await assert.rejects(loadMovements(), RangeError)
  assert.equal(request.mock.callCount(), 3)
})

for (const name of ['actions', 'recordings']) {
  test(`packed ${name} restore the full generator output`, () => {
    const raw = readFileSync(`public/motion/${name}.bin`)
    const packed = packMotion(raw)
    assert(packed.length < raw.length)
    assert.deepEqual(Buffer.from(unpackMotion(packed)), raw)
    assert.throws(() => packMotion(raw.subarray(0, -2)), RangeError)
    assert.throws(() => unpackMotion(packed.subarray(0, -1)), RangeError)
    assert.throws(() => unpackMotion(Buffer.concat([packed, Buffer.of(0)])), RangeError)
  })
}

test('motion packing respects byte offsets, escapes and full signed wraparound', () => {
  const header = Buffer.from(JSON.stringify({ clips: { test: 3 }, segments: [] }))
  const values = [-128, -127, 127, 128, 0, 32767, -32768]
  const raw = Buffer.alloc(1 + 4 + header.length + 6 * values.length).subarray(1)
  raw.writeUInt32LE(header.length)
  header.copy(raw, 4)
  for (let i = 0; i < 3; i++) {
    values.reverse().forEach((value, j) =>
      raw.writeInt16LE(value, 4 + header.length + 2 * (i * values.length + j)))
  }
  const packed = Buffer.concat([Buffer.of(0), packMotion(raw), Buffer.of(0)]).subarray(1, -1)
  assert.deepEqual(Buffer.from(unpackMotion(packed)), raw)
  assert.throws(() => unpackMotion(packed.subarray(0, 3)), RangeError)
  raw.fill(0, 4 + header.length)
  const incomplete = packMotion(raw)
  incomplete[incomplete.length - 1] = 128 // escape without the following int16
  assert.throws(() => unpackMotion(incomplete), RangeError)
  raw.writeUInt32LE(raw.length)
  assert.throws(() => packMotion(raw), RangeError)
})

test('invalid frame counts fail before allocating decoded samples', () => {
  for (const count of [-1, 0.5, Number.MAX_SAFE_INTEGER]) {
    const header = Buffer.from(JSON.stringify({ clips: { test: count }, segments: [] }))
    const packed = Buffer.concat([Buffer.alloc(4), header, Buffer.alloc(7)])
    packed.writeUInt32LE(header.length)
    assert.throws(() => unpackMotion(packed), RangeError)
  }
})
