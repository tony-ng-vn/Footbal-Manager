import { deferDevMaps } from './tools/defer-dev-maps.ts'
import { entryRecovery } from './tools/entry-recovery.ts'
import { createHistoryRange, historyLimit } from './tools/history-range.ts'
import { packedAthlete } from './tools/pack-athlete.ts'
import { packedMotion } from './tools/pack-motion.ts'
import { serveAssets } from './tools/preview-assets.ts'
import { defineConfig, runnerImport, type Connect, type ViteDevServer } from 'vite'
import { hash, randomUUID } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { promisify } from 'node:util'
import { constants, gzip } from 'node:zlib'
import { packTraining } from './tools/pack-update.ts'
import { packWeights } from './tools/pack-weights.ts'

const liveFile = 'artifacts/intelligence/live.json'
const watchSteps = 'artifacts/intelligence/steps.json'
const watchUpdates = 'artifacts/intelligence/updates-'
const compress = promisify(gzip)
const watchHistory = createHistoryRange()
const timingHistory = createHistoryRange()
const watchRevisions = new WeakMap<ViteDevServer['watcher'], string>()

function acceptsGzip(header = '') {
  const weights = new Map<string, number>()
  for (const entry of header.toLowerCase().split(',')) {
    const match = /^(gzip|identity|\*)(?:\s*;\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?$/.exec(entry.trim())
    if (match) weights.set(match[1], Number(match[2] ?? 1))
  }
  // An explicit refusal takes precedence over a wildcard.
  const quality = weights.get('gzip') ?? weights.get('*') ?? 0
  return quality > 0 && quality >= (weights.get('identity') ?? 0)
}

type InitialHistory = { path: string, fingerprint: string }
type MonitorFile = { body: Buffer | string, initial?: InitialHistory } | { cached: Buffer }

async function monitorFile(path: string, req: IncomingMessage): Promise<MonitorFile> {
  const file = await readFile(path)
  const range = req.headers['x-training-epochs']
  if (range === undefined || !path.endsWith('/steps.json')) return { body: file }
  const prefix = req.headers['x-training-prefix']
  if (typeof range !== 'string' || Array.isArray(prefix)) return { body: 'null' }
  const historyRange = path === watchSteps ? watchHistory : timingHistory

  // Only hash early for an exact candidate. Reuse that work if the run changed in place.
  const initial = file.length > historyLimit && req.method === 'GET' && prefix === undefined
  let fingerprint: string | undefined
  if (initial && lastGzip && 'initial' in lastGzip && lastGzip.initial.path === path &&
      lastGzip.initial.fingerprint === historyRange.initialKey(file.length, range) &&
      acceptsGzip(req.headers['accept-encoding'])) {
    fingerprint = hash('sha256', file, 'base64url')
    if (fingerprint === lastGzip.initial.fingerprint) return { cached: lastGzip.encoded }
    // A broken replacement can fail validation on every retry. Stop hashing it against a stale reply.
    lastGzip = undefined
  }
  const body = historyRange(file, range, prefix, fingerprint) ?? 'null'
  const key = initial ? historyRange.initialKey(file.length, range) : undefined
  return { body, initial: key ? { path, fingerprint: key } : undefined }
}

type MonitorInput = { body: Buffer | string, f32: boolean }
type CompletedGzip = (MonitorInput & { encoded: Buffer, packed: boolean }) | { initial: InitialHistory, encoded: Buffer }
let lastGzip: CompletedGzip | undefined
const pendingGzip = new Set<MonitorInput & { reply: ReturnType<typeof encodeMonitor> }>()

function gzipMonitor(body: Buffer | string, size: number, f32: boolean) {
  // Compare the fresh file or validated range. A run can replace an epoch in place.
  const matches = (entry: MonitorInput) => entry.f32 === f32 && (entry.body === body ||
    Buffer.isBuffer(body) && Buffer.isBuffer(entry.body) && body.equals(entry.body))
  if (lastGzip && 'body' in lastGzip && matches(lastGzip)) return lastGzip
  for (const job of pendingGzip) if (matches(job)) return job.reply

  // Different epochs and formats can be in flight together. Share only the encoding work.
  const job = { body, f32, reply: encodeMonitor(body, size, f32) }
  pendingGzip.add(job)
  return job.reply.finally(() => pendingGzip.delete(job))
}

async function encodeMonitor(body: Buffer | string, size: number, f32: boolean) {
  const packed = f32 ? packTraining(body, size) : undefined
  const encoded = await compress(packed ?? body, { level: 1 }).catch(() => undefined)
  if (!encoded || encoded.length >= size) return

  const reply = { body, f32, encoded, packed: packed !== undefined }
  rememberGzip(reply)
  return reply
}

function rememberGzip(reply: CompletedGzip) {
  // Keep one completed response, counting backing buffers and two bytes per string character.
  const source = 'body' in reply ? reply.body : reply.initial.path + reply.initial.fingerprint
  const retained = typeof source === 'string' ? 2 * source.length : source.buffer.byteLength
  if (retained + reply.encoded.buffer.byteLength <= 2 * 1024 * 1024) lastGzip = reply
}

async function serve(req: IncomingMessage, res: ServerResponse, path?: string) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json')
  const file = path ? await monitorFile(path, req).catch(() => undefined) : undefined
  if (res.destroyed) return
  if (file && 'cached' in file) {
    res.appendHeader('Vary', 'Accept-Encoding')
    res.setHeader('Content-Encoding', 'gzip')
    return res.end(file.cached)
  }
  const body = file?.body ?? 'null'
  const compressible = path?.startsWith(watchUpdates) || path?.endsWith('/steps.json')
  // History ranges are JSON strings, while whole files are buffers.
  const size = req.method === 'GET' && compressible ? Buffer.byteLength(body) : 0
  if (size >= 64 * 1024) {
    res.appendHeader('Vary', 'Accept-Encoding')
    // Only negotiated ranges can change representation. Bound the extra synchronous parse.
    const format = path?.startsWith(watchUpdates) ? 'X-Watch-Update'
      : typeof body === 'string' && size <= 1024 * 1024 ? 'X-Training-Weights' : undefined
    if (format) res.appendHeader('Vary', format)
    if (acceptsGzip(req.headers['accept-encoding'])) {
      const reply = await gzipMonitor(body, size, !!format && req.headers[format.toLowerCase()] === 'f32')
      if (res.destroyed) return
      if (reply) {
        if (reply.packed && format) res.setHeader(format, 'f32')
        res.setHeader('Content-Encoding', 'gzip')
        // Only large, plain JSON ranges can use a source key in place of the normalized text.
        if (file?.initial && size > historyLimit && !reply.f32) {
          rememberGzip({ initial: file.initial, encoded: reply.encoded })
        }
        return res.end(reply.encoded)
      }
    }
  }
  if (req.method === 'GET' && path === liveFile && Buffer.isBuffer(body)) {
    // A replacement run can publish the same epoch and file size.
    const tag = `"watch-${hash('sha256', body, 'base64url')}"`
    res.setHeader('ETag', tag)
    if (req.headers['if-none-match'] === tag) {
      res.statusCode = 304
      return res.end()
    }
  }
  res.end(body)
}

