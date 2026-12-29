import { hash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { DevEnvironment, Plugin, ViteDevServer } from 'vite'

type Labels = { validation: string, training: string }

// Check the whole Watch entry. Another import can change shared settings
// before fit runs, even when the simulator's own code hasn't changed.
export function watchKey(client: DevEnvironment, html: string, { validation, training }: Labels) {
  const graph = client.moduleGraph.urlToModuleMap
  const watch = graph.get('/src/watch.ts')
  const fit = graph.get('/src/browser-fit.ts')
  if (!watch?.transformResult || !fit?.transformResult || !watch.importedModules.has(fit)) return
  const modules = new Set([watch])
  const code: [string, string | null][] = []
  for (const mod of modules) {
    if (mod.lastInvalidationTimestamp || mod.lastHMRTimestamp) return
    // An unloaded dynamic import has a URL but no code. Missing a compiled
    // dependency or loading an extra one must also change the key.
    code.push([mod.url, mod.transformResult?.code ?? null])
    for (const dependency of mod.importedModules) modules.add(dependency)
  }
  return hash('sha256', JSON.stringify([html, code.sort(), validation, training]), 'base64url')
}

export async function watchReference(client: DevEnvironment, html: string) {
  const file = join(client.config.root, 'tools/watch-reference.json')
  const { key, validation, training } = JSON.parse(await readFile(file, 'utf8'))
  if (typeof key === 'string' && key === watchKey(client, html, { validation, training })) {
    return { validation, training }
  }
}

const pages = new WeakMap<ViteDevServer['watcher'], { revision: string, html: string }>()

export const watchRevision: Plugin = {
  name: 'watch-sample-revision',
  apply: 'serve',
  enforce: 'post',
  configureServer({ watcher, middlewares, environments }) {
    watcher.on('all', () => pages.delete(watcher))
    middlewares.use('/watch-revision', async (req, res) => {
      res.setHeader('Cache-Control', 'no-store')
      const page = pages.get(watcher)
      const revision = req.headers['x-watch-labels']
      if (!revision) return res.end(page?.revision ?? '')
      if (revision !== page?.revision) return res.writeHead(204).end()
      const labels = await watchReference(environments.client, page.html).catch(() => undefined)
      if (!labels || page !== pages.get(watcher)) return res.writeHead(204).end()
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ revision, ...labels }))
    })
  },
  transformIndexHtml: {
    order: 'post',
    handler(html, { path, server }) {
      if (path !== '/watch.html' || !server || server.config.server.watch === null || server.config.server.hmr === false) return
      // A later HTML hook could load a different entry or add another script.
      if (server.config.getSortedPlugins('transformIndexHtml').at(-1)?.name !== watchRevision.name) return
      let page = pages.get(server.watcher)
      if (page?.html !== html) {
        page = { revision: randomUUID(), html }
        pages.set(server.watcher, page)
      }
      return [{ tag: 'meta', attrs: { name: 'watch-revision', content: page.revision } }]
    },
  },
}
