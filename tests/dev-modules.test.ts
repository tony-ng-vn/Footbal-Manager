import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { get, type IncomingMessage } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buffer } from 'node:stream/consumers'
import test from 'node:test'
import { brotliDecompressSync, gunzipSync } from 'node:zlib'
import { createServer } from 'vite'
import config from '../vite.config.ts'

test('large development modules and pages negotiate compression and preserve cache validation', async t => {
  const root = await mkdtemp(join(tmpdir(), 'dev-modules-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'src'))
  await writeFile(join(root, 'src/large.ts'), `export const text: string = '${'pass '.repeat(3000)}'`)
  await writeFile(join(root, 'src/small.ts'), 'export const n = 1')
  const page = `<html><head></head><body>${'pass '.repeat(3000)}</body></html>`
  for (const file of ['index.html', 'results.html', 'notes.html']) await writeFile(join(root, file), page)
  await writeFile(join(root, 'ball.html'), '<p>Ball Lab</p>')
  await mkdir(join(root, 'public'))
  await writeFile(join(root, 'public/body.html'), page)
  const result = '/research/test/results/model.json'
  const json = JSON.stringify({ text: 'pass '.repeat(3000) })
  await mkdir(join(root, 'research/test/results'), { recursive: true })
  await writeFile(join(root, result), json)
  await writeFile(join(root, 'research/test/results/small.json'), '{"n":1}')
  const server = await createServer({
    ...config({ command: 'serve', mode: 'development' }), root, configFile: false,
    server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  t.after(() => server.close())
  await server.listen()
  async function download(path: string, encoding: string, extra: Record<string, string> = {}, method = 'GET') {
    const headers = { 'Accept-Encoding': encoding, ...extra }
    const res = await new Promise<IncomingMessage>((resolve, reject) =>
      get(new URL(path, server.resolvedUrls!.local[0]), { headers, method }, resolve).on('error', reject))
    return { headers: res.headers, status: res.statusCode, bytes: await buffer(res) }
  }

  const pages = ['/results.html', '/?seed=42']
  for (const path of ['/src/large.ts', '/@vite/client', result + '?import', ...pages]) {
    const plain = await download(path, 'identity')
    const zipped = await download(path, 'gzip')
    assert.equal(plain.status, 200)
    assert.equal(plain.headers['content-encoding'], undefined)
    assert.equal(zipped.headers['content-encoding'], 'gzip')
    assert(zipped.bytes.length < plain.bytes.length)
    assert.deepEqual(gunzipSync(zipped.bytes), plain.bytes)
    if (pages.includes(path)) {
      assert.equal(plain.headers['content-type'], 'text/html')
      assert.match(plain.bytes.toString(), /\/@vite\/client/)
    }
    const brotli = await download(path, 'gzip;q=0, br')
    assert.equal(brotli.headers['content-encoding'], 'br')
    assert.deepEqual(brotliDecompressSync(brotli.bytes), plain.bytes)
    const { etag } = plain.headers
    assert(etag && etag.startsWith('W/'))
    assert.equal(zipped.headers.etag, etag)
    const freshHead = await download(path, 'gzip', {}, 'HEAD')
    assert.equal(freshHead.status, 200)
    assert.equal(freshHead.bytes.length, 0)
    assert.equal(freshHead.headers['content-encoding'], undefined)
    const validator = { 'If-None-Match': etag }
    const cached = await download(path, 'gzip', validator)
    const head = await download(path, 'identity', validator, 'HEAD')
    for (const response of [cached, head]) {
      assert.equal(response.status, 304)
      assert.equal(response.bytes.length, 0)
      assert.equal(response.headers['content-encoding'], undefined)
    }
    for (const { headers } of [plain, zipped, cached, head]) {
      const vary = headers.vary?.split(/,\s*/)
      assert(vary?.includes('Origin') && vary.includes('Accept-Encoding'))
    }
    for (const encoding of ['gzip;q=0', 'GZip; Q=0', 'identity, gzip;q=0.2']) {
      assert.deepEqual((await download(path, encoding)).bytes, plain.bytes)
    }
    assert.equal((await download(path, 'gzip', { Range: 'bytes=0-49' })).headers['content-encoding'], undefined)
  }
  // A missing page or module can return the large index page with status 200.
  for (const path of ['/ball.html', '/notes.html', '/watch.html', '/missing.html', '/src/missing.ts']) {
    const response = await download(path, 'gzip', { 'Sec-Fetch-Dest': 'document' })
    assert.equal(response.status, 200)
    assert.equal(response.headers['content-type'], 'text/html')
    assert.equal(response.headers['content-encoding'], undefined)
  }
  assert.equal((await download('/body.html', 'gzip')).bytes.toString(), page)
  const raw = await download(result, 'gzip')
  assert.equal(raw.bytes.toString(), json)
  assert.equal(raw.headers['content-encoding'], undefined)
  assert.equal((await download('/research/test/results/small.json?import', 'gzip')).headers['content-encoding'], undefined)
  for (const path of ['/@vite/client?t=1234567890123', result + '?import&t=1234567890123', result + '?raw']) {
    const update = await download(path, 'gzip')
    assert.equal(update.status, 200)
    assert.equal(update.headers['content-encoding'], undefined)
  }
  assert.equal((await download('/src/small.ts', 'gzip')).headers['content-encoding'], undefined)
  const map = await download('/src/large.ts.map', 'gzip')
  assert.equal(map.status, 200)
  assert.equal(map.headers['content-encoding'], undefined)
})
