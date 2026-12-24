#!/usr/bin/env node
// Two recordings of one seed in the game's 3D stage on a shared match clock:
// hand-written on the left (or top), learned on the right (or bottom).
//
//   node research/rl/media/hero-compare.mjs --left hand.json.gz --right learned.json.gz --out compare.mp4 \
//     [--format 16x9|9x16] [--from S --to S] [--slowmo A-B@RATE] [--hold 1.6] [--focus home-9] [--title ...] [--caption ...]
//
//   # Record and render one entry of an eval clips.json (both formats by default)
//   node research/rl/media/hero-compare.mjs clip --clips research/rl/evals/eleven/clips.json --id ID [--formats 16x9,9x16]
//
//   # Record and render a compare clip from an experiment's media.json ("from the experiment")
//   node research/rl/media/hero-compare.mjs media --media research/rl/experiments/05-offball-mappo/media.json --id CLIP
//
//   # Join rendered clips with title cards
//   node research/rl/media/hero-compare.mjs reel --plan reel.json --format 16x9 --out reel.mp4
import { parseArgs } from 'node:util'
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { format, hash, loadReplay, parseSlowmo, plainErrors, writeJson } from './lib/io.mjs'
import { closeStage, heroSpec, renderHero } from './lib/hero.mjs'
import { clipReplays, evalsRoot, outputs } from './lib/capture.mjs'
import { concat, probe, trim } from './lib/encode.mjs'
import { segment } from './lib/pipeline.mjs'
import { titleSpec, endSpec } from './lib/specs.mjs'

plainErrors()

const [first, ...rest] = process.argv.slice(2)
const command = ['clip', 'media', 'reel'].includes(first) ? first : 'compare'
const args = command === 'compare' ? process.argv.slice(2) : rest
const { values: v } = parseArgs({ args, options: {
  left: { type: 'string' }, right: { type: 'string' }, out: { type: 'string' }, format: { type: 'string', default: '16x9' },
  formats: { type: 'string', default: '16x9,9x16' }, fps: { type: 'string', default: '30' },
  from: { type: 'string' }, to: { type: 'string' }, slowmo: { type: 'string' }, hold: { type: 'string', default: '1.6' },
  camera: { type: 'string' }, zoom: { type: 'string' }, focus: { type: 'string' }, 'left-focus': { type: 'string' }, 'right-focus': { type: 'string' },
  title: { type: 'string' }, caption: { type: 'string' }, 'left-label': { type: 'string' }, 'right-label': { type: 'string' },
  'left-note': { type: 'string' }, 'right-note': { type: 'string' }, teams: { type: 'string' },
  selection: { type: 'string' }, footer: { type: 'string' }, 'ball-marker': { type: 'string' }, 'end-at-goal': { type: 'boolean' },
  clips: { type: 'string' }, media: { type: 'string' }, id: { type: 'string' }, group: { type: 'string' }, plan: { type: 'string' },
  replays: { type: 'string' }, 'out-dir': { type: 'string' }, still: { type: 'string' }, force: { type: 'boolean' },
  software: { type: 'boolean' }, crf: { type: 'string', default: '20' }, help: { type: 'boolean', short: 'h' },
} })
const list = text => text ? text.split(',').map(s => s.trim()).filter(Boolean) : undefined
const fps = Number(v.fps)

function usage(code = 1) {
  console.log(`Usage:
  hero-compare.mjs --left L.json.gz --right R.json.gz --out FILE.mp4 [--format 16x9|9x16] [--from S --to S]
      [--slowmo A-B@RATE[,..] | goals] [--hold S] [--camera Broadcast|Touchline|...] [--focus id[,id]]
      [--title T] [--caption T] [--left-label T] [--right-label T] [--left-note T] [--right-note T]
      [--selection best-case|typical|failure] [--footer T] [--ball-marker auto|on|off] [--end-at-goal] [--still S,..]
  hero-compare.mjs clip  --clips research/rl/evals/<group>/clips.json --id ID [--formats 16x9,9x16] [--force]
  hero-compare.mjs media --media research/rl/experiments/<exp>/media.json --id CLIP [--formats ..]
  hero-compare.mjs reel  --plan reel.json --format 16x9 --out reel.mp4`)
  process.exit(code)
}
if (v.help) usage(0)

