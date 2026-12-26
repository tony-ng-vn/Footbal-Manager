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

test('only large Watch updates negotiate gzip and preserve the original JSON', async t => {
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
  await writeFile('artifacts/intelligence/steps.json', large)
  const server = await createServer({
    ...config({ command: 'serve', mode: 'development' }), configFile: false,
    server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  t.after(() => server.close())
  await server.listen()

  async function download(path: string, encoding?: string, compressed = false) {
    const headers = encoding === undefined ? {} : { 'Accept-Encoding': encoding }
    const response = await new Promise<IncomingMessage>((resolve, reject) =>
      get(new URL(path, server.resolvedUrls!.local[0]), { headers }, resolve).on('error', reject))
    const bytes = await buffer(response)
    assert.equal(response.statusCode, 200)
    assert.equal(response.headers['cache-control'], 'no-store')
    assert.equal(response.headers['content-encoding'], compressed ? 'gzip' : undefined)
    if (path === '/updates/1') {
      const vary = response.headers.vary?.split(/,\s*/)
      assert(vary?.includes('Origin') && vary.includes('Accept-Encoding'))
    }
    if (compressed) assert(bytes.length < large.length)
    return (compressed ? gunzipSync(bytes) : bytes).toString()
  }

  assert.equal(await download('/updates/1', 'br, GZip; q=0.5', true), large)
  assert.equal(await download('/updates/1', '*', true), large)
  for (const encoding of [undefined, 'br', 'gzip;q=0, *', 'identity, gzip;q=0.2']) {
    assert.equal(await download('/updates/1', encoding), large)
  }
  assert.equal(await download('/updates/2', 'gzip'), '{}')
  assert.equal(await download('/updates/3', 'gzip'), 'null')
  assert.equal(await download('/steps.json', 'gzip'), large)
})
