import { build } from 'vite'
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
const mesh = process.argv.includes('--mesh')
const dir = 'artifacts/foundation/'
const bundle = await build({
  configFile: false,
  logLevel: 'error',
  build: {
    write: false,
    target: 'esnext',
    rollupOptions: { input: mesh ? 'research/foundation/mesh.js' : 'research/foundation/broadcast.js' },
  },
})
const code = bundle.output.find((x) => x.isEntry).code
const browser = await chromium.launch({
  executablePath:
    process.env.GAME_CHROMIUM || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
})
try {
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  await page.route('**/*', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<script type=module src="/show.js"></script>',
      })
    if (path === '/show.js') return route.fulfill({ contentType: 'text/javascript', body: code })
    if (!/^\/((?:packet[02]|human|mesh)\.json|motion\/actions\.bin)$/.test(path)) return route.abort()
    return route.fulfill({ body: readFileSync((path.endsWith('.json') ? dir : 'public') + path) })
  })
  await page.goto('http://localhost/')
  await page.waitForFunction(() => !!window.draw)
  const enc = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      '30',
      '-i',
      '-',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '18',
      '-threads',
      '2',
      dir + (mesh ? 'mesh.mp4' : 'broadcast.mp4'),
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  )
  for (let i = 0; i < (mesh ? 474 : 360); i++) {
    const frame = await page.evaluate((t) => window.draw(t), (i * 2) / 3)
    if (!enc.stdin.write(Buffer.from(frame, 'base64'))) await once(enc.stdin, 'drain')
  }
  enc.stdin.end()
  if ((await once(enc, 'exit'))[0]) throw Error('encoding')
} finally {
  await browser.close()
}
