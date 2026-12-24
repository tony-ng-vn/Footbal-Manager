#!/usr/bin/env node
// Film the shipped viewer pages themselves, frame by frame: the 11v11 viewer
// (eleven.html) and the 3v3 Match Lab (/), with a learned preset named in the
// URL. Nothing is screen-recorded. Playwright's fake clock owns the page's
// timers and animation frames, so each output frame advances the page by an
// exact amount of time and the same command gives the same video.
//
//   node research/rl/media/live.mjs capture --page eleven --seed 83167 --home look-around --away hand-written \
//     --from 345 --seconds 8 --out live.mp4 [--size 1920x1080] [--slow 351-353@0.25] [--camera Broadcast]
//
//   # The same seed in two real pages, hand-written beside learned, with the URLs on screen
//   node research/rl/media/live.mjs compare --page eleven --seed 83167 --left home=hand-written --right home=look-around \
//     --from 345 --seconds 8 --format 16x9 --out compare.mp4 [--title T] [--caption T]
import { parseArgs } from 'node:util'
import { mkdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from 'vite'
import { format, mediaDir, plainErrors, writeJson } from './lib/io.mjs'
import { browser, closeBrowser } from './lib/stage.mjs'
import { browserArgs } from './lib/hero.mjs'
import { encoder, ffmpeg, probe } from './lib/encode.mjs'
import { execFileSync } from 'node:child_process'

plainErrors()

const [command, ...rest] = process.argv.slice(2)
const { values: v } = parseArgs({ args: rest, options: {
  page: { type: 'string', default: 'eleven' }, seed: { type: 'string' }, home: { type: 'string' }, away: { type: 'string' },
  left: { type: 'string' }, right: { type: 'string' }, from: { type: 'string', default: '0' }, seconds: { type: 'string', default: '8' },
  slow: { type: 'string' }, camera: { type: 'string', default: 'Broadcast' }, size: { type: 'string' }, format: { type: 'string', default: '16x9' },
  fps: { type: 'string', default: '30' }, out: { type: 'string' }, title: { type: 'string' }, caption: { type: 'string' },
  'left-label': { type: 'string' }, 'right-label': { type: 'string' }, scale: { type: 'string', default: '1' },
  software: { type: 'boolean' }, crf: { type: 'string', default: '19' }, keep: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
} })
if (v.help || !['capture', 'compare'].includes(command) || !v.seed || !v.out) {
  console.log(`Usage:
  live.mjs capture --page eleven|lab --seed S [--home P] [--away P] --from SECONDS --seconds N --out FILE.mp4
           [--size WxH] [--slow A-B@0.5|0.25] [--camera Broadcast|Touchline|...] [--scale 1|2]
  live.mjs compare --page eleven|lab --seed S --left home=P[,away=P] --right home=P[,away=P] --from S --seconds N
           --format 16x9|9x16 --out FILE.mp4 [--title T] [--caption T] [--left-label T] [--right-label T]`)
  process.exit(v.help ? 0 : 1)
}

const repo = resolve(mediaDir, '../../..')
const fps = Number(v.fps)
// The fake clock fires animation frames every 16 ms. Two per output frame
// keeps motion even; the page's own speed control gives slower rates.
const FRAME_MS = 32
const HZ = 20

let server
async function base() {
  server ??= await createServer({ root: repo, configFile: false, logLevel: 'error', cacheDir: resolve(tmpdir(), 'rl-live-vite'),
    server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null } })
  if (!server.httpServer?.listening) await server.listen()
  return server.resolvedUrls.local[0]
}

const pageUrl = (root, { page, seed, home, away, tick, camera }) => {
  const q = new URLSearchParams({ seed: String(seed) })
  if (home) q.set('home', home)
  if (away) q.set('away', away)
  // The shown address names the match and its teams; the start tick and
  // camera are only where the film begins and how it looks.
  const shown = (page === 'eleven' ? 'eleven.html' : '/') + '?' + q
  q.set('tick', String(tick))
  if (camera) q.set('camera', camera)
  return { full: root + (page === 'eleven' ? 'eleven.html' : '') + '?' + q, shown }
}

// "351-353@0.25" in match seconds -> speed changes keyed by match time.
function slowRanges(text) {
  if (!text) return []
  return text.split(',').map(part => {
    const m = part.trim().match(/^([\d.]+)-([\d.]+)@(0\.5|0\.25|0\.125)$/)
    if (!m) throw new RangeError(`--slow takes FROM-TO@0.5|0.25|0.125 in match seconds (the page's own speeds), got ${part}`)
    return { from: Number(m[1]), to: Number(m[2]), rate: Number(m[3]) }
  })
}