async function render({ left, right, out, size, still, ...opts }) {
  const spec = heroSpec({ replays: [left, right], ...size, fps, software: v.software, ...opts })
  spec.ballMarker = opts.ballMarker
  if (still) return renderHero(spec, out, { stills: still })
  const done = await renderHero(spec, out, { crf: Number(v.crf) })
  return { out, seconds: +done.duration.toFixed(2), width: done.width, height: done.height, fps: done.fps, bytes: done.bytes,
    split: spec.divergence, window: spec.window }
}

// A clip entry (eval clips.json or experiment media.json) -> render options.
function optionsOf(clip, sides) {
  const slowmo = clip.slowmo === 'goals' ? 'goals' : parseSlowmo(clip.slowmo)
  const focus = clip.focus ?? (clip.focusPlayer ? [clip.focusPlayer] : undefined)
  return {
    from: clip.fromSeconds ?? clip.from, to: clip.toSeconds ?? clip.to, slowmo, hold: clip.hold ?? Number(v.hold),
    camera: clip.camera ?? v.camera, zoom: clip.zoom ?? (v.zoom === undefined ? undefined : Number(v.zoom)), title: clip.title, caption: clip.caption,
    ballMarker: clip.ballMarker ?? v['ball-marker'],
    selection: clip.selection ? clip.selection.replace(/-/g, ' ') : clip.fromExperiment ? 'from the experiment' : undefined,
    footer: clip.metric ?? clip.footer, endAtGoal: clip.endAtGoal,
    sides: sides.map((s, k) => ({ label: s.label, role: s.role === 'reference' ? 'hand' : s.role, team: s.team,
      focus: s.focus ?? (k === 1 || !clip.focusRightOnly ? focus : undefined), note: s.note, teams: s.teams })),
  }
}

// Short names for the experiments, for clips taken from their media.json.
function experimentTitle(id = '') {
  const names = { '01': 'Evolved game plan', '02': 'Learned pass and shot values', '03': 'Learned release timing',
    '04': 'Press or cover after losing the ball', '05': 'Learned off-ball movement', '06': 'Learned gaze',
    '07': 'Learned finishing against the keeper', '08': 'Self-play league champion', '09': 'Placed contact on shots',
    '10': 'Look around while watching the ball' }
  const n = id.slice(0, 2)
  return names[n] ? `${n} · ${names[n]}` : undefined
}

