// A fresh production build, one real fixture and a minute of 1x Broadcast.
// Include simulation on the worker in the measurement. No shared dev server.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { chromium } from 'playwright-core'
import { build } from 'vite'
import { TICK_HZ } from '../src/types.ts'
import { reference } from '../src/eleven/match.ts'

const seed = process.argv.find(arg => arg.startsWith('--seed='))?.slice(7)
const game = reference(seed === undefined ? undefined : Number(seed))
if (seed?.trim() === '' || !Number.isSafeInteger(game.seed) || game.seed < 0 || game.seed > 0xffffffff)
  throw new RangeError('Expected an unsigned 32-bit seed.')
const software = process.argv.includes('--software')
const viewport = { width: 1280, height: 800 }
const output = await build({ logLevel: 'error', build: { write: false } })
const files = new Map((output[0] ?? output).output.map(file => [file.fileName, file]))
files.set('motion/actions.bin', { source: await readFile('public/motion/actions.bin') })
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.bin':'application/octet-stream' }
const browser = await chromium.launch({
  executablePath: process.env.GAME_CHROMIUM || '/usr/bin/chromium',
  args: software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
})

try {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('requestfailed', r => errors.push(r.url()))
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname.slice(1)
    const file = files.get(path)
    if (!file) return route.abort()
    return route.fulfill({ body: file.type === 'chunk' ? file.code : file.source, contentType: types[extname(path)] })
  })
  await page.goto('http://localhost/eleven.html?seed=' + game.seed)
  const stats = await page.evaluate(async ({ hz, watchdog }) => {
    const seek = document.querySelector('#seek')
    const mark = name => performance.getEntriesByName(name)[0]?.startTime
    const times = []
    const stalls = []
    let previous = -1, ticks = 0, first = 0, last = 0
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('Playback or worker did not finish')), watchdog)
      function measure(now) {
        const error = document.querySelector('[role=alert]')
        if (error) return reject(new Error(error.textContent))
        if (!mark('match-first-frame')) return requestAnimationFrame(measure)
        const tick = seek.valueAsNumber
        if (tick < previous) return reject(Error('Backwards clock at ' + tick))
        if (tick !== previous) ticks++
        previous = tick
        if (!first) first = now
        if (last) {
          const ms = now - last
          times.push(ms)
          if (ms > 50) stalls.push({ tick, ms: Math.round(ms) })
        }
        last = now
        if (tick < 60 * hz) return requestAnimationFrame(measure)
        const canvas = document.querySelector('#pitch')
        const gl = canvas.getContext('webgl2')
        const debug = gl?.getExtension('WEBGL_debug_renderer_info')
        const renderer = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'Unknown renderer'
        times.sort((a,b) => a - b)
        const elapsed = now - first
        function finish() {
          const ready = mark('match-full-time-ready')
          if (!ready) return requestAnimationFrame(finish)
          clearTimeout(timeout)
          resolve({
            renderer, buffer: [canvas.width, canvas.height], players: document.querySelector('#player').length,
            lens: document.querySelector('#camera').value, tick, ticks, frames: times.length + 1,
            firstSubmitMs: Math.round(mark('match-first-submit')),
            firstFrameMs: Math.round(mark('match-first-frame')), workerReadyMs: Math.round(ready),
            elapsedMs: Math.round(elapsed), fps: +(times.length * 1000 / elapsed).toFixed(1),
            p95FrameMs: +times[Math.floor(.95 * times.length)].toFixed(1),
            worstMs: +times.at(-1).toFixed(1), over50ms: stalls.length, firstStalls: stalls.slice(0,5),
          })
        }
        finish()
      }
      requestAnimationFrame(measure)
    })
  }, { hz: TICK_HZ, watchdog: software ? 600_000 : 180_000 })
  assert.deepEqual(errors, [])
  assert(stats.firstSubmitMs <= stats.firstFrameMs)
  assert.equal(stats.players, 22)
  assert.equal(stats.lens, 'Broadcast')
  assert.deepEqual(stats.buffer, [viewport.width, viewport.height])
  assert(stats.ticks > 50 && stats.tick >= 60 * TICK_HZ && stats.elapsedMs >= 58000)
  console.log(JSON.stringify({ chromium: browser.version(), viewport, seed: game.seed, ...stats }))
} finally {
  await browser.close()
}
