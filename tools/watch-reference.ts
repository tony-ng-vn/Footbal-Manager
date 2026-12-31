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
  const { key, historyKey, validation, training } = JSON.parse(await readFile(file, 'utf8'))
  const current = watchKey(client, html, { validation, training })
  if (current && (current === key || current === historyKey)) {
    return { validation, training }
  }
}

const pages = new WeakMap<ViteDevServer['watcher'], { revision: string, html: string, version: string }>()

// A plugin can invalidate a dependency without a file event. Vite propagates
// both kinds of invalidation to the entry, including after it recompiles.
function watchVersion(client: DevEnvironment) {
  const entry = client.moduleGraph.urlToModuleMap.get('/src/watch.ts')
  return (entry?.lastInvalidationTimestamp ?? 0) + ':' + (entry?.lastHMRTimestamp ?? 0)
}

function currentPage({ watcher, environments }: ViteDevServer) {
  const page = pages.get(watcher)
  if (page?.version === watchVersion(environments.client)) return page
}

export const watchRevision: Plugin = {
  name: 'watch-sample-revision',
  apply: 'serve',
  enforce: 'post',
  configureServer(server) {
    const { watcher, middlewares, environments } = server
    watcher.on('all', () => pages.delete(watcher))
    middlewares.use('/watch-revision', async (req, res) => {
      res.setHeader('Cache-Control', 'no-store')
      const page = currentPage(server)
      const revision = req.headers['x-watch-labels']
      if (!revision) return res.end(page?.revision ?? '')
      if (req.method !== 'HEAD' || revision !== page?.revision) return res.writeHead(204).end()
      const labels = await watchReference(environments.client, page.html).catch(() => undefined)
      if (!labels || page !== currentPage(server)) return res.writeHead(204).end()
      res.setHeader('X-Watch-Labels', JSON.stringify({ revision, ...labels }))
      res.end()
    })
  },
  transformIndexHtml: {
    order: 'post',
    handler(html, { path, server }) {
      if (path !== '/watch.html' || !server || server.config.server.watch === null || server.config.server.hmr === false) return
      // A later HTML hook could load a different entry or add another script.
      if (server.config.getSortedPlugins('transformIndexHtml').at(-1) !== watchRevision) return
      let page = currentPage(server)
      if (page?.html !== html) {
        page = { revision: randomUUID(), html, version: watchVersion(server.environments.client) }
        pages.set(server.watcher, page)
      }
      return [{ tag: 'meta', attrs: { name: 'watch-revision', content: page.revision } }]
    },
  },
}
