import { defineConfig } from 'vite'
import { readFile } from 'node:fs/promises'

export default defineConfig({
  plugins: [{
    name: 'training-monitor',
    configureServer(server) {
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
    rolldownOptions: { input: ['index.html', 'ball.html', 'learn.html', 'watch.html'] },
  },
})
