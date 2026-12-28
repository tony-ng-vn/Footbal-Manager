import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { createHistoryRange } from '../tools/history-range.ts'
import { readHistory, readUpdate } from '../src/training-history.ts'

test('an update retries a broken body once, without retrying HTTP or JSON errors', async t => {
  const read = () => readUpdate(7, new AbortController().signal, { open: true })
  let attempts = 0
  let reply = () => new Response(new ReadableStream({
    start(body) { body.error(new TypeError('disconnected')) },
  }))
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, '/updates/7')
    attempts++
    return attempts === 1 ? reply() : Response.json({ id: 'run' })
  })
  assert.deepEqual(await read(), { id: 'run' })
  assert.equal(attempts, 2)
  for (reply of [() => new Response('{}', { status: 404 }), () => new Response('{')]) {
    attempts = 0
    await assert.rejects(read())
    assert.equal(attempts, 1)
  }
})

test('an update bounds silence on both attempts, before headers and between chunks', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const signals: AbortSignal[] = []
  t.mock.method(globalThis, 'fetch', async (_: string, options: RequestInit) => {
    const signal = options.signal!
    signals.push(signal)
    if (signals.length === 1) return new Promise((_, reject) => {
      signal.onabort = () => reject(signal.reason)
    })
    return new Response(new ReadableStream({
      start(body) { body.enqueue(new TextEncoder().encode('{')) },
    }))
  })
  const rejected = assert.rejects(readUpdate(1, new AbortController().signal, { open: true }), { name: 'TimeoutError' })
  t.mock.timers.tick(5000)
  await setImmediate()
  assert.equal(signals.length, 2)
  assert.equal(signals[1].aborted, false)
  t.mock.timers.tick(5000)
  await rejected
  assert.equal(signals.length, 2)
  assert(signals.every(signal => signal.aborted))
})

for (const action of ['close', 'replace']) {
  test('a failed transfer cannot retry after ' + action, async t => {
    const request = new AbortController()
    const view = { open: true }
    const fetch = t.mock.method(globalThis, 'fetch', async () => {
      if (action === 'close') view.open = false
      else request.abort()
      throw new TypeError('disconnected')
    })
    await assert.rejects(readUpdate(1, request.signal, view), { name: 'AbortError' })
    assert.equal(fetch.mock.callCount(), 1)
  })
}

test('a long visible download rechecks on progress without overlapping or rejecting an append', async t => {
  const page = Object.assign(new EventTarget(), { hidden: false })
  const live = { id: 'run', epoch: 0, time: 1 }
  let now = 0, checks = 0
  let release!: () => void
  let body: ReadableStreamDefaultController<Uint8Array>
  t.mock.method(performance, 'now', () => now)
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    if (url === '/live') {
      checks++
      if (checks === 1) await new Promise<void>(resolve => { release = resolve })
      return Response.json(checks === 1 ? { ...live, epoch: 1, time: 2 } : { ...live, id: 'new' })
    }
    return new Response(new ReadableStream({
      start(controller) {
        body = controller
        options.signal!.onabort = () => controller.error(options.signal!.reason)
      },
    }))
  })
  const pending = readHistory('/steps', live, [], { url: '/live', page })
  const chunk = async (ms: number) => {
    now = ms
    body.enqueue(new TextEncoder().encode(' '))
    await setImmediate()
  }
  await chunk(14999)
  assert.equal(checks, 0)
  await chunk(15000)
  assert.equal(checks, 1)
  page.dispatchEvent(new Event('visibilitychange'))
  assert.equal(checks, 1)
  release()
  await chunk(29999)
  assert.equal(checks, 1)
  page.hidden = true
  await chunk(30000)
  assert.equal(checks, 1)
  page.hidden = false
  await chunk(30001)
  assert.equal(checks, 2)
  assert.equal(await pending, undefined)
})

test('returning to a tab interrupts only a confirmed replacement of the pending history', async t => {
  const page = Object.assign(new EventTarget(), { hidden: true })
  const live = { id: 'run', epoch: 1, time: 10 }
  const previous = [{ epoch: 0 }]
  const poll = () => readHistory('/steps', live, previous, { url: '/live', page })
  const notify = () => page.dispatchEvent(new Event('visibilitychange'))
  let checks = 0, next: unknown
  let signal: AbortSignal
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    if (url === '/live') {
      checks++
      return Response.json(next)
    }
    signal = options.signal!
    return new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"id":"run",'))
        signal.onabort = () => controller.error(signal.reason)
      },
    }))
  })
  const pending = poll()
  await setImmediate()
  notify()
  assert.equal(checks, 0)
  page.hidden = false
  for (next of [null, { id: 'other' }, live, { ...live, epoch: 2, time: 20 }]) {
    notify()
    notify()
    await setImmediate()
    assert.equal(signal!.aborted, false)
  }
  assert.equal(checks, 4)
  next = { ...live, id: 'other' }
  notify()
  assert.equal(await pending, undefined)
  assert.equal(signal!.aborted, true)
  notify()
  assert.equal(checks, 5)

  const retry = poll()
  next = { ...live, time: 20 }
  notify()
  assert.equal(await retry, undefined)
  assert.equal(signal!.aborted, true)
  assert.deepEqual(previous, [{ epoch: 0 }])
})

