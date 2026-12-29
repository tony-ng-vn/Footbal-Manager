import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { build, createServer } from 'vite'
import { fit, packRange, type Update } from '../src/browser-fit.ts'
import { encodeLabels, readLabels } from '../src/browser-samples.ts'
import config from '../vite.config.ts'

test('a dev Watch reload can reuse samples only until the next edit', async t => {
  const root = await mkdtemp(join(tmpdir(), 'watch-labels-'))
  const { plugins } = config({ command: 'serve', mode: 'development' })
  const server = await createServer({
    root, plugins, configFile: false,
    server: { host: '127.0.0.1', port: 0 },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  t.after(async () => {
    await server.close()
    await rm(root, { recursive: true, force: true })
  })
  async function revision() {
    const html = await server.transformIndexHtml('/watch.html', '<head></head>')
    const stamp = html.match(/name="watch-revision" content="([^"]+)"/)
    assert(stamp)
    return stamp[1]
  }
  await server.listen()
  async function workerRevision() {
    const response = await fetch(new URL('/watch-revision', server.resolvedUrls!.local[0]))
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
    return response.text()
  }
  const first = await revision()
  assert.equal(await workerRevision(), first)
  assert.equal(await revision(), first)
  server.watcher.emit('all', 'change', join(root, 'src/physics/motion.ts'))
  assert.equal(await workerRevision(), '')
  const next = await revision()
  assert.notEqual(next, first)
  assert.equal(await workerRevision(), next)
})

test('Watch rejects a different seed range, a partial batch or one changed outcome', () => {
  const range = packRange({ first: 32100, count: 8 })
  const value = encodeLabels(range)
  assert.equal(readLabels(value, range.first, range.count), range.labels)
  assert.equal(readLabels(value, range.first + 1, range.count), undefined)
  assert.equal(readLabels(value, range.first, range.count + 1), undefined)
  const changed = value.slice(0, -1) + (value.endsWith('0') ? '1' : '0')
  assert.equal(readLabels(changed, range.first, range.count), undefined)
})

test('the production Watch fit skips rollouts and preserves every checkpoint and update', async () => {
  const { plugins } = config({ command: 'build', mode: 'production' })
  const result = await build({
    configFile: false, plugins, logLevel: 'error',
    build: { write: false, lib: { entry: 'src/browser-fit.ts', formats: ['es'] } },
  })
  assert(Array.isArray(result))
  const entry = result[0].output.find(file => file.type === 'chunk' && file.isEntry)
  assert(entry?.type === 'chunk')
  const production = await import('data:text/javascript;base64,' + Buffer.from(entry.code).toString('base64'))

  function run(train: typeof fit) {
    const updates: Update[] = []
    const history = [...train(u => updates.push(u))]
    const checkpoints = history.filter(value => value !== null)
    assert.equal(checkpoints[1], 'ready')
    assert.equal(checkpoints.length, 62)
    assert.equal(updates.length, 480)
    return { checkpoints, updates, yields: history.length - checkpoints.length }
  }

  const local = run(fit)
  const packed = run(production.fit)
  assert(packed.yields < local.yields)
  assert.deepEqual(packed.checkpoints, local.checkpoints)
  assert.deepEqual(packed.updates, local.updates)
})
