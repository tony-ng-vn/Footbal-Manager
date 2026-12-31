import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { build, createServer } from 'vite'
import { fit, packRange, packSamples, type Update } from '../src/browser-fit.ts'
import { encodeLabels, readLabels } from '../src/browser-samples.ts'
import { entryRecovery } from '../tools/entry-recovery.ts'
import { watchKey, watchReference, watchRevision } from '../tools/watch-reference.ts'
import config from '../vite.config.ts'

test('a dev Watch reload can reuse samples only until the next edit', async t => {
  const root = await mkdtemp(join(tmpdir(), 'watch-labels-'))
  await mkdir(join(root, 'src'))
  await mkdir(join(root, 'tools'))
  await writeFile(join(root, 'src/watch.ts'), `
    import './browser-fit.ts'
    import './setup.ts'
    export const load = () => import('./history.ts')
  `)
  await writeFile(join(root, 'src/history.ts'), 'export const history = 1')
  await writeFile(join(root, 'src/browser-fit.ts'), "import './motion.ts'")
  await writeFile(join(root, 'src/setup.ts'), 'export const setup = 1')
  await writeFile(join(root, 'src/motion.ts'), 'export const speed = 1')
  const { plugins } = config({ command: 'serve', mode: 'development' })
  let page = ''
  const server = await createServer({
    root, configFile: false,
    plugins: [plugins, { name: 'capture-html', transformIndexHtml(html) { page = html } }],
    server: { host: '127.0.0.1', port: 0, watch: { ignored: ['**/tools/**'] } },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  t.after(async () => {
    await server.close()
    await rm(root, { recursive: true, force: true })
  })
  async function revision(source = '<head></head>') {
    const html = await server.transformIndexHtml('/watch.html', source)
    const stamp = html.match(/name="watch-revision" content="([^"]+)"/)
    assert(stamp)
    return stamp[1]
  }
  await server.listen()
  const url = new URL('/watch-revision', server.resolvedUrls!.local[0])
  async function workerRevision() {
    const response = await fetch(url)
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
    return response.text()
  }
  const first = await revision()
  assert.equal(await workerRevision(), first)
  assert.equal(await revision(), first)

  const request = (stamp = first) => fetch(url, { method: 'HEAD', headers: { 'X-Watch-Labels': stamp } })
  const client = server.environments.client
  const labels = {
    validation: encodeLabels({ first: 12, labels: '01' }),
    training: encodeLabels({ first: 1, labels: '10' }),
  }
  assert.equal(watchKey(client, page, labels), undefined)
  await client.transformRequest('/src/watch.ts')
  await client.waitForRequestsIdle()
  const key = watchKey(client, page, labels)
  assert(key)
  const file = join(root, 'tools/watch-reference.json')
  async function expectLabels() {
    const hit = await request()
    assert.equal(hit.status, 200)
    assert.equal(hit.headers.get('Cache-Control'), 'no-store')
    const header = hit.headers.get('X-Watch-Labels')
    assert(header)
    assert.deepEqual(JSON.parse(header), { revision: first, ...labels })
    assert.equal(hit.body, null)
  }
  await writeFile(file, JSON.stringify({ key, ...labels }))
  await expectLabels()
  assert.equal((await fetch(url, { headers: { 'X-Watch-Labels': first } })).status, 204)

  // Timing can compile this lazy dependency without changing the Watch page.
  await client.transformRequest('/src/history.ts')
  await client.waitForRequestsIdle()
  assert.equal((await request()).status, 204)
  const historyKey = watchKey(client, page, labels)
  assert(historyKey)
  const fixture = JSON.stringify({ key, historyKey, ...labels })
  await writeFile(file, fixture)
  await expectLabels()
  const changed = encodeLabels({ first: 1, labels: '11' })
  for (const damaged of ['{', JSON.stringify({ key, historyKey, ...labels, training: changed })]) {
    await writeFile(file, damaged)
    assert.equal((await request()).status, 204)
  }
  await writeFile(file, fixture)
  for (const url of ['/src/motion.ts', '/src/setup.ts', '/src/history.ts']) {
    const mod = client.moduleGraph.urlToModuleMap.get(url)!
    const result = mod.transformResult!
    mod.transformResult = { ...result, code: result.code + '\nexport const changed = true' }
    assert.equal((await request()).status, 204)
    // Only history was absent in the original verified graph.
    mod.transformResult = null
    assert.equal((await request()).status, url === '/src/history.ts' ? 200 : 204)
    mod.transformResult = result
  }
  const edited = await revision('<head></head><script type="module" src="/src/setup.ts"></script>')
  assert.equal((await request()).status, 204)
  assert.equal((await request(edited)).status, 204)
  server.watcher.emit('all', 'change', join(root, 'src/motion.ts'))
  assert.equal(await workerRevision(), '')
  const next = await revision()
  assert.notEqual(next, first)
  assert.equal(await workerRevision(), next)

  // A plugin can invalidate a dependency without changing any files.
  const motion = client.moduleGraph.urlToModuleMap.get('/src/motion.ts')!
  for (const hot of [false, true]) {
    const previous = await revision()
    client.moduleGraph.invalidateModule(motion, new Set(), Date.now(), hot)
    assert.equal(await workerRevision(), '')
    const current = await revision()
    assert.notEqual(current, previous)
    assert.equal(await revision(), current)
    assert.equal(await workerRevision(), current)
  }
})

test('a later HTML transform cannot share the Watch stamp by name', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true },
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [watchRevision, {
      name: watchRevision.name, enforce: 'post',
      transformIndexHtml: { order: 'post', handler: html => html + '<script src="/extra.js"></script>' },
    }],
  })
  t.after(() => server.close())
  const html = await server.transformIndexHtml('/watch.html', '<head></head>')
  assert.match(html, /extra\.js/)
  assert.doesNotMatch(html, /watch-revision/)
})

test('a development reference matches the production sampler or falls back after edits', async t => {
  const server = await createServer({
    configFile: false, plugins: [entryRecovery], cacheDir: 'artifacts/watch-reference-test',
    server: { middlewareMode: true, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  t.after(() => server.close())
  const client = server.environments.client
  const html = await server.transformIndexHtml('/watch.html', await readFile('watch.html', 'utf8'))
  await client.transformRequest('/src/watch.ts')
  await client.waitForRequestsIdle()
  const { validation, training } = packSamples()
  const labels = { validation: encodeLabels(validation), training: encodeLabels(training) }
  const reference = JSON.parse(await readFile('tools/watch-reference.json', 'utf8'))
  async function check(key: string) {
    const expected = watchKey(client, html, labels) === key ? labels : undefined
    assert.deepEqual(await watchReference(client, html), expected)
  }
  await check(reference.key)
  await client.transformRequest('/src/training-history.ts')
  await client.waitForRequestsIdle()
  await check(reference.historyKey)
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