test('history can take more than five seconds while headers and bytes keep arriving', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  // Node's native AbortSignal.timeout otherwise ignores the test clock.
  t.mock.method(AbortSignal, 'timeout', (ms: number) => {
    const request = new AbortController()
    setTimeout(() => request.abort(), ms)
    return request.signal
  })
  let body: ReadableStreamDefaultController<Uint8Array>
  let signal: AbortSignal
  t.mock.method(globalThis, 'fetch', async (_: string, options: RequestInit) => {
    signal = options.signal!
    t.mock.timers.tick(4000)
    return new Response(new ReadableStream({ start(controller) { body = controller } }))
  })
  const result = readHistory('/steps.json', { id: 'run', epoch: 0 }, [])
  for (const part of ['{"id":"run",', '"snapshots":[{"epoch":0}]}']) {
    await setImmediate()
    t.mock.timers.tick(4000)
    assert.equal(signal!.aborted, false)
    body!.enqueue(new TextEncoder().encode(part))
  }
  body!.close()
  assert.deepEqual(await result, [{ epoch: 0 }])
  t.mock.timers.tick(5000)
  assert.equal(signal!.aborted, false)
})

test('a stall before or after headers aborts the request and retries the same missing epoch', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const previous = [{ epoch: 0 }]
  const poll = () => readHistory('/stopping/steps.json', { id: 'run', epoch: 1 }, previous)
  let attempt = 0
  let signal: AbortSignal
  t.mock.method(globalThis, 'fetch', async (_: string, options: RequestInit) => {
    assert.equal(new Headers(options.headers).get('X-Training-Epochs'), '1-1')
    signal = options.signal!
    if (++attempt === 1) return new Promise((_, reject) => {
      signal.onabort = () => reject(signal.reason)
    })
    if (attempt === 2) return new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"id":'))
        signal.onabort = () => controller.error(signal.reason)
      },
    }))
    return Response.json({ id: 'run', from: 1, snapshots: [{ epoch: 1 }] })
  })
  for (let i = 0; i < 2; i++) {
    const rejected = assert.rejects(poll(), { name: 'TimeoutError' })
    await setImmediate()
    t.mock.timers.tick(5000)
    assert.equal(signal!.aborted, true)
    await rejected
  }
  assert.deepEqual(await poll(), [{ epoch: 0 }, { epoch: 1 }])
  assert.deepEqual(previous, [{ epoch: 0 }])
})

test('only contiguous checkpoints from the advertised run extend a review', async t => {
  const live = { id: 'run', epoch: 3 }
  const rows = [0, 1, 2, 3, 4].map(epoch => ({ epoch }))
  const previous = rows.slice(0, 2)
  let body: unknown
  t.mock.method(globalThis, 'fetch', async (_: string, options: RequestInit) => {
    assert.equal(new Headers(options.headers).get('X-Training-Epochs'), '2-3')
    return Response.json(body)
  })
  const poll = () => readHistory('/steps.json', live, previous)
  for (body of [
    null,
    { id: 'old', snapshots: rows },
    { id: 'run', from: 1, snapshots: rows.slice(1) },
    { id: 'run', from: 2, snapshots: [rows[2]] },
    { id: 'run', from: 2, snapshots: [rows[2], rows[4]] },
  ]) assert.equal(await poll(), null)

  body = { id: 'run', from: 2, snapshots: rows.slice(2, 4) }
  assert.deepEqual(await poll(), rows.slice(0, 4))
  body = { id: 'run', snapshots: rows } // Older server already published epoch 4.
  assert.deepEqual(await poll(), rows.slice(0, 4))
  assert.deepEqual(previous, [{ epoch: 0 }, { epoch: 1 }])
})

test('a large reconnect can append more rows than a function argument list allows', async t => {
  const snapshots = Array.from({ length: 140000 }, (_, i) => ({ epoch: i + 1 }))
  t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'run', from: 1, snapshots }))
  const rows = await readHistory('/stopping/steps.json', { id: 'run', epoch: snapshots.length }, [{ epoch: 0 }])
  assert.equal(rows?.length, snapshots.length + 1)
  assert.equal(rows?.at(-1)?.epoch, snapshots.length)
})