// One page, filmed from a paused start tick for N match seconds.
async function capture({ page: kind, seed, home, away, from, seconds, slow, camera, width, height, scale, out }) {
  const root = await base()
  const tick = Math.max(0, Math.round(from * HZ))
  const url = pageUrl(root, { page: kind, seed, home, away, tick, camera })
  const b = await browser(browserArgs(v.software))
  const context = await b.newContext({ viewport: { width, height }, deviceScaleFactor: scale })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  // Install fake timers, then stop their natural flow: from here only
  // runFor moves the page's time.
  await page.clock.install({ time: new Date('2026-12-24T12:00:00Z') })
  await page.goto(url.full)
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 50))
  const check = () => { if (errors.length) throw new Error('The page failed: ' + errors.join(' | ')) }
  // Run the page's clock until the match is drawn and paused at the start.
  const ready = kind === 'eleven'
    ? () => page.evaluate(() => document.getElementById('match')?.dataset.state)
    : () => page.evaluate(() => window.__MATCH__ ? (window.__MATCH__.getState().paused ? 'paused' : 'playing') : 'loading')
  for (let i = 0; ; i++) {
    await page.clock.runFor(200)
    check()
    const state = await ready()
    if (state === 'paused') break
    if (state === 'failed') throw new Error('The page reports a failed match: ' + await page.textContent('#loading'))
    if (i > 900) throw new Error(`The page never became ready (state ${state}).`)
    if (i % 10 === 9) await new Promise(r => setTimeout(r, 200)) // let the simulation worker run
  }
  const label = await page.evaluate(() => [...document.querySelectorAll('#home,#away,.team,.scoreboard')].map(e => e.textContent?.trim()).filter(Boolean).join(' | '))
  // Play, then advance exactly FRAME_MS of page time per output frame.
  const speedTo = async rate => page.evaluate(rate => {
    const s = document.getElementById('speed') ?? document.querySelector('select[name=speed], #speed')
    if (!s) return false
    s.value = String(rate)
    s.dispatchEvent(new Event('change', { bubbles: true }))
    return s.value === String(rate)
  }, rate)
  await speedTo(1)
  if (kind === 'eleven') await page.evaluate(() => document.getElementById('play').click())
  else await page.evaluate(() => window.__MATCH__.resume())
  const enc = encoder(out, { fps, crf: Number(v.crf), input: 'mjpeg' })
  const ranges = slowRanges(slow)
  let t = tick / HZ, rate = 1, n = 0
  const started = Date.now()
  try {
    // Page time advances by FRAME_MS * rate of match time per frame (rate 1 is 0.96 of real time at 30 fps).
    while (t < from + seconds) {
      const want = ranges.find(r => t >= r.from && t < r.to)?.rate ?? 1
      if (want !== rate) { await speedTo(want); rate = want }
      await page.clock.runFor(FRAME_MS)
      check()
      t += FRAME_MS / 1000 * rate
      const shot = await page.screenshot({ type: 'jpeg', quality: 94, scale: 'css' })
      await enc.write(shot)
      if (++n % 60 === 0) process.stderr.write(`\r  ${out.split('/').pop()} ${n} frames, match ${t.toFixed(1)} s`)
    }
    // Hold the last picture briefly so a reel can cut cleanly.
    await enc.finish()
  } catch (error) {
    await enc.abort()
    throw error
  } finally {
    await context.close()
  }
  process.stderr.write(` in ${((Date.now() - started) / 1000).toFixed(1)} s\n`)
  return { out, url: url.shown, label, frames: n, ...probe(out) }
}

const sideArgs = text => Object.fromEntries((text ?? '').split(',').filter(Boolean).map(kv => kv.split('=')))

// A header drawn by Chrome in the showcase's type, as a PNG ffmpeg can lay over the two captures.
async function headerPng(file, { width, height, title, caption, labels, urls, tall, panel }) {
  const b = await browser(browserArgs(v.software))
  const page = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage()
  const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))
  const chip = (text, colour, ink) => `<span class="chip" style="background:${colour};color:${ink}">${esc(text)}</span>`
  const top = tall ? 196 : 34
  await page.setContent(`<!doctype html><style>
    body{margin:0;width:${width}px;height:${height}px;background:transparent;font-family:"Avenir Next","Helvetica Neue",sans-serif;color:#f3f6f1}
    .band{position:absolute;left:0;top:0;width:${width}px;height:${panel.y0}px;background:#0d1b26}
    .foot{position:absolute;left:0;top:${panel.y1}px;width:${width}px;height:${height - panel.y1}px;background:#0d1b26}
    h1{position:absolute;left:54px;top:${top}px;margin:0;font:700 ${tall ? 60 : 50}px "DIN Condensed",sans-serif;letter-spacing:.2px;width:${width - 108}px;line-height:1}
    p.cap{position:absolute;left:54px;top:${top + (tall ? 70 : 58)}px;margin:0;font-weight:600;font-size:${tall ? 30 : 25}px;color:#d5e0e6;width:${width - 108}px;line-height:1.2}
    .side{position:absolute;display:flex;gap:12px;align-items:center;white-space:nowrap}
    .chip{font:700 ${tall ? 30 : 26}px "DIN Condensed",sans-serif;padding:${tall ? '9px 18px 5px' : '8px 16px 4px'};border-radius:30px;flex:none}
    .url{font:500 ${tall ? 19 : 15}px Menlo,monospace;color:#c9d6de;background:rgba(8,18,24,.82);padding:5px 10px;border-radius:8px;overflow:hidden;text-overflow:ellipsis}
  </style>
  <div class="band"></div><div class="foot"></div>
  <h1>${esc(title)}</h1><p class="cap">${esc(caption)}</p>
  ${panel.rects.map((r, k) => `<div class="side" style="left:${r.x + 16}px;top:${tall ? r.y - 52 : r.y - 50}px;max-width:${r.w - 32}px">${chip(labels[k], k ? '#ff4d94' : '#9fb3c2', k ? '#2a0716' : '#0d1b26')}<span class="url">${esc(urls[k])}</span></div>`).join('')}
  `)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: file, omitBackground: true })
  await page.context().close()
}