try {
  if (command === 'compare') {
    if (!v.left || !v.right || !v.out) usage()
    const left = loadReplay(v.left), right = loadReplay(v.right)
    const focus = list(v.focus)
    const result = await render({ left, right, out: resolve(v.out), size: format(v.format), still: list(v.still),
      from: v.from === undefined ? undefined : Number(v.from), to: v.to === undefined ? undefined : Number(v.to),
      slowmo: v.slowmo === 'goals' ? 'goals' : parseSlowmo(v.slowmo), hold: Number(v.hold), camera: v.camera,
      zoom: v.zoom === undefined ? undefined : Number(v.zoom),
      title: v.title, caption: v.caption, selection: v.selection, footer: v.footer, ballMarker: v['ball-marker'], endAtGoal: v['end-at-goal'],
      sides: [
        { label: v['left-label'] ?? left.meta.label ?? 'Hand-written', focus: list(v['left-focus']) ?? focus, note: v['left-note'], teams: list(v.teams), role: 'hand' },
        { label: v['right-label'] ?? right.meta.label ?? 'Learned', focus: list(v['right-focus']) ?? focus, note: v['right-note'], teams: list(v.teams), role: 'learned' },
      ] })
    console.log(JSON.stringify(result, null, 1))
  } else if (command === 'clip' || command === 'media') {
    const source = command === 'clip' ? v.clips : v.media
    if (!source || !v.id) usage()
    const data = JSON.parse(readFileSync(source, 'utf8'))
    const entries = Array.isArray(data) ? data : data.clips
    const clip = entries.find(c => c.id === v.id)
    if (!clip) throw new Error(`No clip ${v.id} in ${source}. Known: ${entries.map(c => c.id).join(', ')}`)
    if (command === 'media') clip.fromExperiment = true
    const group = v.group ?? (command === 'clip' ? basename(dirname(resolve(source))) : 'experiments')
    const { left, right, files, team } = await clipReplays(clip, { source: resolve(source), group, replays: v.replays, kind: command })
    const sides = [{ team, ...clip.left }, { team, ...clip.right }]
    if (command === 'media' && !clip.title) clip.title = experimentTitle(data.experiment)
    const opts = optionsOf(clip, sides)
    for (const name of list(v.formats)) {
      const out = outputs(group, clip.id, name, v['out-dir'])
      // The selection rule is not drawn, so rewording it keeps the video.
      const { rule, ...drawn } = clip
      const key = hash(drawn, files.map(f => statSync(f).mtimeMs), name, readFileSync(resolve(dirname(new URL(import.meta.url).pathname), 'hero/hero.js')))
      if (!v.force && !v.still && existsSync(out.video) && existsSync(out.key) && JSON.parse(readFileSync(out.key, 'utf8')) === key) {
        if (existsSync(out.info)) writeJson(out.info, { ...JSON.parse(readFileSync(out.info, 'utf8')), clip }, true)
        console.error(`kept ${out.video}`)
        continue
      }
      const result = await render({ left, right, out: out.video, size: format(name), still: list(v.still), ...opts })
      if (!v.still) {
        writeJson(out.key, key)
        writeJson(out.info, { id: clip.id, group, format: name, ...result, clip }, true)
      }
      console.log(JSON.stringify(Array.isArray(result) ? result.map(r => r.out) : result))
    }
  } else if (command === 'reel') {
    // plan: { parts: [{ card: { title, subtitle, kicker, seconds, settled } } | { video: "path-{format}.mp4", from, to } | { end: { title, lines } }] }
    if (!v.plan || !v.out) usage()
    const plan = JSON.parse(readFileSync(v.plan, 'utf8'))
    const size = format(v.format), out = resolve(v.out), work = resolve(dirname(out), 'segments')
    mkdirSync(work, { recursive: true })
    const parts = []
    let n = 0
    for (const part of plan.parts) {
      n++
      if (part.card) {
        const spec = titleSpec({ ...part.card, ...size, fps, seconds: part.card.seconds ?? 2.4 })
        parts.push((await segment(work, `card-${n}-${v.format}.mp4`, spec, hash('reel-card', part.card))).out)
      } else if (part.end) {
        const spec = endSpec({ ...part.end, ...size, fps, seconds: part.end.seconds ?? 3 })
        parts.push((await segment(work, `end-${n}-${v.format}.mp4`, spec, hash('reel-end', part.end))).out)
      } else if (part.video) {
        const file = resolve(dirname(resolve(v.plan)), part.video.replace('{format}', v.format))
        if (!existsSync(file)) throw new Error('Missing reel part ' + file)
        if (part.from === undefined && part.to === undefined) { parts.push(file); continue }
        // A part of the clip (seconds of the video), kept while the clip is unchanged.
        const cut = resolve(work, `cut-${hash(file, statSync(file).mtimeMs, part.from, part.to)}.mp4`)
        if (!existsSync(cut)) trim(file, cut, { from: part.from, to: part.to, fps })
        parts.push(cut)
      }
    }
    const done = concat(parts, out, { fps })
    console.log(JSON.stringify({ out, seconds: done.duration, width: done.width, height: done.height, bytes: done.bytes, parts: parts.length }))
  }
} finally {
  await closeStage()
}
