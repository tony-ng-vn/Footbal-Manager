import { createServer } from 'vite'
import { createStaffMiddleware } from './adapter.mjs'

// Only this explicit local entry point installs a bridge to the signed-in
// CLI. Regular builds and hosted Matchday do not have a model endpoint.
const server = await createServer({
  server: {
    host: '127.0.0.1',
    port: 4189,
    strictPort: true,
    hmr: false,
    open: process.argv.includes('--no-open') ? false : '/eleven.html?seed=83167&passage=250',
  },
  plugins: [
    {
      name: 'film-room-staff',
      configureServer({ middlewares }) {
        middlewares.use(createStaffMiddleware())
      },
    },
  ],
})

await server.listen()
server.printUrls()
console.log('Film room   http://127.0.0.1:4189/eleven.html?seed=83167&passage=250')
