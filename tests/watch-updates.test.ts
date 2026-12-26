import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { get, type IncomingMessage } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buffer } from 'node:stream/consumers'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { createServer } from 'vite'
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
    const body = compressed ? gunzipSync(bytes) : bytes
    if (body.length >= 64 * 1024) {
      const vary = response.headers.vary?.split(/,\s*/)
      assert(vary?.includes('Origin') && vary.includes('Accept-Encoding'))
    }
    if (compressed) assert(bytes.length < body.length)
    return body.toString()
  }

  assert.equal(await download('/updates/1', 'br, GZip; q=0.5', true), large)
  assert.equal(await download('/updates/1', '*', true), large)
  for (const encoding of [undefined, 'br', 'gzip;q=0, *', 'identity, gzip;q=0.2']) {
    assert.equal(await download('/updates/1', encoding), large)
  }
  assert.equal(await download('/updates/2', 'gzip'), '{}')
  assert.equal(await download('/updates/3', 'gzip'), 'null')
  for (const path of ['/steps.json', '/stopping/steps.json']) {
    assert.equal(await download(path, 'gzip', true), history)
    const range = { 'X-Training-Epochs': '0-0' }
    const first = await download(path, 'gzip;q=0, *', false, range)
    assert.equal(await download(path, 'gzip', true, range), first)
    const { revision } = JSON.parse(first)
    assert.equal(typeof revision, 'string')
    const append = await download(path, 'gzip', false, {
      'X-Training-Epochs': '1-1', 'X-Training-Prefix': revision,
    })
    assert.deepEqual(JSON.parse(append).snapshots, [snapshots[1]])
    assert.equal(await download(path, 'gzip', false, { 'X-Training-Epochs': '0-2' }), 'null')
  }
})
