import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { constants } from 'node:zlib'
import type { CommonServerOptions, Connect, Plugin } from 'vite'

// Only fingerprinted build assets get a longer lifetime. Keep revalidating motion.
const asset = /^\/assets\/[\w.-]+-[\w-]{8}\.(?:js|css|bin)$/
const policy = 'private, max-age=3600'
const motion = /^\/motion\/(?:actions|recordings)(?:\.bin|\.v1\.bin\?v=\d+)$/
const noTransform = /(?:^|,)\s*no-transform\s*(?:,|$)/i

function customized({ proxy, headers }: CommonServerOptions) {
  return !!proxy || Object.keys(headers ?? {}).length > 0
}

async function compressMotion(middlewares: Connect.Server) {
  const { default: compression } = await import('compression')
  const encode = compression({
    threshold: 8 * 1024, level: 1,
    brotli: { params: { [constants.BROTLI_PARAM_QUALITY]: 1 } },
    filter: (req, res) => {
      // Vite validates static files before setting their type or length.
      if (res.statusCode === 304) res.appendHeader('Vary', 'Accept-Encoding')
      return res.statusCode === 200 && !noTransform.test(req.headers['cache-control'] ?? '') &&
        res.getHeader('Content-Type') === 'application/octet-stream' && res.hasHeader('Last-Modified') &&
        !res.hasHeader('Content-Encoding') && !res.hasHeader('Content-Range')
    },
  }) as Connect.NextHandleFunction
  middlewares.use((req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || req.headers.range !== undefined || !motion.test(req.url ?? '')) return next()
    // The middleware's negotiator only recognizes a lowercase q parameter.
    const accept = req.headers['accept-encoding']
    if (accept?.includes(';')) req.headers['accept-encoding'] = accept.replace(/;\s*q\s*=/gi, ';q=')
    encode(req, res, next)
  })
}

export const serveAssets: Plugin = {
  name: 'serve-assets',
  // Vite skips its missing-build check if any preview hook is registered.
  apply: ({ root = '.', build }, env) => env.command === 'serve' &&
    (!env.isPreview || existsSync(resolve(root, build?.outDir ?? 'dist'))),
  async configureServer({ config, middlewares }) {
    if (!customized(config.server)) await compressMotion(middlewares)
  },
  async configurePreviewServer({ config, middlewares }) {
    if (customized(config.preview)) return
    await compressMotion(middlewares)
    middlewares.use((req, res, next) => {
      const url = req.url ?? ''
      if (req.method !== 'GET' || req.headers.range || res.hasHeader('Cache-Control') || !asset.test(url)) return next()
      if (config.publicDir && existsSync(config.publicDir + url)) return next()

      // Wait for Vite's static response. A missing script can return the SPA
      // HTML with status 200. Compression moves writeHead headers onto res.
      const writeHead = res.writeHead
      res.writeHead = function (status, fields) {
        const direct = typeof fields === 'object' && !Array.isArray(fields) ? fields : undefined
        const header = (key: string) => direct?.[key] ?? res.getHeader(key)
        if (status === 200 && req.url === url && header('Last-Modified') && header('Cache-Control') === 'no-cache') {
          if (direct) direct['Cache-Control'] = policy
          else res.setHeader('Cache-Control', policy)
        }
        return Reflect.apply(writeHead, this, arguments)
      }
      next()
    })
  },
}
