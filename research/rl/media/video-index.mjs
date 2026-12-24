#!/usr/bin/env node
// List every rendered 3D comparison in artifacts/rl-evals/videos/INDEX.md:
// caption, how the moment was picked, the skill number, and both formats.
// Reads the .json written beside each video by hero-compare.mjs.
//
//   node research/rl/media/video-index.mjs [--root artifacts/rl-evals/videos]
import { parseArgs } from 'node:util'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { evalsRoot } from './lib/capture.mjs'

const { values: v } = parseArgs({ options: { root: { type: 'string' } } })
const root = resolve(v.root ?? join(evalsRoot(), 'videos'))
const rows = new Map()
const live = []
const walk = dir => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (name.startsWith('.')) continue
    if (statSync(path).isDirectory()) walk(path)
    else if (name.endsWith('.json') && existsSync(path.replace(/\.json$/, '.mp4'))) {
      const info = JSON.parse(readFileSync(path, 'utf8'))
      if (info.kind === 'live') { live.push({ ...info, file: relative(root, path.replace(/\.json$/, '.mp4')) }); continue }
      if (!info.clip) continue
      const key = info.group + '/' + info.id
      const row = rows.get(key) ?? { ...info, files: {} }
      row.files[info.format] = relative(root, path.replace(/\.json$/, '.mp4'))
      row.seconds = info.seconds
      rows.set(key, row)
    }
  }
}
if (existsSync(root)) walk(root)
const order = { 'best-case': 0, typical: 1, failure: 2 }
const list = [...rows.values()].sort((a, b) => a.group.localeCompare(b.group) ||
  (a.clip.policy ?? a.clip.right?.home ?? '').localeCompare(b.clip.policy ?? b.clip.right?.home ?? '') ||
  (order[a.clip.selection] ?? 3) - (order[b.clip.selection] ?? 3) || a.id.localeCompare(b.id))
const esc = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')
const lines = ['# In-game videos of the RL evaluations', '',
  'Each video is two recordings of one seed drawn in the game\'s own 3D stage on a shared clock: hand-written left (top in 9:16), learned right (bottom).',
  'Rendered by `research/rl/media/hero-compare.mjs`. Selection: **best case** is the largest paired skill gain on eval seeds, **typical** the median paired outcome, **failure** a moment where the policy does worse. "From the experiment" marks a moment taken from an experiment\'s own media list before eval clips existed.', '',
  `${list.length} clips. Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC.`, '']
const reels = existsSync(root) ? readdirSync(root).filter(n => /^reel-.*\.mp4$/.test(n)).sort() : []
if (reels.length) {
  lines.push('## Reel', '', reels.map(n => `[${n}](${n})`).join(' · '), '')
  const plan = join(root, 'reel-plan.json')
  if (existsSync(plan)) {
    lines.push('Parts, in order, from `reel-plan.json` (seconds of each video used):', '')
    for (const part of JSON.parse(readFileSync(plan, 'utf8')).parts) {
      const card = part.card ?? part.end
      if (card) lines.push(`- card: ${esc([card.kicker, card.title].filter(Boolean).join(' · '))}`)
      else lines.push(`- \`${esc(part.video.replace('-{format}', ''))}\` ${part.from ?? 0}–${part.to ?? 'end'}`)
    }
    lines.push('')
  }
}
lines.push('## Clips', '',
  '| Group | Clip | Selection | Format | Seed | Window (s) | Caption | Metric | Files |', '| --- | --- | --- | --- | ---: | --- | --- | --- | --- |')
for (const r of list) {
  const c = r.clip
  const sel = c.selection ?? (r.group === 'experiments' ? 'from the experiment' : '')
  const files = Object.entries(r.files).sort().map(([f, p]) => `[${f}](${p})`).join(' ')
  lines.push(`| ${esc(r.group)} | ${esc(c.title ?? r.id)}<br>\`${esc(r.id)}\` | ${esc(sel)} | ${esc(c.format ?? c.env)} | ${c.seed} | ${c.fromSeconds ?? c.from}–${c.toSeconds ?? c.to} | ${esc(c.caption)} | ${esc(c.metric ?? '')} | ${files} |`)
}
if (live.length) {
  lines.push('', '## The shipped pages', '', 'Two tabs of the real page on one seed, filmed frame by frame by `research/rl/media/live.mjs`; only the URL\'s team changes.', '',
    '| Page | Title | Format | Seed | From (s) | Caption | Addresses | File |', '| --- | --- | --- | ---: | ---: | --- | --- | --- |')
  for (const r of live.sort((a, b) => a.file.localeCompare(b.file)))
    lines.push(`| ${esc(r.page)} | ${esc(r.title)} | ${esc(r.format)} | ${r.seed} | ${r.from} | ${esc(r.caption)} | ${r.urls.map(u => '`' + esc(u) + '`').join('<br>')} | [${esc(r.format)}](${r.file}) |`)
}
lines.push('')
writeFileSync(join(root, 'INDEX.md'), lines.join('\n'))
console.log(`wrote ${join(root, 'INDEX.md')} (${list.length} clips, ${live.length} live)`)
