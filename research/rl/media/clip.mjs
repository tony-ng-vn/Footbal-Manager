#!/usr/bin/env node
// Replay(s) -> tactical MP4.
//
//   node research/rl/media/clip.mjs --left hand.json.gz --right learned.json.gz --out compare.mp4 \
//     --from 12 --to 22.4 --slowmo goals --focus home-8 --title "..." --caption "..."
//   node research/rl/media/clip.mjs --left match.json.gz --out single.mp4 --format 16x9 --fps 60
import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { format, loadReplay, parseSlowmo, plainErrors } from './lib/io.mjs'
import { clipSpec } from './lib/clipspec.mjs'
import { closeBrowser, renderStill, renderVideo } from './lib/stage.mjs'

plainErrors()

const { values: v } = parseArgs({ options: {
  left: { type: 'string' }, right: { type: 'string' }, out: { type: 'string' }, format: { type: 'string', default: '9x16' },
  fps: { type: 'string', default: '30' }, from: { type: 'string' }, to: { type: 'string' }, slowmo: { type: 'string' },
  focus: { type: 'string' }, title: { type: 'string' }, caption: { type: 'string' }, 'left-label': { type: 'string' },
  'right-label': { type: 'string' }, 'left-role': { type: 'string' }, 'right-role': { type: 'string' }, gaze: { type: 'string', default: 'focus' }, ghost: { type: 'boolean' },
  zoom: { type: 'string' }, crf: { type: 'string', default: '17' }, poster: { type: 'string' }, still: { type: 'string' },
  sample: { type: 'boolean' }, 'goal-hold': { type: 'string' }, help: { type: 'boolean', short: 'h' },
} })
if (v.help || !v.left || !v.out) {
  console.log(`Usage: clip.mjs --left REPLAY [--right REPLAY] --out FILE.mp4
  --format 9x16|16x9|1x1|WxH   (default 9x16)     --fps 30|60
  --from S --to S              match seconds; default is the build-up to the first goal
  --slowmo goals | A-B@RATE[,A-B@RATE]            --goal-hold S (freeze on a goal, default 1.3)
  --focus home-8[,away-7]      highlight players  --gaze focus|all|off   --ghost
  --title TEXT --caption TEXT  --left-label TEXT --right-label TEXT
  --left-role learned|reference|neutral  --right-role ...   colour of each side's label (default: left reference, right learned)
  --zoom PX_PER_METRE          force a following view   --poster FILE.png   --still S[,S] (PNGs at output seconds, no video)
  --sample                     stamp SAMPLE DATA (automatic when a replay's meta says so)`)
  process.exit(v.help ? 0 : 1)
}
const fps = Number(v.fps)
if (fps !== 30 && fps !== 60) throw new RangeError('Use --fps 30 or 60.')
const spec = clipSpec({
  left: loadReplay(v.left), right: v.right && loadReplay(v.right), ...format(v.format), fps,
  from: v.from === undefined ? undefined : Number(v.from), to: v.to === undefined ? undefined : Number(v.to),
  slowmo: v.slowmo === 'goals' ? 'goals' : parseSlowmo(v.slowmo), focus: v.focus?.split(',').filter(Boolean),
  title: v.title, caption: v.caption, leftLabel: v['left-label'], rightLabel: v['right-label'], leftRole: v['left-role'], rightRole: v['right-role'], gaze: v.gaze, ghost: v.ghost,
  zoom: v.zoom === undefined ? undefined : Number(v.zoom), sample: v.sample,
  goalHold: v['goal-hold'] === undefined ? undefined : Number(v['goal-hold']),
})
const out = resolve(v.out)
try {
  if (v.still !== undefined) {
    for (const at of v.still.split(',')) {
      const shot = await renderStill(spec, out.replace(/\.(mp4|png)$/, '') + '-' + at + '.png', Math.round(Number(at) * fps))
      console.log(JSON.stringify({ out: shot.out, frame: shot.frame, of: shot.frames, ...shot.info }))
    }
  } else {
    const done = await renderVideo(spec, out, { crf: Number(v.crf), stills: v.poster ? [{ frame: 'last', out: resolve(v.poster) }] : [] })
    console.log(JSON.stringify({ out, seconds: done.duration, width: done.width, height: done.height, fps: done.fps,
      bytes: done.bytes, divergence: spec.divergence, window: [spec.from, spec.to], ...done.info }))
  }
} finally {
  await closeBrowser()
}
