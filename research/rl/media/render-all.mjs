#!/usr/bin/env node
// One experiment folder -> every piece of media for it.
//
//   node research/rl/media/render-all.mjs <experimentDir> [--out DIR] [--formats 9x16,16x9,1x1] [--fps 30]
//
// Reads media.json, ladder.json and results.json. Writes clips, the ladder
// climb, result cards, a 15-40 s reel, and small docs assets. Finished pieces
// are kept between runs; a piece is redrawn only when its inputs change.
// Clips come from recordings in <out>/replays/, made with the recorder in
// research/rl/core when they are not there yet.
import { parseArgs } from 'node:util'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { format, hash, readJson, showcaseRoot, writeJson, plainErrors } from './lib/io.mjs'
import { clipSpec } from './lib/clipspec.mjs'
import { cardSpec, endSpec, headlineText, ladderSpec, simulationText, titleSpec, verdictCheck } from './lib/specs.mjs'
import { facts, picture, replaysFor, segment } from './lib/pipeline.mjs'
import { concat, loop, probe, shrinkPng } from './lib/encode.mjs'
import { closeBrowser } from './lib/stage.mjs'

plainErrors()

const { values: v, positionals } = parseArgs({ allowPositionals: true, options: {
  out: { type: 'string' }, formats: { type: 'string', default: '9x16' }, fps: { type: 'string', default: '30' },
  force: { type: 'boolean' }, recorder: { type: 'string' }, 'silent-audio': { type: 'boolean' },
  replays: { type: 'string' }, rerecord: { type: 'boolean' }, 'no-record': { type: 'boolean' },
  'max-seconds': { type: 'string', default: '40' }, help: { type: 'boolean', short: 'h' },
} })
if (v.help || positionals.length !== 1) {
  console.log(`Usage: render-all.mjs <experimentDir> [--out DIR]
  --formats 9x16[,16x9,1x1]   reel formats (default 9x16)        --fps 30|60
  --replays DIR               look here first for <clipId>.left.json.gz and <clipId>.right.json.gz
  --rerecord                  record every clip again            --no-record      fail instead of recording
  --recorder "CMD {env} {seed} {home} {away} {from} {to} {out}"  use this command per clip side instead of research/rl/core/cli.ts
  --max-seconds 40            reel length budget                 --silent-audio   add a silent track for picky uploaders
  --force                     redraw everything
  Default output: <main checkout>/artifacts/rl-showcase/<experiment>/, with recordings in its replays/ folder`)
  process.exit(v.help ? 0 : 1)
}
const dir = resolve(positionals[0])
const read = name => existsSync(resolve(dir, name)) ? readJson(resolve(dir, name)) : undefined
const media = read('media.json') ?? { clips: [] }
const ladder = read(media.ladder ?? 'ladder.json')
const results = read(media.results ?? 'results.json')
const experiment = media.experiment ?? results?.experiment ?? ladder?.experiment ?? basename(dir)
const out = resolve(v.out ?? resolve(showcaseRoot(), experiment))
const fps = Number(v.fps), opts = { force: v.force }
const sample = !!(media.sample || ladder?.sample || results?.sample)
const title = results?.title ?? ladder?.title ?? experiment
mkdirSync(out, { recursive: true })
console.error(`${experiment} -> ${out}${sample ? '  [SAMPLE DATA]' : ''}`)
const doubt = verdictCheck(results)
if (doubt) console.error('Check the result: ' + doubt)

// Keep the inputs beside the outputs: the grand reel and any later re-render
// read them from here, after the experiment's worktree is gone.
mkdirSync(resolve(out, 'inputs'), { recursive: true })
for (const [name, data] of [['media.json', media], ['ladder.json', ladder], ['results.json', results]])
  if (data) writeJson(resolve(out, 'inputs', name), data, true)