try {
  if (command === 'capture') {
    const size = v.size ? (([w, h]) => ({ width: w, height: h }))(v.size.split('x').map(Number)) : format(v.format)
    const result = await capture({ page: v.page, seed: Number(v.seed), home: v.home, away: v.away, from: Number(v.from), seconds: Number(v.seconds),
      slow: v.slow, camera: v.camera, ...size, scale: Number(v.scale), out: resolve(v.out) })
    console.log(JSON.stringify(result))
  } else {
    // Two real pages of one seed, each filmed at its panel's size, then laid
    // side by side (16:9) or stacked (9:16) under one header.
    const { width: W, height: H } = format(v.format)
    const tall = H / W > 1.2
    // H.264 4:2:0 needs even sizes for each filmed panel.
    const gap = 8, even = n => n - (n % 2)
    const panel = tall
      ? (() => { const y0 = 470, y1 = H - 250, h = even(Math.floor((y1 - y0 - gap) / 2)); return { y0, y1, rects: [{ x: 0, y: y0, w: W, h }, { x: 0, y: y0 + h + gap, w: W, h }] } })()
      : (() => { const y0 = 230, w = even(Math.floor((W - gap) / 2)); return { y0, y1: H, rects: [{ x: 0, y: y0, w, h: even(H - y0) }, { x: W - w, y: y0, w, h: even(H - y0) }] } })()
    // Each panel starts below its label row.
    const labelRow = tall ? 0 : 0
    const work = resolve(dirname(resolve(v.out)), '.live-' + Date.now())
    mkdirSync(work, { recursive: true })
    const sides = [sideArgs(v.left), sideArgs(v.right)]
    const caps = []
    for (const [k, side] of sides.entries()) {
      const r = panel.rects[k]
      caps.push(await capture({ page: v.page, seed: Number(v.seed), home: side.home, away: side.away, from: Number(v.from), seconds: Number(v.seconds),
        slow: v.slow, camera: v.camera, width: r.w, height: r.h - labelRow, scale: 1, out: resolve(work, `side-${k}.mp4`) }))
    }
    const header = resolve(work, 'header.png')
    await headerPng(header, { width: W, height: H, tall, panel, title: v.title ?? `Seed ${v.seed} in the real ${v.page === 'eleven' ? '11v11 viewer' : '3v3 Match Lab'}`,
      caption: v.caption ?? 'Same seed, same page. Only the team named in the URL changes.',
      labels: [v['left-label'] ?? 'Hand-written', v['right-label'] ?? 'Learned'], urls: caps.map(c => c.url) })
    const [a, bRect] = panel.rects
    const graph = `color=c=0x0d1b26:s=${W}x${H}:r=${fps}[bg];[bg][0:v]overlay=${a.x}:${a.y + labelRow}:shortest=1[l];[l][1:v]overlay=${bRect.x}:${bRect.y + labelRow}:shortest=1[m];[m][2:v]overlay=0:0:shortest=1,format=yuv420p[out]`
    execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', caps[0].out, '-i', caps[1].out, '-loop', '1', '-i', header,
      '-filter_complex', graph, '-map', '[out]', '-c:v', 'libx264', '-preset', 'fast', '-crf', String(v.crf), '-pix_fmt', 'yuv420p',
      '-profile:v', 'high', '-r', String(fps), '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
      '-movflags', '+faststart', '-an', resolve(v.out)])
    if (!v.keep) rmSync(work, { recursive: true, force: true })
    const done = { out: resolve(v.out), ...probe(resolve(v.out)), sides: caps.map(c => ({ url: c.url, label: c.label, frames: c.frames })) }
    // Beside the video, for video-index.mjs: what was filmed and from which addresses.
    writeJson(resolve(v.out).replace(/\.mp4$/, '.json'), { kind: 'live', format: v.format, page: v.page, seed: Number(v.seed),
      from: Number(v.from), seconds: Number(v.seconds), slow: v.slow, title: v.title, caption: v.caption,
      labels: [v['left-label'] ?? 'Hand-written', v['right-label'] ?? 'Learned'], urls: caps.map(c => c.url), duration: done.duration }, true)
    console.log(JSON.stringify(done))
  }
} finally {
  await closeBrowser()
  await server?.close()
}