test('an append verifies the whole accepted prefix, even when only an early row changed', async t => {
  const snapshots = [1, 2, 3, 4].map((score, epoch) => ({ epoch, score }))
  const historyRange = createHistoryRange()
  const ranges: number[] = []
  t.mock.method(globalThis, 'fetch', async (_: string, options: RequestInit) => {
    const headers = new Headers(options.headers)
    const data = historyRange(Buffer.from(JSON.stringify({ id: 'run', snapshots })),
      headers.get('X-Training-Epochs')!, headers.get('X-Training-Prefix') ?? undefined)
    if (data) ranges.push(JSON.parse(data).snapshots.length)
    return new Response(data ?? 'null')
  })
  const poll = (epoch: number, previous: typeof snapshots) => readHistory('/steps.json', { id: 'run', epoch }, previous)
  const first = await poll(1, [])
  const prior = await poll(2, first!)
  assert.deepEqual(prior, snapshots.slice(0, 3))
  snapshots[0].epoch = 1
  assert.equal(await poll(3, prior!), null)
  snapshots[0] = { epoch: 0, score: 9 }
  assert.deepEqual(await poll(3, prior!), snapshots)
  assert.equal(prior![0].score, 1)
  assert.deepEqual(ranges, [2, 1, 4])
})

test('a warm reader and a cold reader agree after skipped epochs and nested edits', () => {
  const rows = [0, 1, 2, 3].map(epoch => ({ epoch, weights: { w: [[epoch, 1]] }, hits: '01' }))
  const file = () => Buffer.from(JSON.stringify({ id: 'run', snapshots: rows }))
  const warm = createHistoryRange()
  const prefix = JSON.parse(warm(file(), '0-1')!).revision
  const append = () => {
    const data = warm(file(), '2-3', prefix)
    assert.equal(data, createHistoryRange()(file(), '2-3', prefix))
    return JSON.parse(data!).snapshots
  }
  assert.deepEqual(append(), rows.slice(2))
  warm(file(), '0-1')
  rows[0].weights.w[0][1] = 2
  assert.deepEqual(append(), rows)
})

test('only identical history requests share a serialized reply', t => {
  const history = createHistoryRange()
  const file = '{"id":"run","snapshots":[{"epoch":0,"score":1},{"epoch":1}]}'
  const prefix = JSON.parse(history(Buffer.from(file), '0-0')!).revision
  const append = history(Buffer.from(file), '1-1', prefix)
  const parse = t.mock.method(JSON, 'parse')
  assert.equal(history(Buffer.from(file), '1-1', prefix), append)
  assert.equal(parse.mock.callCount(), 0)
  parse.mock.restore()

  const corrected = file.replace('"score":1', '"score":2')
  for (const [text, range, revision] of [
    [file, '1-1', 'unknown'], [file, '1-1'], [file, '0-1'], [file, '1-1', prefix],
    [corrected, '1-1', prefix], [corrected.replace('"epoch":0', '"epoch":9'), '1-1', prefix],
  ]) {
    const bytes = Buffer.from(text)
    assert.equal(history(bytes, range, revision), createHistoryRange()(bytes, range, revision))
  }
})

test('a malformed replacement matching the previous fingerprint must still fail parsing', () => {
  const history = createHistoryRange()
  const snapshots = [{ epoch: 0 }, { epoch: 1, hits: '0'.repeat(1024 * 1024) }]
  const file = Buffer.from(JSON.stringify({ id: 'trial', snapshots }))
  assert.ok(history(file, '0-0'))
  const replacement = Buffer.from(hash('sha256', file, 'base64url'))
  assert.throws(() => history(replacement, '0-0'), SyntaxError)
})

test('large histories reuse small replies before decoding and detect same-size corrections', t => {
  const history = createHistoryRange()
  const snapshots = [{ epoch: 0, hits: '0'.repeat(1024 * 1024) }, { epoch: 1, hits: '1' }]
  const file = () => Buffer.from(JSON.stringify({ id: 'run', snapshots }))
  const prefix = JSON.parse(history(file(), '0-0')!).revision
  const append = history(file(), '1-1', prefix)
  assert.deepEqual(JSON.parse(append!).snapshots, [snapshots[1]])

  const next = file()
  const decode = t.mock.method(next, 'toString')
  assert.equal(history(next, '1-1', prefix), append)
  assert.equal(decode.mock.callCount(), 0)
  snapshots[0].hits = '1' + snapshots[0].hits.slice(1)
  const corrected = file()
  assert.deepEqual(JSON.parse(history(corrected, '1-1', prefix)!).snapshots, snapshots)
  // A replacement containing the complete history exceeds the reply budget.
  const repeat = t.mock.method(corrected, 'toString')
  history(corrected, '1-1', prefix)
  assert.equal(repeat.mock.callCount(), 1)
})
