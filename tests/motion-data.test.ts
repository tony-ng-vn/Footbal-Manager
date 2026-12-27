import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { motionChecksum, motionLayout, unpackMotion } from '../src/body/motion-data.ts'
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

for (const gap of [5750, 8500]) {
  test(`motion tolerates ${gap} ms gaps before headers and between chunks`, async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const bytes = readFileSync('public/motion/actions.bin')
    const attempts: RequestInit[] = []
    let body: ReadableStreamDefaultController<Uint8Array>
    t.mock.method(globalThis, 'fetch', async (_: string, options: RequestInit) => {
      attempts.push(options)
      t.mock.timers.tick(gap)
      options.signal!.throwIfAborted()
      return new Response(new ReadableStream({
        start(controller) {
          body = controller
          body.enqueue(bytes.subarray(0, 4096))
        },
      }))
    })
    const loading = loadMotion('actions', 'Missing motion')
    await setImmediate()
    t.mock.timers.tick(gap)
    assert.equal(attempts.at(-1)!.signal!.aborted, false)
    body!.enqueue(bytes.subarray(4096))
    body!.close()
    assert.deepEqual(Buffer.from(await loading), bytes)
    assert.deepEqual(attempts.map(a => a.cache), gap === 5750 ? [undefined] : [undefined, 'reload'])
  })
}

test('motion retries a silent connection once and gives up on a stalled body', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const attempts: RequestInit[] = []
  t.mock.method(globalThis, 'fetch', async (_: string, options: RequestInit) => {
    attempts.push(options)
    const signal = options.signal!
    if (attempts.length === 1) return new Promise((_, reject) => {
      signal.onabort = () => reject(signal.reason)
    })
    return new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(Uint8Array.of(1))
        signal.onabort = () => controller.error(signal.reason)
      },
    }))
  })
  const failed = assert.rejects(loadMovements(), /stalled/)
  t.mock.timers.tick(7000)
  await setImmediate()
  assert.deepEqual(attempts.map(a => a.cache), [undefined, 'reload'])
  t.mock.timers.tick(14000)
  await failed
  assert.deepEqual(attempts.map(a => a.signal?.aborted), [true, true])
})

for (const [name, status] of [['actions', 502], ['recordings', 504]] as const) {
  test(`${name} get one fresh download after HTTP ${status}`, async t => {
    const request = t.mock.method(globalThis, 'fetch', async () => new Response(Uint8Array.of(1)))
    request.mock.mockImplementationOnce(async () => new Response(null, { status }))
    assert.deepEqual(new Uint8Array(await loadMotion(name, 'Unavailable')), Uint8Array.of(1))
    const url = `/motion/${name}.bin`
    assert.deepEqual(request.mock.calls.map(({ arguments: [path, init] }) => [path, init?.cache]),
      [[url, undefined], [url, 'reload']])
  })
}

test('gateway and network failures share the same motion retry', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 502 }))
  await assert.rejects(loadMovements(), /Could not load player movement/)
  assert.equal(request.mock.callCount(), 2)
  request.mock.mockImplementationOnce(async () => { throw new TypeError('Offline') })
  await assert.rejects(loadMovements(), /Could not load player movement/)
  assert.equal(request.mock.callCount(), 4)
})

test('other HTTP errors, explicit delays, cancellation and malformed files are final', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))
  await assert.rejects(loadMovements(), /Could not load player movement/)
  request.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  await assert.rejects(loadMovements(), /Could not load player movement/)
  request.mock.mockImplementation(async () => new Response(null, { status: 502, headers: { 'Retry-After': '60' } }))
  await assert.rejects(loadMovements(), /Could not load player movement/)
  request.mock.mockImplementation(async () => { throw new DOMException('Cancelled', 'AbortError') })
  await assert.rejects(loadMovements(), { name: 'AbortError' })
  request.mock.mockImplementation(async () => new Response(Uint8Array.of(0)))
  await assert.rejects(loadMovements(), RangeError)
  assert.equal(request.mock.callCount(), 5)
})