const report = { experiment, out, sample, pieces: [] }
const note = (kind, file, extra = {}) => report.pieces.push({ kind, file, ...extra })
try {
  // Find or record every replay once, before any drawing.
  const { clips, warnings } = replaysFor(dir, media, { out, replays: v.replays, shared: resolve(showcaseRoot(), experiment, 'replays'), recorder: v.recorder, record: !v['no-record'], rerecord: v.rerecord })
  if (warnings.length) report.warnings = warnings

  for (const name of v.formats.split(',')) {
    const size = format(name)
    const parts = []
    const lead = clips.find(c => c.right) ?? clips[0]
    parts.push(await segment(out, `segments/title-${name}.mp4`, titleSpec({ title, subtitle: results?.question, kicker: 'Football simulator, learned player', ...size, fps, sample }),
      hash('title', title, results?.question, sample), opts))

    const rendered = []
    for (const { clip, left, right } of clips) {
      const spec = clipSpec({
        left: left.replay, right: right?.replay, ...size, fps, from: clip.from, to: clip.to, focus: clip.focus ?? [],
        slowmo: clip.slowmo ?? 'goals', title: clip.title ?? title, caption: clip.caption,
        leftLabel: clip.left.label, rightLabel: clip.right?.label, leftRole: clip.left.role, rightRole: clip.right?.role, ghost: clip.ghost, gaze: clip.gaze, zoom: clip.zoom,
        sample: sample || clip.sample,
      })
      const done = await segment(out, `clips/${clip.id}-${name}.mp4`, spec, hash('clip', clip, clip.title ? undefined : title, left.key, right?.key, sample), opts)
      rendered.push({ ...done, clip })
      note('clip', done.out, { id: clip.id, kind: clip.kind, seconds: done.seconds, divergence: spec.divergence })
    }

    let climb
    if (ladder) {
      climb = await segment(out, `ladder-${name}.mp4`, ladderSpec(ladder, { ...size, fps }), hash('ladder', ladder), opts)
      note('ladder', climb.out, { seconds: climb.seconds, verdict: climb.verdict })
      const frame = Math.round(climb.seconds * fps) - Math.ceil(fps * .35)
      await picture(out, `ladder-${name}.png`, ladderSpec(ladder, { ...size, fps }), hash('ladder-png', ladder), frame, opts)
    }
    let card
    if (results) {
      card = await segment(out, `segments/card-${name}.mp4`, cardSpec(results, { ...size, fps, seconds: 3.4 }), hash('card', results), opts)
    }
    const closing = await segment(out, `segments/end-${name}.mp4`, endSpec({
      title, verdict: results?.headline?.verdict, footer: results?.branch,
      lines: [headlineText(results), simulationText(results?.simulations), 'Same seeds and the same physical limits for both players.'].filter(Boolean),
      ...size, fps, sample,
    }), hash('end', title, results?.headline, results?.simulations, results?.branch, sample), opts)

    // Reel: comparison first (the hook), then the climb, then the result.
    // Add clips while the length budget holds; always keep the lead clip.
    const budget = Number(v['max-seconds'])
    const fixed = parts[0].seconds + (climb?.seconds ?? 0) + (card?.seconds ?? 0) + closing.seconds
    const ordered = [...rendered].sort((a, b) => (b.clip === lead?.clip) - (a.clip === lead?.clip) || (b.clip.kind === 'compare') - (a.clip.kind === 'compare'))
    let total = fixed
    for (const r of ordered) {
      if (parts.length > 1 && total + r.seconds > budget) continue
      parts.push(r)
      total += r.seconds
    }
    if (climb) parts.push(climb)
    if (card) parts.push(card)
    parts.push(closing)
    const reel = resolve(out, `reel-${name}.mp4`)
    const done = concat(parts.map(p => p.out), reel, { fps, silentAudio: v['silent-audio'] })
    note('reel', reel, { seconds: done.duration, parts: parts.map(p => basename(p.out)), overBudget: done.duration > budget || undefined })
    console.error(`  reel-${name}.mp4  ${facts(reel)}${done.duration > budget ? '  (over the ' + budget + ' s budget)' : ''}`)
  }

  // Result cards as stills, in the two sizes people post.
  if (results) for (const name of ['4x5', '16x9']) {
    const p = await picture(out, `card-${name}.png`, cardSpec(results, format(name)), hash('card-png', results), 0, opts)
    note('card', p.out)
  }

  // Small assets for docs: a poster and a short loop, each under ~1.5 MB.
  const first = v.formats.split(',')[0]
  const docs = resolve(out, 'docs')
  const posterSource = ladder ? resolve(out, `ladder-${first}.png`) : results ? resolve(out, 'card-4x5.png') : undefined
  if (posterSource) {
    const p = await shrinkPng(posterSource, resolve(docs, 'poster.png'))
    note('poster', p.out, { bytes: p.bytes, width: p.width })
  }
  const loopSource = ladder ? resolve(out, `ladder-${first}.mp4`) : report.pieces.find(p => p.kind === 'clip')?.file
  if (loopSource) {
    const length = Math.min(probe(loopSource).duration, 12)
    for (const ext of ['webp', 'gif']) {
      const l = loop(loopSource, resolve(docs, 'loop.' + ext), { seconds: length, width: ext === 'gif' ? 360 : 420 })
      note('loop', l.out, { bytes: l.bytes, width: l.width, fps: l.fps, overBudget: l.overBudget })
    }
  }
  for (const p of report.pieces) if (!p.bytes && existsSync(p.file)) p.bytes = statSync(p.file).size
  writeJson(resolve(out, 'report.json'), report, true)
  console.log(JSON.stringify(report, null, 2))
} finally {
  await closeBrowser()
}
