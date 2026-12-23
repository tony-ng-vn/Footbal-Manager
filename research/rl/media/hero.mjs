#!/usr/bin/env node
// Replay -> MP4 of the game's real 3D stage (skinned players, stadium,
// lighting), one frame per call through headless Chrome. 3v3 or 11v11.
//
//   node research/rl/media/hero.mjs --replay match.json.gz --out hero.mp4 --from 14 --to 22 [--format 16x9] [--camera Broadcast]
import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { format, loadReplay, parseSlowmo, plainErrors } from './lib/io.mjs'
import { autoWindow } from './lib/clipspec.mjs'
import { closeStage, heroSpec, renderHero } from './lib/hero.mjs'

plainErrors()

const { values: v } = parseArgs({ options: {
  replay: { type: 'string' }, out: { type: 'string' }, format: { type: 'string', default: '16x9' }, fps: { type: 'string', default: '30' },
  from: { type: 'string' }, to: { type: 'string' }, slowmo: { type: 'string' }, camera: { type: 'string' },
  title: { type: 'string' }, caption: { type: 'string' }, label: { type: 'string' }, role: { type: 'string' }, still: { type: 'string' },
  teams: { type: 'string' }, focus: { type: 'string' }, hold: { type: 'string', default: '1.6' }, 'end-at-goal': { type: 'boolean' },
  selection: { type: 'string' }, footer: { type: 'string' }, zoom: { type: 'string' }, 'ball-marker': { type: 'string' },
  software: { type: 'boolean' }, crf: { type: 'string', default: '18' }, sample: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
} })
if (v.help || !v.replay || !v.out) {
  console.log(`Usage: hero.mjs --replay REPLAY --out FILE.mp4
  --format 16x9|9x16|1x1|WxH (default 16x9)  --fps 30|60  --from S --to S  --slowmo goals | A-B@RATE[,C-D@RATE]
  --camera Broadcast|Wide|Tactical (3v3)  Broadcast|Touchline|Behind goal|Wide|Tactical (11v11)
  --zoom Z (closer on the same camera track; 11v11 broadcast zooms in by itself on a narrow frame)  --ball-marker auto|on|off
  --hold S (freeze on each goal crossing, default 1.6, 0 for none)  --end-at-goal (stop the window on its last goal)
  --title TEXT --caption TEXT --label TEXT --role learned|reference --teams "Home,Away" --focus home-9[,away-7]
  --selection best-case|typical|failure  --footer TEXT  --still S[,S] (PNGs only)  --software (SwiftShader, slow)`)
  process.exit(v.help ? 0 : 1)
}
const replay = loadReplay(v.replay)
if (v.sample) replay.meta.sample = true
const auto = autoWindow(replay)
const size = format(v.format), fps = Number(v.fps)
const spec = heroSpec({
  replays: [replay], ...size, fps,
  from: v.from === undefined ? auto.from : Number(v.from), to: v.to === undefined ? auto.to : Number(v.to),
  slowmo: v.slowmo === 'goals' ? 'goals' : parseSlowmo(v.slowmo), hold: Number(v.hold), endAtGoal: v['end-at-goal'],
  camera: v.camera, zoom: v.zoom === undefined ? undefined : Number(v.zoom), title: v.title, caption: v.caption ?? replay.meta.caption, selection: v.selection, footer: v.footer, software: v.software,
  sides: [{ label: v.label ?? replay.meta.label, role: v.role === 'reference' ? 'hand' : v.role,
    teams: v.teams?.split(','), focus: v.focus?.split(',') }],
})
spec.ballMarker = v['ball-marker']
const out = resolve(v.out)
try {
  if (v.still !== undefined) for (const shot of await renderHero(spec, out, { stills: v.still.split(',') }))
    console.log(JSON.stringify({ out: shot.out, frame: shot.frame, of: shot.frames, ...shot.info }))
  else {
    const done = await renderHero(spec, out, { crf: Number(v.crf) })
    console.log(JSON.stringify({ out, seconds: done.duration, width: done.width, height: done.height, fps: done.fps, bytes: done.bytes, ...done.info }))
  }
} finally {
  await closeStage()
}
