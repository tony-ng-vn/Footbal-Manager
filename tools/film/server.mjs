import { execFile } from 'node:child_process'
import { createServer } from 'vite'
import { createStaffMiddleware } from './adapter.mjs'

const host = '127.0.0.1'
const port = 4189
const path = '/eleven.html?seed=83167&passage=250'
const origin = 'http://' + host + ':' + port
const open = !process.argv.includes('--no-open')

// Keep one local origin for team talks. On a second launch, only reuse an
// existing film room. Let Vite reject unrelated listeners on this port.
async function running() {
  const opts = { signal: AbortSignal.timeout(3000), redirect: 'error' }
  try {
    const response = await fetch(origin + '/__staff/status', opts)
    if (!response.ok || typeof (await response.json()).available !== 'boolean') return false
    const page = await fetch(origin + path, opts)
    return page.ok && (await page.text()).includes('id="film-review"')
  } catch {
    return false
  }
}

if (await running()) {
  console.log('The film room is already running.')
  if (open && process.platform === 'darwin') execFile('open', [origin + path])
} else {
  // Only this explicit local entry point installs a bridge to the signed-in
  // CLI. Regular builds and hosted Matchday do not have a model endpoint.
  const server = await createServer({
    server: { host, port, strictPort: true, hmr: false, open: open && path },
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
}
console.log('Film room   ' + origin + path)
