#!/usr/bin/env node
// ladder.json -> ladder-climb MP4 (and optionally its final frame as a PNG).
//
//   node research/rl/media/ladder.mjs --ladder ladder.json --out ladder.mp4 [--format 9x16] [--fps 30] [--poster ladder.png]
import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { format, readJson, plainErrors } from './lib/io.mjs'
import { closeBrowser, renderStill, renderVideo } from './lib/stage.mjs'
import { ladderSpec } from './lib/specs.mjs'

plainErrors()

const { values: v } = parseArgs({ options: {
  ladder: { type: 'string' }, out: { type: 'string' }, format: { type: 'string', default: '9x16' }, fps: { type: 'string', default: '30' },
  seconds: { type: 'string' }, hold: { type: 'string' }, poster: { type: 'string' }, still: { type: 'string' },
  'learner-label': { type: 'string' }, crf: { type: 'string', default: '17' }, sample: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
} })
if (v.help || !v.ladder || !v.out) {
  console.log(`Usage: ladder.mjs --ladder ladder.json --out FILE.mp4
  --format 9x16|16x9|1x1|WxH  --fps 30|60  --seconds S (length of the climb)  --hold S (final hold)
  --poster FILE.png (final frame)  --still S[,S] (PNGs only)  --learner-label TEXT  --sample`)
  process.exit(v.help ? 0 : 1)
}
const fps = Number(v.fps)
const spec = ladderSpec(readJson(v.ladder), { ...format(v.format), fps, seconds: v.seconds && Number(v.seconds),
  hold: v.hold && Number(v.hold), learnerLabel: v['learner-label'], sample: v.sample })
const out = resolve(v.out)
try {
  if (v.still !== undefined) for (const at of v.still.split(',')) {
    const shot = await renderStill(spec, out.replace(/\.(mp4|png)$/, '') + '-' + at + '.png', Math.round(Number(at) * fps))
    console.log(JSON.stringify({ out: shot.out, frame: shot.frame, of: shot.frames, ...shot.info }))
  } else {
    // The poster is the last settled frame, before the closing fade.
    const done = await renderVideo(spec, out, { crf: Number(v.crf) })
    if (v.poster) await renderStill(spec, resolve(v.poster), done.info.frames - Math.ceil(fps * .35))
    console.log(JSON.stringify({ out, seconds: done.duration, width: done.width, height: done.height, fps: done.fps, bytes: done.bytes, ...done.info }))
  }
} finally {
  await closeBrowser()
}
