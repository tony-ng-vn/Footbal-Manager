import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createServer } from 'vite'
import { deferDevMaps } from '../tools/defer-dev-maps.ts'
import config from '../vite.config.ts'

test('dev maps follow the loaded code across edits, even with identical emitted JavaScript', async t => {
  const root = await mkdtemp(join(tmpdir(), 'dev-maps-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'src'))
  const url = '/src/pass.ts'
  const source = (type: string) => `type ${type} = number\nexport const n: ${type} = 1\n`
  const update = (type: string) => writeFile(join(root, url), source(type))
  await update('Short')
  const server = await createServer({
    ...config({ command: 'serve', mode: 'development' }), root, configFile: false,
    server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  t.after(() => server.close())
  await server.listen()
  const get = (path: string, init?: RequestInit) => fetch(new URL(path, server.resolvedUrls!.local[0]), init)
  const first = await get(url)
  const [code, oldMap] = (await first.text()).split('//# sourceMappingURL=')
  assert.match(oldMap, /^\/src\/pass\.ts\.map\?snapshot=/)
  const tag = first.headers.get('ETag')
  assert(tag)
  const headers = { 'If-None-Match': tag }
  assert.equal((await get(url, { headers })).status, 304)
  const native = await (await get(url + '.map')).text()
  assert.equal(JSON.parse(native).sourcesContent[0], source('Short'))
  await update('MuchLonger')
  server.environments.client.moduleGraph.invalidateAll()
  // Pre-transform as Vite does when an importer loads before its dependency.
  await server.transformRequest(url)
  const edited = await get(url, { headers })
  assert.equal(edited.status, 200)
  assert.notEqual(edited.headers.get('ETag'), tag)
  const [same, newMap] = (await edited.text()).split('//# sourceMappingURL=')
  assert.equal(same, code)
  assert.notEqual(newMap, oldMap)
  assert.equal(await (await get(oldMap)).text(), native)
  const current = await (await get(newMap)).text()
  assert.equal(current, await (await get(url + '.map')).text())
  assert.equal(JSON.parse(current).sourcesContent[0], source('MuchLonger'))
  assert.equal((await get(oldMap + 'x')).status, 404)
  assert.equal((await get(newMap)).headers.get('Cache-Control'), 'no-store')
  assert.match(await (await get(url + '?t=1234567890123')).text(), /sourceMappingURL=data:/)
})

test('a full snapshot store leaves Vite maps inline', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'dev-maps-cache-'))
  t.after(() => rm(cacheDir, { recursive: true, force: true }))
  const server = await createServer({
    plugins: [deferDevMaps(0)], configFile: false, cacheDir,
    server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  t.after(() => server.close())
  await server.listen()
  const url = new URL('/src/types.ts', server.resolvedUrls!.local[0])
  const body = await (await fetch(url)).text()
  const [, inline] = body.split('sourceMappingURL=data:application/json;base64,')
  assert.equal(Buffer.from(inline, 'base64').toString(), await (await fetch(url + '.map')).text())
})
