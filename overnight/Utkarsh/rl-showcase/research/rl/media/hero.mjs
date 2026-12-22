#!/usr/bin/env node
// Replay -> MP4 of the game's real 3D stage (skinned players, stadium,
// lighting), one frame per call through headless Chrome.
//
//   node research/rl/media/hero.mjs --replay match.json.gz --out hero.mp4 --from 14 --to 22 [--format 16x9] [--camera Broadcast]
import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from 'vite'
import { format, loadReplay, mediaDir, parseSlowmo, plainErrors, span } from './lib/io.mjs'
import { autoWindow, goalSlowmo, roleOf } from './lib/clipspec.mjs'
import { closeBrowser, renderStill, renderVideo } from './lib/stage.mjs'

plainErrors()

const { values: v } = parseArgs({ options: {
  replay: { type: 'string' }, out: { type: 'string' }, format: { type: 'string', default: '16x9' }, fps: { type: 'string', default: '30' },
  from: { type: 'string' }, to: { type: 'string' }, slowmo: { type: 'string' }, camera: { type: 'string' },
  title: { type: 'string' }, caption: { type: 'string' }, label: { type: 'string' }, still: { type: 'string' },
  software: { type: 'boolean' }, crf: { type: 'string', default: '18' }, sample: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
} })
if (v.help || !v.replay || !v.out) {
  console.log(`Usage: hero.mjs --replay REPLAY --out FILE.mp4
  --format 16x9|9x16|1x1|WxH (default 16x9)  --fps 30|60  --from S --to S  --slowmo goals | A-B@RATE
  --camera Broadcast|Wide|Tactical (3v3)  Broadcast|Touchline|Behind goal|Wide|Tactical (11v11)
  --title TEXT --caption TEXT --label TEXT   --still S[,S] (PNGs only)   --software (SwiftShader, slow)`)
  process.exit(v.help ? 0 : 1)
}
const replay = loadReplay(v.replay)
const hz = replay.meta.hz, fps = Number(v.fps)
const window = autoWindow(replay), held = span(replay)
const from = Math.max(held.start, v.from === undefined ? window.from : Number(v.from))
const to = Math.min(v.to === undefined ? window.to : Number(v.to), held.end)
if (!(to > from)) throw new RangeError(`Empty window ${from}..${to} (the recording holds ${held.start}..${held.end} s).`)
// The viewer's timeline counts ticks from zero. Cut a padded strip and shift
// its events, the way the 11v11 viewer does for its own strips. `first` and
// `last` are match ticks; the recording may itself start after kickoff.
const pad = 3
const first = Math.max(held.tick0, Math.floor((from - pad) * hz))
const last = Math.min(held.tick0 + replay.frames.length - 1, Math.ceil((to + pad) * hz))
const shift = first / hz
const local = list => (list ?? []).filter(e => e.time >= shift && e.time <= last / hz).map(e => ({ ...e, time: e.time - shift }))
const strip = { meta: replay.meta, seed: replay.seed, events: local(replay.events), frameHits: local(replay.frameHits),
  frames: replay.frames.slice(first - held.tick0, last - held.tick0 + 1).map((f, i) => ({ ...f, tick: i })) }
const slow = v.slowmo === 'goals' ? goalSlowmo([replay], from, to) : parseSlowmo(v.slowmo)
const repo = resolve(mediaDir, '../../..')
const server = await createServer({ root: repo, configFile: false, logLevel: 'error', cacheDir: resolve(tmpdir(), 'rl-media-vite'),
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null, fs: { strict: false } } })
await server.listen()
const spec = {
  kind: 'hero', url: server.resolvedUrls.local[0] + 'research/rl/media/hero/hero.html', ...format(v.format), fps,
  browserArgs: v.software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  replay: strip, from: from - shift, to: to - shift, clockOffset: shift, firstTick: first,
  slowmo: slow.map(r => ({ from: r.from - shift, to: r.to - shift, rate: r.rate })),
  camera: v.camera, title: v.title, caption: v.caption ?? replay.meta.caption, label: v.label ?? replay.meta.label,
  role: roleOf(v.label ?? replay.meta.label), sample: v.sample || replay.meta.sample || undefined,
}
const out = resolve(v.out)
try {
  if (v.still !== undefined) for (const at of v.still.split(',')) {
    const shot = await renderStill(spec, out.replace(/\.(mp4|png)$/, '') + '-' + at + '.png', Math.round(Number(at) * fps))
    console.log(JSON.stringify({ out: shot.out, frame: shot.frame, of: shot.frames, ...shot.info }))
  } else {
    const done = await renderVideo(spec, out, { crf: Number(v.crf) })
    console.log(JSON.stringify({ out, seconds: done.duration, width: done.width, height: done.height, fps: done.fps, bytes: done.bytes, ...done.info }))
  }
} finally {
  await closeBrowser()
  await server.close()
}
