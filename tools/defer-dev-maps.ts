import { hash } from 'node:crypto'
import type { Plugin } from 'vite'

// Vite's native .map follows the latest transform. Keep the exact map a tab
// loaded until shutdown, even when DevTools opens after a hot update.
export function deferDevMaps(budget = 16 * 1024 * 1024): Plugin {
  return {
    name: 'defer-dev-maps',
    apply: 'serve',
    configureServer({ middlewares, environments }) {
      const snapshots = new Map<string, Buffer>()
      const validators = new WeakMap<object, string>()
      let remaining = budget
      middlewares.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next()
        const url = req.url ?? ''
        if (/^\/src\/[\w./-]+\.ts\.map\?snapshot=/.test(url)) {
          const snapshot = snapshots.get(url)
          res.setHeader('Cache-Control', 'no-store')
          if (!snapshot) return res.writeHead(404).end()
          res.setHeader('Content-Type', 'application/json')
          return res.end(req.method === 'GET' ? snapshot : undefined)
        }
        if (!/^\/src\/[\w./-]+\.ts$/.test(url) || req.headers.range !== undefined) return next()

        // Vite's tag covers only JS. A type-only edit can change the map alone.
        const current = () => environments.client.moduleGraph.urlToModuleMap.get(url)?.transformResult
        const cached = current()
        const validator = req.headers['if-none-match']
        if (validator) {
          if (cached?.etag && validators.get(cached) === validator) req.headers['if-none-match'] = cached.etag
          else delete req.headers['if-none-match']
        }
        const end = res.end
        res.end = function (...args: unknown[]) {
          const result = current()
          if (res.headersSent || res.statusCode !== 200 || res.getHeader('Content-Type') !== 'text/javascript' ||
              res.hasHeader('Content-Encoding') || res.hasHeader('Content-Range') || res.hasHeader('Content-Length') ||
              !result?.etag || res.getHeader('ETag') !== result.etag || !result.map?.mappings) {
            return Reflect.apply(end, res, args)
          }
          // Match Vite's final response before compression. Never alter the
          // transform used by stack traces, HMR or the native .map endpoint.
          const map = Buffer.from(JSON.stringify(result.map))
          const prefix = result.code + '\n//# sourceMappingURL='
          if (req.method === 'GET' && args[0] !== prefix + 'data:application/json;base64,' + map.toString('base64')) {
            return Reflect.apply(end, res, args)
          }
          const revision = hash('sha256', map, 'base64url')
          const path = url + '.map?snapshot=' + revision
          if (!snapshots.has(path) && snapshots.size < 4096 && map.length <= remaining) {
            snapshots.set(path, map)
            remaining -= map.length
          }
          // Once full, leave new maps inline instead of evicting live URLs.
          const external = snapshots.has(path)
          const tag = 'W/"' + hash('sha256', result.etag + revision + external, 'base64url') + '"'
          validators.set(result, tag)
          res.setHeader('ETag', tag)
          if (external && req.method === 'GET') args[0] = prefix + path
          return Reflect.apply(end, res, args)
        }
        next()
      })
    },
  }
}
