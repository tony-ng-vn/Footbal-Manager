import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.bin':'application/octet-stream' }

// Route only the fresh production bundle and its motion data. No port or shared dist.
export async function benchmarkPage({ software, index, ...options }, run) {
  const output = await build({ logLevel: 'error', build: { write: false } })
  const files = new Map((output[0] ?? output).output.map(file => [file.fileName, file]))
  files.set('motion/actions.bin', { source: await readFile('public/motion/actions.bin') })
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
      const file = files.get(path)
      if (!file) {
        errors.push('Missing asset ' + (path ?? '/'))
        return route.abort()
      }
      return route.fulfill({ body: file.type === 'chunk' ? file.code : file.source, contentType: types[extname(path)] })
    })
    await run(page, errors, browser.version())
  } finally {
    await browser.close()
  }
}