const pages = ['index.html', 'eleven.html', 'body.html', 'ball.html', 'learn.html', 'watch.html', 'timing.html', 'results.html']

const labs = defineConfig({
  // Keep JSDoc in the original sources for DevTools. Preserve line breaks
  // so Vite's rewritten imports don't shift breakpoints in the code after them.
  optimizeDeps: {
    rolldownOptions: {
      output: { comments: { jsdoc: false } },
    },
  },
  // Live monitors read files on demand. Training and tool caches can contain
  // many thousands of files that never participate in browser hot reload.
  server: { watch: { ignored: ['**/artifacts/**', '**/.venv/**', '**/cloud/.tools/**'] } },
  plugins: [{
    name: 'compress-dev-responses',
    apply: 'serve',
    async configureServer({ middlewares, environments, config }) {
      const { default: compression } = await import('compression')
      function useCompression(type: string, matches: (url: string, original: string) => boolean) {
        const encode = compression({
          threshold: 8 * 1024, level: 1,
          brotli: { params: { [constants.BROTLI_PARAM_QUALITY]: 1 } },
          // Vite validates before setting the type. Keep Vary on empty 304s.
          filter: (_, res) => res.statusCode === 304 ||
            (res.statusCode === 200 && res.getHeader('Content-Type') === type &&
              !res.hasHeader('Content-Encoding') && !res.hasHeader('Content-Range')),
        }) as Connect.NextHandleFunction
        middlewares.use((req, res, next) => {
          if ((req.method !== 'GET' && req.method !== 'HEAD') || req.headers.range !== undefined ||
              !matches(req.url ?? '', req.originalUrl ?? '')) return next()
          // The middleware's negotiator only recognizes a lowercase q parameter.
          const accept = req.headers['accept-encoding']
          if (accept?.includes(';')) req.headers['accept-encoding'] = accept.replace(/;\s*q\s*=/gi, ';q=')
          encode(req, res, next)
        })
      }
      useCompression('text/javascript', url => {
        const source = /^\/src\/[^?]+\.[jt]s$/.test(url)
        // Vite serves imported results as JavaScript. Leave raw JSON and hot updates alone.
        const resultImport = /^\/research\/[^?]+\/results\/[^/?]+\.json\?import$/.test(url)
        const dependency = environments.client.depsOptimizer?.isOptimizedDepUrl(url) && /\.js\?v=[\w-]+$/.test(url)
        return source || resultImport || dependency || url === '/@vite/client'
      })
      // Run after proxies, public files and Vite's HTML fallback. An unknown
      // URL can also resolve to index.html, so check the requested path too.
      return () => useCompression('text/html', (url, original) => {
        const file = url.slice(1)
        const path = original.split('?', 1)[0]
        return pages.includes(file) && (path === config.base + file || (file === 'index.html' && path === config.base))
      })
    },
  }, {
    name: 'external-dependency-maps',
    apply: 'serve',
    transform: {
      order: 'post',
      async handler(code, id) {
        const deps = this.environment.config.cacheDir + '/deps/'
        if (this.environment.name !== 'client' || !id.startsWith(deps)) return
        const match = /^([\w.-]+\.js)(\?v=[\w-]+)$/.exec(id.slice(deps.length))
        if (!match) return
        const [, name, version] = match
        const file = deps + name
        // Only Vite's unchanged optimizer output can use its original map.
        // Rewritten imports and HMR need the transform chain's mappings.
        if (!(await stat(file + '.map').catch(() => null))?.isFile()) return
        const map = this.getCombinedSourcemap()
        if (map.file !== name || !map.mappings || map.sources.some((_, i) => map.sourcesContent?.[i] == null)) return
        if (await readFile(file, 'utf8').catch(() => null) !== code) return
        // Let DevTools fetch Vite's versioned sibling map instead of inlining a second copy.
        return { code: code + '\n//# sourceMappingURL=' + name + '.map' + version, map: { mappings: '' } }
      },
    },
  }, {
    name: 'watch-sample-revision',
    apply: 'serve',
    // A reset reloads the page. Only reuse this tab's rollouts between edits
    // on the same server. Even a change deep in the simulator starts over.
    configureServer({ watcher, middlewares }) {
      watcher.on('all', () => watchRevisions.delete(watcher))
      middlewares.use('/watch-revision', (_, res) => {
        res.setHeader('Cache-Control', 'no-store')
        res.end(watchRevisions.get(watcher) ?? '')
      })
    },
    transformIndexHtml(_, { path, server }) {
      if (path !== '/watch.html' || !server || server.config.server.watch === null || server.config.server.hmr === false) return
      const content = watchRevisions.get(server.watcher) ?? randomUUID()
      watchRevisions.set(server.watcher, content)
      return [{ tag: 'meta', attrs: { name: 'watch-revision', content } }]
    },
  }, {
    name: 'pack-watch-labels',
    apply: 'build',
    async load(id) {
      const { root, build } = this.environment.config
      // Continuous builds use live labels, so a simulator edit cannot leave stale data.
      if (build.watch || id !== `${root}/src/browser-samples.ts`) return
      // Load a fresh simulator per build without making its files dev server config dependencies.
      const { module } = await runnerImport<typeof import('./src/browser-fit.ts')>(`${root}/src/browser-fit.ts`, { root })
      return `export default ${JSON.stringify(module.packSamples())}`
    },
  }, {
    name: 'pack-training-weights',
    apply: 'build',
    async transform(code, id) {
      const root = this.environment.config.root
      if (id === `${root}/research/intelligence/results/epochs.json` ||
          id === `${root}/research/intelligence/stopping/results/policy.json`) {
        return packWeights(await readFile(id, 'utf8'), code)
      }
    },
  }, {
    name: 'training-monitor',
    configureServer(server) {
      server.middlewares.use('/stopping', async (req, res) => {
        const file = req.url?.match(/^\/(live|steps|updates-\d{1,5})\.json$/)?.[1]
        await serve(req, res, file && `artifacts/stopping/repeated-17/${file}.json`)
      })
      server.middlewares.use('/updates', async (req, res) => {
        const match = req.url?.match(/^\/(\d{1,5})$/)
        await serve(req, res, match?.[1] && `${watchUpdates}${match[1]}.json`)
      })
      server.middlewares.use('/training.json', (req, res) => serve(req, res, liveFile))
      server.middlewares.use('/steps.json', (req, res) => serve(req, res, watchSteps))
    },
  }, deferDevMaps(), packedMotion(['actions', 'recordings']), packedAthlete(), entryRecovery, serveAssets],
  build: {
    rolldownOptions: {
      input: pages,
      // Keep the loader for optional imports in the existing preload request.
      // Otherwise even a packed match must fetch another script before it can draw.
      output: { codeSplitting: { groups: [
        { name: 'preload', test: /vite\/(modulepreload-polyfill|preload-helper)\.js$/ },
      ] } },
      // Only skip the simulation imports reached through fixtures and recordings.
      // New modules need normal side-effect analysis, including setup-only imports.
      treeshake: { moduleSideEffects: [
        { test: /\/src\/small-match\/(engine|movement|player)\.ts$/, sideEffects: false },
        { test: /\/src\/small-match\/perception\/(line|reach)\.ts$/, sideEffects: false },
        { test: /\/src\/small-match\/rules\/(boundary|frame)\.ts$/, sideEffects: false },
      ] },
    },
  },
})

export default defineConfig(({ mode }) => mode === 'match' ? {
  plugins: [packedMotion(['actions']), packedAthlete(), entryRecovery, serveAssets],
  build: {
    outDir: 'artifacts/build/match',
    copyPublicDir: false,
    rolldownOptions: { input: ['eleven.html'] },
  },
} : labs)
