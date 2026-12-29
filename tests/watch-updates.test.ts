import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { get, type IncomingMessage } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buffer } from 'node:stream/consumers'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { createServer } from 'vite'
import { readUpdate } from '../src/training-history.ts'
import config from '../vite.config.ts'

test('large Watch updates and training histories negotiate gzip and preserve the original JSON', async t => {
  const cwd = process.cwd()
  const root = await mkdtemp(join(tmpdir(), 'watch-updates-'))
  process.chdir(root)
  t.after(async () => {
    process.chdir(cwd)
    await rm(root, { recursive: true, force: true })
  })
  const large = JSON.stringify({ hits: '01'.repeat(50000) })
  await mkdir('artifacts/intelligence', { recursive: true })
  await writeFile('artifacts/intelligence/updates-1.json', large)
  await writeFile('artifacts/intelligence/updates-2.json', '{}')
  // The first range crosses 64 KiB in UTF-8 bytes, but not in string length.
  const snapshots = [{ epoch: 0, label: '\u20ac'.repeat(23000) }, { epoch: 1 }]
  const history = JSON.stringify({ id: 'run', snapshots })
  await mkdir('artifacts/stopping/repeated-17', { recursive: true })
  await writeFile('artifacts/intelligence/steps.json', history)
  await writeFile('artifacts/stopping/repeated-17/steps.json', history)
  const server = await createServer({
    ...config({ command: 'serve', mode: 'development' }), configFile: false,
    server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  t.after(() => server.close())
  await server.listen()

  async function download(path: string, encoding?: string, compressed = false, extra: Record<string, string> = {}) {
    const headers = encoding === undefined ? extra : { ...extra, 'Accept-Encoding': encoding }
    const response = await new Promise<IncomingMessage>((resolve, reject) =>
      get(new URL(path, server.resolvedUrls!.local[0]), { headers }, resolve).on('error', reject))
    const bytes = await buffer(response)
    assert.equal(response.statusCode, 200)
    assert.equal(response.headers['cache-control'], 'no-store')
    assert.equal(response.headers['content-encoding'], compressed ? 'gzip' : undefined)
    assert.equal(response.headers['x-watch-update'], undefined)
    const body = compressed ? gunzipSync(bytes) : bytes
    if (body.length >= 64 * 1024) {
      const vary = response.headers.vary?.split(/,\s*/)
      assert(vary?.includes('Origin') && vary.includes('Accept-Encoding'))
    }
    if (compressed) assert(bytes.length < body.length)
    return body.toString()
  }

  // A new reader can reopen a history too large to keep as normalized text.
  const steps = 'artifacts/intelligence/steps.json'
  const rows = [{ epoch: 0, score: 2 }, { epoch: 1, hits: '1'.repeat(1024 * 1024) }]
  const publish = (end = '\n') => writeFile(steps, JSON.stringify({ id: 'run', snapshots: rows }) + end)
  const reopen = (gzip = true) => download('/steps.json', 'gzip', gzip, { 'X-Training-Epochs': '0-1' })
  await publish()
  const initial = await reopen()
  const parses = t.mock.method(JSON, 'parse')
  const parsedHistory = () => parses.mock.calls.some(call => call.arguments[0].length > 1024 * 1024)
  assert.equal(await reopen(), initial)
  assert.equal(parsedHistory(), false)
  rows[0].score = 3
  await publish()
  const corrected = await reopen()
  assert.deepEqual(JSON.parse(corrected).snapshots, rows)

  // Drop a stale candidate even when the replacement cannot be parsed.
  await publish('!')
  assert.equal(await reopen(false), 'null')
  await publish()
  parses.mock.resetCalls()
  assert.equal(await reopen(), corrected)
  assert.equal(parsedHistory(), true)

  // A short read can displace the verified prefix needed for the next append.
  const short = await download('/steps.json', 'gzip', false, { 'X-Training-Epochs': '0-0' })
  assert.deepEqual(JSON.parse(short).snapshots, rows.slice(0, 1))
  assert.equal(await reopen(), corrected)
  const prefix = JSON.parse(corrected).revision
  rows.push({ epoch: 2, score: 4 })
  await publish()
  parses.mock.resetCalls()
  const suffix = await download('/steps.json', 'gzip', false, {
    'X-Training-Epochs': '2-2', 'X-Training-Prefix': prefix,
  })
  parses.mock.restore()
  assert.equal(parsedHistory(), false)
  assert.deepEqual(JSON.parse(suffix).snapshots, [rows[2]])
  await writeFile(steps, history)

  assert.equal(await download('/updates/1', 'br, GZip; q=0.5', true), large)
  assert.equal(await download('/updates/1', '*', true), large)
  for (const encoding of [undefined, 'br', 'gzip;q=0, *', 'identity, gzip;q=0.2']) {
    assert.equal(await download('/updates/1', encoding), large)
  }
  assert.equal(await download('/updates/2', 'gzip'), '{}')
  assert.equal(await download('/updates/3', 'gzip'), 'null')
  // A direct download and an older reader still see the trainer's original bytes.
  const row = Array.from({ length: 146 }, (_, i) => Math.fround((i + 1) / 147))
  const weights = { w1: [row], b1: [1], w2: [[2]], b2: [3] }
  const batch = { gradient: row, m: row, v: row, weights, indices: [17], loss: 0.1 }
  const raw = JSON.stringify({ id: 'run', lr: 0.01, batches: Array(8).fill(batch) }).replace('"b1":[1]', '"b1":[-0]')
  const file = 'artifacts/intelligence/updates-4.json'
  await writeFile(file, raw)
  const optIn = { 'X-Watch-Update': 'f32' }
  assert.equal(await download('/updates/4', 'gzip', true), raw)
  assert.equal(await download('/updates/4', 'identity', false, optIn), raw)
  const request = globalThis.fetch
  t.mock.method(globalThis, 'fetch', async (path: string, init: RequestInit) => {
    const response = await request(new URL(path, server.resolvedUrls!.local[0]), init)
    assert.equal(response.headers.get('X-Watch-Update'), 'f32')
    assert.match(response.headers.get('Vary')!, /X-Watch-Update/i)
    return response
  })
  const read = async () => (await readUpdate(4, new AbortController().signal, { open: true })).data
  // Packing parses the original file. The clients parse the smaller, packed JSON.
  const expected = JSON.parse(raw)
  const parse = t.mock.method(JSON, 'parse')
  const packs = () => parse.mock.calls.filter(call => call.arguments[0] === raw).length
  const readers = await Promise.all([read(), read(), read(), read()])
  for (const data of readers) assert.deepEqual(data, expected)
  assert.deepEqual(await read(), expected)
  assert.equal(packs(), 1)
  // After eviction a settled job must no longer be available to join.
  assert.equal(await download('/updates/1', 'gzip', true), large)
  assert.deepEqual(await read(), expected)
  assert.equal(packs(), 2)
  parse.mock.restore()
  assert.equal(await download('/updates/4', 'identity', false, optIn), raw)
  assert.equal(await download('/updates/4', 'gzip', true), raw)

  // The same epoch can be republished without changing the file size.
  const replacement = raw.replace('"lr":0.01', '"lr":0.02')
  await writeFile(file, replacement)
  assert.equal(await download('/updates/4', 'gzip', true), replacement)
  const [updated, plain] = await Promise.all([read(), download('/updates/4', 'gzip', true)])
  assert.deepEqual(updated, JSON.parse(replacement))
  assert.equal(plain, replacement)

  for (const fallback of [raw.slice(0, -1), raw.replace('"b2":[3]', '"b2":[0.1]'),
    raw.replace('"loss":0.1', '"loss":-0'), raw.replace('"m":[', '"m":[null,')]) {
    await writeFile(file, fallback)
    assert.equal(await download('/updates/4', 'gzip', true, optIn), fallback)
  }

  for (const path of ['/steps.json', '/stopping/steps.json']) {
    assert.equal(await download(path, 'gzip', true), history)
    const range = { 'X-Training-Epochs': '0-0' }
    const first = await download(path, 'gzip;q=0, *', false, range)
    assert.equal(await download(path, 'gzip', true, range), first)
    assert.equal(await download(path, 'gzip', true, range), first)
    const { revision } = JSON.parse(first)
    assert.equal(typeof revision, 'string')
    const append = await download(path, 'gzip', false, {
      'X-Training-Epochs': '1-1', 'X-Training-Prefix': revision,
    })
    assert.deepEqual(JSON.parse(append).snapshots, [snapshots[1]])
    const replaced = await download(path, 'gzip', true, {
      'X-Training-Epochs': '1-1', 'X-Training-Prefix': 'stale',
    })
    assert.deepEqual(JSON.parse(replaced).snapshots, snapshots)
    assert.equal(await download(path, 'gzip', false, { 'X-Training-Epochs': '0-2' }), 'null')
  }
})
