import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

// Both builds use Vite's assets/[name]-[hash] output. Motion has a separate
// versioning scheme. Leave it and all query strings (including retries) alone.
const asset = /^\/assets\/[\w.-]+-[\w-]{8}\.(?:js|css|bin)$/
const policy = 'private, max-age=3600'

export const previewAssets: Plugin = {
  name: 'preview-assets',
  // Vite skips its missing-build check if any preview hook is registered.
  apply: ({ root = '.', build }, env) => !!env.isPreview && existsSync(resolve(root, build?.outDir ?? 'dist')),
  configurePreviewServer({ config, middlewares }) {
    const { headers, proxy } = config.preview
    if (proxy || Object.keys(headers ?? {}).length) return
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
