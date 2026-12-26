import { extname } from 'node:path'
import { fork } from 'node:child_process'
import { once } from 'node:events'

const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.bin':'application/octet-stream' }

// Route only the fresh production bundle and its motion data. No port or shared dist.
export async function benchmarkPage({ software, index, ...options }, run) {
  const child = fork(new URL('./benchmark-build.mjs', import.meta.url), [], { serialization: 'advanced' })
  let files
  child.once('message', bundle => { files = bundle })
  const [code] = await once(child, 'close')
  if (code !== 0 || !files?.size) throw new Error('Benchmark build failed')
  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch({
    executablePath: process.env.GAME_CHROMIUM || '/usr/bin/chromium',
    args: software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
  })
  try {
    const page = await browser.newPage(options)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('requestfailed', request => errors.push(request.url()))
    await page.route('**/*', route => {
      const path = new URL(route.request().url()).pathname.slice(1) || index
      if (!files.has(path)) {
        errors.push('Missing asset ' + (path ?? '/'))
        return route.abort()
      }
      return route.fulfill({ body: files.get(path), contentType: types[extname(path)] })
    })
    await run(page, errors, browser.version())
  } finally {
    await browser.close()
  }
}
