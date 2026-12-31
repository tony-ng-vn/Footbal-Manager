import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { packSamples } from '../src/browser-fit.ts'
import { encodeLabels } from '../src/browser-samples.ts'
import { entryRecovery } from './entry-recovery.ts'
import { watchKey } from './watch-reference.ts'

// Print a candidate for review. Development and builds never update it.
const server = await createServer({
  configFile: false, plugins: [entryRecovery], cacheDir: 'artifacts/watch-reference',
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true, include: [] },
})
try {
  const client = server.environments.client
  const html = await server.transformIndexHtml('/watch.html', await readFile('watch.html', 'utf8'))
  await client.transformRequest('/src/watch.ts')
  await client.waitForRequestsIdle()
  const { validation, training } = packSamples()
  const labels = { validation: encodeLabels(validation), training: encodeLabels(training) }
  const key = watchKey(client, html, labels)
  // Timing or Cloud Watch can already have loaded this lazy import on the
  // same server. Verify the whole graph again with its compiled code.
  await client.transformRequest('/src/training-history.ts')
  await client.waitForRequestsIdle()
  const historyKey = watchKey(client, html, labels)
  if (!key || !historyKey) throw new Error('Incomplete Watch module graph')
  console.log(JSON.stringify({ key, historyKey, ...labels }, null, 2))
} finally {
  await server.close()
}