for (const name of ['actions', 'recordings']) {
  test(`packed ${name} restore the full generator output`, () => {
    const raw = readFileSync(`public/motion/${name}.bin`)
    const packed = packMotion(raw)
    const expected = motionChecksum(raw)
    assert(packed.length < raw.length)
    assert.deepEqual(Buffer.from(unpackMotion(packed, expected)), raw)
    assert.throws(() => packMotion(raw.subarray(0, -2)), RangeError)
    assert.throws(() => unpackMotion(packed.subarray(0, -1), expected), RangeError)
    assert.throws(() => unpackMotion(Buffer.concat([packed, Buffer.of(0)]), expected), /trailing/)
    assert.throws(() => unpackMotion(raw, expected), RangeError)
  })

  test(`packed ${name} reject a stale revision and a corrupted difference`, () => {
    const raw = readFileSync(`public/motion/${name}.bin`)
    const packed = packMotion(raw)
    const expected = motionChecksum(raw)
    const { start } = motionLayout(raw)
    raw[start] ^= 1
    const changed = packMotion(raw)
    assert.deepEqual(Buffer.from(unpackMotion(changed, motionChecksum(raw))), raw)
    assert.throws(() => unpackMotion(changed, expected), /does not match/)
    packed[packed.indexOf(0, start)] ^= 1
    assert.throws(() => unpackMotion(packed, expected), /does not match/)
  })
}

test('motion packing respects byte offsets, escapes and full signed wraparound', () => {
  const header = Buffer.from(JSON.stringify({ clips: { test: 3 }, segments: [], scale: 1, hz: 30 }))
  const values = [-128, -127, 127, 128, 0, 32767, -32768]
  const raw = Buffer.alloc(1 + 4 + header.length + 6 * values.length).subarray(1)
  raw.writeUInt32LE(header.length)
  header.copy(raw, 4)
  for (let i = 0; i < 3; i++) {
    values.reverse().forEach((value, j) =>
      raw.writeInt16LE(value, 4 + header.length + 2 * (i * values.length + j)))
  }
  const packed = Buffer.concat([Buffer.of(0), packMotion(raw), Buffer.of(0)]).subarray(1, -1)
  assert.deepEqual(Buffer.from(unpackMotion(packed, motionChecksum(raw))), raw)
  assert.throws(() => unpackMotion(packed.subarray(0, 3), motionChecksum(raw)), RangeError)
  raw.fill(0, 4 + header.length)
  const incomplete = packMotion(raw)
  incomplete[incomplete.length - 1] = 128 // escape without the following int16
  assert.throws(() => unpackMotion(incomplete, motionChecksum(raw)), RangeError)
  raw.writeUInt32LE(raw.length)
  assert.throws(() => packMotion(raw), RangeError)
})

test('invalid frame counts fail before allocating decoded samples', () => {
  for (const count of [-1, 0.5, Number.MAX_SAFE_INTEGER]) {
    const header = Buffer.from(JSON.stringify({ clips: { test: count }, segments: [], scale: 1, hz: 30 }))
    const packed = Buffer.concat([Buffer.alloc(4), header, Buffer.alloc(7)])
    packed.writeUInt32LE(header.length)
    assert.throws(() => unpackMotion(packed, 0), /frame count|Truncated motion data/)
  }
})

test('the packer rejects invalid scales and sample rates at the source', () => {
  for (const name of ['actions', 'recordings']) {
    const raw = readFileSync(`public/motion/${name}.bin`)
    for (const field of ['scale', 'hz']) {
      const invalid = Buffer.from(raw)
      const key = '"' + field + '":'
      const offset = raw.indexOf(key) + key.length
      invalid.fill(' ', offset, offset + String(parseInt(raw.toString('utf8', offset), 10)).length)
      invalid.write('0', offset)
      assert.throws(() => packMotion(invalid), /scale|sample rate/)
    }
  }
})
