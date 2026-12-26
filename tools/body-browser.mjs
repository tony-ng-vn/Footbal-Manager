import { chromium } from 'playwright-core'
import { createServer } from 'vite'

// All browser checks use a local origin and the same WebGL implementation.
// BODY_GPU=1 leaves GPU selection to Chromium on a hardware test machine.
export async function withBrowser(run, viewport = {width:1280,height:800}, { software = !process.env.BODY_GPU } = {}) {
  const server = await createServer({server:{host:'127.0.0.1',port:0,open:false}})
  let browser
  try {
    await server.listen()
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
