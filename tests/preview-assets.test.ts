import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { build, preview } from 'vite'
import config from '../vite.config.ts'

test('preview reuses only successful fingerprinted build assets in both viewers', async t => {
  const root = await mkdtemp(join(tmpdir(), 'preview-assets-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const options = { root, configFile: false as const, logLevel: 'error' as const }
  await mkdir(join(root, 'public/assets'), { recursive: true })
  await writeFile(join(root, 'public/assets/plain.js'), 'plain')
  await writeFile(join(root, 'public/assets/user-training.js'), 'unversioned')
  await writeFile(join(root, 'index.html'), '<script type="module" src="/game.js"></script>')
  await writeFile(join(root, 'game.css'), 'body { margin: 0 }')
  await writeFile(join(root, 'player.bin'), 'player')
  async function bundle(value: number) {
    await writeFile(join(root, 'game.js'), `import './game.css'; import url from './player.bin?url'; console.log(url, ${value})`)
    await build({ ...options, build: { assetsInlineLimit: 0 } })
    const assets = await readdir(join(root, 'dist/assets'))
    return '/assets/' + assets.find(name => name.startsWith('index-') && name.endsWith('.js'))
  }
  const old = await bundle(1)
  const entry = await bundle(2)
  assert.notEqual(old, entry)

  for (const mode of ['production', 'match']) {
    const { plugins } = config({ mode, command: 'serve', isPreview: true })
    const local = { host: '127.0.0.1', port: 0 }
    const server = await preview({ ...options, mode, plugins, preview: local })
    const get = (path: string, headers?: Record<string, string>) => fetch(new URL(path, server.resolvedUrls!.local[0]), { headers })
    try {
      const policy = 'private, max-age=3600'
      for (const name of await readdir(join(root, 'dist/assets'))) {
        if (name === 'plain.js' || name === 'user-training.js') continue
        const response = await get('/assets/' + name)
        assert.equal(response.headers.get('Cache-Control'), policy, name)
      }
      const plain = await get(entry, { 'Accept-Encoding': 'identity' })
      assert.equal(plain.headers.get('Cache-Control'), policy)
      const validated = await get(entry, { 'If-None-Match': plain.headers.get('ETag')! })
      assert.equal(validated.status, 304)
      assert.notEqual(validated.headers.get('Cache-Control'), policy)
      for (const path of ['/', '/assets/plain.js', '/assets/user-training.js', entry + '?retry=1']) {
        assert.equal((await get(path)).headers.get('Cache-Control'), 'no-cache', path)
      }
      const missing = await get(old, { Accept: 'text/javascript' })
      assert.equal(missing.status, 404)
      assert.notEqual(missing.headers.get('Cache-Control'), policy)
      const fallback = await get(old, { Accept: 'text/html' })
      assert.match(fallback.headers.get('Content-Type')!, /text\/html/)
      assert.notEqual(fallback.headers.get('Cache-Control'), policy)
      for (const [range, status] of [['bytes=0-1', 206], ['bytes=999999-', 416]] as const) {
        const response = await get(entry, { Range: range })
        assert.equal(response.status, status)
        assert.notEqual(response.headers.get('Cache-Control'), policy)
      }
    } finally {
      await server.close()
    }
    const custom = await preview({ ...options, mode, plugins, preview: { ...local, headers: { 'cache-control': 'no-store' } } })
    try {
      const response = await fetch(new URL(entry, custom.resolvedUrls!.local[0]))
      assert.equal(response.headers.get('Cache-Control'), 'no-store')
    } finally {
      await custom.close()
    }
  }
})
