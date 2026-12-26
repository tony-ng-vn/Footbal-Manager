// Drive the drawing page frame by frame. The page exposes init(spec) and
// draw(i); time is an argument, never a clock, so the same inputs give the
// same pixels at any machine speed.
import { stripTypeScriptTypes } from 'node:module'
import { readFile } from 'node:fs/promises'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, extname, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { mediaDir } from './io.mjs'
import { encoder, probe } from './encode.mjs'

const chromePaths = [process.env.GAME_CHROMIUM, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium', '/usr/bin/google-chrome']
export const chromePath = () => {
  const found = chromePaths.find(p => p && existsSync(p))
  if (!found) throw new Error('No Chrome found. Set GAME_CHROMIUM to a Chromium executable.')
  return found
}
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }

let shared
export async function browser(args = []) {
  shared ??= await chromium.launch({ executablePath: chromePath(),
    args: ['--force-color-profile=srgb', '--font-render-hinting=none', '--disable-lcd-text', ...args] })
  return shared
}
export async function closeBrowser() {
  const b = shared
  shared = undefined
  await b?.close()
}

export async function openStage(spec) {
  const context = await (await browser(spec.browserArgs)).newContext({ viewport: { width: spec.width, height: spec.height }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.stack || e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.route('http://media.local/**', async route => {
    const path = new URL(route.request().url()).pathname.slice(1) || 'stage.html'
    if (path === 'src/match-view/ball-path.ts') {
      const source = await readFile(resolve(mediaDir, '../../..', path), 'utf8')
      return route.fulfill({ body: stripTypeScriptTypes(source), contentType: types['.js'] })
    }
    const file = resolve(mediaDir, 'web', path)
    if (!file.startsWith(resolve(mediaDir, 'web')) || !existsSync(file)) return route.fulfill({ status: 404, body: 'missing' })
    return route.fulfill({ body: await readFile(file), contentType: types[extname(file)] ?? 'application/octet-stream' })
  })
  // The 3D stage is served by Vite; everything else comes straight from web/.
  await page.goto(spec.url ?? 'http://media.local/stage.html')
  await page.waitForFunction(() => window.__media, undefined, { timeout: 60000 })
  const check = () => { if (errors.length) throw new Error('Drawing page failed: ' + errors.join('\n')) }
  const { url, ...data } = spec
  const info = await page.evaluate(s => window.__media.init(s), data).catch(e => { check(); throw e })
  check()
  return {
    info,
    async frame(i, type = 'image/png') {
      const b64 = await page.evaluate(([i, type]) => window.__media.grab(i, type), [i, type])
      check()
      return Buffer.from(b64, 'base64')
    },
    page,
    close: () => context.close(),
  }
}

// spec -> mp4. Returns ffprobe facts so callers can report without guessing.
export async function renderVideo(spec, out, { crf = 17, quiet = false, stills = [] } = {}) {
  const stage = await openStage(spec)
  const { frames } = stage.info
  const lossless = !!process.env.RL_MEDIA_LOSSLESS
  const enc = encoder(out, { fps: spec.fps, crf, input: lossless ? 'png' : 'mjpeg' })
  const started = Date.now()
  try {
    for (let i = 0; i < frames; i++) {
      await enc.write(await stage.frame(i, lossless ? 'image/png' : 'image/jpeg'))
      for (const s of stills) if (s.frame === i || (s.frame === 'last' && i === frames - 1)) {
        mkdirSync(dirname(s.out), { recursive: true })
        writeFileSync(s.out, await stage.frame(i))
      }
      if (!quiet && (i % 60 === 59 || i === frames - 1))
        process.stderr.write(`\r  ${out.split('/').pop()} ${i + 1}/${frames} frames`)
    }
    await enc.finish()
  } catch (error) {
    await enc.abort()
    throw error
  } finally {
    await stage.close()
  }
  if (!quiet) process.stderr.write(` in ${((Date.now() - started) / 1000).toFixed(1)} s\n`)
  return { ...probe(out), info: stage.info }
}

// spec -> one PNG. frame can be an index, 'last', or a 0..1 fraction of the scene.
export async function renderStill(spec, out, frame = 'last') {
  const stage = await openStage(spec)
  try {
    const { frames } = stage.info
    const i = frame === 'last' ? frames - 1 : frame > 0 && frame < 1 ? Math.round(frame * (frames - 1)) : Math.min(frames - 1, frame)
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, await stage.frame(i))
    return { out, frame: i, frames, info: stage.info }
  } finally {
    await stage.close()
  }
}
