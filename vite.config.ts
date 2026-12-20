import { defineConfig } from 'vite'
import { readFile } from 'node:fs/promises'

export default defineConfig({
  plugins: [{
    name: 'training-monitor',
    configureServer(server) {
      server.middlewares.use('/training.json', async (_, res) => {
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Content-Type', 'application/json')
        res.end(await readFile('artifacts/intelligence/live.json').catch(() => 'null'))
      })
    },
  }],
  build: {
    rolldownOptions: { input: ['index.html', 'ball.html', 'learn.html', 'watch.html'] },
  },
})
