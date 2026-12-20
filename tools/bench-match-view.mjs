// Run separately from the smoke tests. Measure a real minute of presentation
// after the recording is ready. Keep simulation throughput out of this timing.
import assert from 'node:assert/strict'
import { extname } from 'node:path'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { build } from 'vite'
import { watch } from '../src/small-match/index.ts'

const seed = 42, viewport = { width: 1280, height: 800 }
const scores = watch(seed).frames.map(f => f.score.join(' - '))
const result = await build({ logLevel: 'error', build: { write: false } })
const assets = new Map((result[0] ?? result).output.map(file => [file.fileName, file]))
// In-memory builds omit Vite's public directory.
assets.set('motion/actions.bin', { type: 'asset', source: await readFile('public/motion/actions.bin') })
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.bin':'application/octet-stream' }
const browser = await chromium.launch({
  executablePath: process.env.GAME_CHROMIUM || '/usr/bin/chromium',
  args: process.argv.includes('--software') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
})

try {
  const page = await browser.newPage({ viewport, reducedMotion: 'no-preference' })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  // Serve this build directly to the isolated page. No shared port or stale dist.
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname.slice(1) || 'index.html'
    const file = assets.get(path)
    if (!file) {
      errors.push('Missing asset ' + path)
      return route.abort()
    }
    return route.fulfill({ body: file.type === 'chunk' ? file.code : file.source, contentType: types[extname(path)] })
  })
  await page.goto('http://localhost/?seed=' + seed + '&tick=0')
  await page.waitForFunction(() => document.querySelector('#status')?.textContent === 'Paused')
  const sample = await page.evaluate(scores => {
    const canvas = document.querySelector('#pitch'), gl = canvas.getContext('webgl2')
    if (!gl) throw new Error('This run requires WebGL 2. The fallback map has a different cost.')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'Unknown WebGL 2 renderer'
    const seek = document.querySelector('#seek'), score = document.querySelector('#score')
    const status = document.querySelector('#status'), sizes = new Set(), intervals = []
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Full time was never reached')), 90000)
      const start = performance.now()
      let last = 0, previous = -1, seen = 0
      document.querySelector('#play').click()
      function measure(now) {
        const tick = seek.valueAsNumber
        if (tick < previous || score.textContent !== scores[tick]) return reject(new Error('Replay mismatch at tick ' + tick))
        if (tick !== previous) seen++
        previous = tick
        if (last) intervals.push(now - last)
        last = now
        sizes.add(canvas.width + 'x' + canvas.height)
        if (status.textContent !== 'Full time') return requestAnimationFrame(measure)
        clearTimeout(timeout)
        intervals.sort((a, b) => a - b)
        const ms = now - start
        resolve({
          renderer, buffers: [...sizes], elapsedMs: Math.round(ms), tick, ticksSeen: seen, score: score.textContent,
          fps: +((intervals.length + 1) * 1000 / ms).toFixed(1),
          p95FrameMs: +intervals[Math.floor(.95 * intervals.length)].toFixed(1),
        })
      }
      requestAnimationFrame(measure)
    })
  }, scores)
  assert.deepEqual(errors, [])
  assert.equal(sample.tick, scores.length - 1)
  console.log({ seed, chromium: browser.version(), viewport, ...sample })
} finally {
  await browser.close()
}
