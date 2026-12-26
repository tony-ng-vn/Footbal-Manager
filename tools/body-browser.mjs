import { chromium } from 'playwright-core'
import { createServer, preview } from 'vite'

// All browser checks use a local origin and the same WebGL implementation.
// BODY_GPU=1 leaves GPU selection to Chromium on a hardware test machine.
export async function withBrowser(run, viewport = {width:1280,height:800}, { software = !process.env.BODY_GPU, previewMode } = {}) {
  const local = { host: '127.0.0.1', port: 0, open: false }
  const server = previewMode ? await preview({ mode: previewMode, preview: local }) : await createServer({
    // Keep the test plugin's dependency cache separate from the dev server.
    cacheDir: 'artifacts/vite-browser',
    server: { ...local, hmr: false },
    // Inline watch:null is lost when Vite merges the project's ignore list.
    // A one-shot check never needs file events or a hot reload mid-assertion.
    plugins: [{
      name: 'no-browser-test-watch',
      configResolved(config) { config.server.watch = null },
    }],
  })
  let browser
  try {
    if (!previewMode) await server.listen()
    browser = await chromium.launch({
      executablePath:process.env.GAME_CHROMIUM ?? '/usr/bin/chromium',
      args:software ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] : [],
    })
    const page = await browser.newPage({viewport,baseURL:server.resolvedUrls.local[0]})
    const errors = []
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()) })
    await run(page)
    if (errors.length) throw new Error(errors.join('\n'))
  } finally {
    await browser?.close()
    await server.close()
  }
}
