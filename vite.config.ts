import { defineConfig } from 'vite'
import { readFile } from 'node:fs/promises'

export default defineConfig({
  // Live monitors read files on demand. Training and tool caches can contain
  // many thousands of files that never participate in browser hot reload.
  server: { watch: { ignored: ['**/artifacts/**', '**/.venv/**', '**/cloud/.tools/**'] } },
  plugins: [{
    name: 'training-monitor',
    configureServer(server) {
      server.middlewares.use('/stopping', async (req, res) => {
        const file = req.url?.match(/^\/(live|steps|updates-\d{1,5})\.json$/)?.[1]
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Content-Type', 'application/json')
        res.end(file ? await readFile(`artifacts/stopping/repeated-17/${file}.json`).catch(() => 'null') : 'null')
      })
      server.middlewares.use('/updates', async (req, res) => {
        const match = req.url?.match(/^\/(\d{1,5})$/)
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Content-Type', 'application/json')
        res.end(match ? await readFile(`artifacts/intelligence/updates-${match[1]}.json`).catch(() => 'null') : 'null')
      })
      for (const [route, file] of [['/training.json','live'], ['/steps.json','steps']]) {
        server.middlewares.use(route, async (_, res) => {
          res.setHeader('Cache-Control', 'no-store')
          res.setHeader('Content-Type', 'application/json')
          res.end(await readFile(`artifacts/intelligence/${file}.json`).catch(() => 'null'))
        })
      }
    },
  }],
  build: {
    rolldownOptions: { input: ['index.html', 'eleven.html', 'body.html', 'movement.html', 'mujoco.html', 'ball.html', 'learn.html', 'watch.html', 'timing.html', 'results.html'] },
  },
})
