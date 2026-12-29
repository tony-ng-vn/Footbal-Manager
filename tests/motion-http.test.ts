import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createServer, preview } from 'vite'
import { motionChecksum } from '../src/body/motion-data.ts'
import { packMotion } from '../tools/pack-motion.ts'
import config from '../vite.config.ts'

test('motion negotiates complete downloads and preserves validation and byte ranges', async t => {
  const root = await mkdtemp(join(tmpdir(), 'motion-http-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  for (const built of [false, true]) {
    const dir = join(root, built ? 'dist' : 'public', 'motion')
    await mkdir(dir, { recursive: true })
    const name = built ? 'recordings' : 'actions'
    const raw = await readFile(`public/motion/${name}.bin`)
    const bytes = built ? Buffer.from(packMotion(raw)) : raw
    const file = name + (built ? '.v1.bin' : '.bin')
    const path = '/motion/' + file + (built ? '?v=' + motionChecksum(raw) : '')
    await writeFile(join(dir, file), bytes)
    await writeFile(join(dir, 'other.bin'), bytes)

    const mode = built ? 'production' : 'development'
    const { plugins } = config({ command: 'serve', mode, isPreview: built })
    const local = { host: '127.0.0.1', port: 0 }
    const options = { root, mode, plugins, configFile: false as const, logLevel: 'error' as const }
    const server = built ? await preview({ ...options, preview: local }) : await createServer({
      ...options, server: { ...local, watch: null, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] },
    })
    try {
      if ('listen' in server) await server.listen()
      async function get(encoding: string, headers: Record<string, string> = {}, method = 'GET', url = path) {
        const response = await fetch(new URL(url, server.resolvedUrls!.local[0]), {
          method, headers: { 'Accept-Encoding': encoding, ...headers },
        })
        const body = Buffer.from(await response.arrayBuffer())
        if (method === 'GET' && response.status === 200) assert.deepEqual(body, bytes)
        return { status: response.status, headers: response.headers, body }
      }
      const plain = await get('identity')
      const etag = plain.headers.get('ETag')!
      assert(etag?.startsWith('W/'))
      const cached = await get('br', { 'If-None-Match': etag })
      assert.equal(cached.status, 304)
      assert.equal(cached.body.length, 0)
      for (const response of [plain, cached]) assert.match(response.headers.get('Vary')!, /Accept-Encoding/i)
      for (const encoding of ['br', 'gzip']) {
        const response = await get(encoding)
        assert.equal(response.status, 200)
        assert.equal(response.headers.get('Content-Encoding'), encoding)
        assert.equal(response.headers.get('ETag'), etag)
      }
      const range = await get('br', { Range: 'bytes=10-99' })
      assert.equal(range.status, 206)
      assert.deepEqual(range.body, bytes.subarray(10, 100))
      for (const response of [plain, cached, range, await get('br', {}, 'HEAD'),
        await get('br; Q=0, gzip;q=0'), await get('identity, gzip;q=0.2'),
        await get('br', { 'Cache-Control': 'no-transform' }), await get('br', {}, 'GET', '/motion/other.bin')]) {
        assert.equal(response.headers.get('Content-Encoding'), null)
      }
    } finally {
      await server.close()
    }
  }
})
