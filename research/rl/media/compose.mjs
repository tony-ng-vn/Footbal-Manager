#!/usr/bin/env node
// Join rendered pieces, and build the grand reel across experiments.
//
//   node research/rl/media/compose.mjs reel --out reel.mp4 title.mp4 clip.mp4 ladder.mp4 card.mp4 end.mp4
//   node research/rl/media/compose.mjs grand [--root DIR] [--experiments a,b] [--format 9x16] [--with-clips]
//   node research/rl/media/compose.mjs loop --in clip.mp4 --out loop.webp [--from 0] [--seconds 6] [--width 420]
//   node research/rl/media/compose.mjs poster --in clip.mp4 --at 5 --out poster.png
import { parseArgs } from 'node:util'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { format, hash, readJson, showcaseRoot, writeJson, plainErrors } from './lib/io.mjs'
import { cardSpec, endSpec, footballTime, ladderSpec, titleSpec, verdictCheck } from './lib/specs.mjs'
import { compact } from './lib/text.mjs'
import { facts, segment } from './lib/pipeline.mjs'
import { concat, loop, shrinkPng, still } from './lib/encode.mjs'
import { closeBrowser } from './lib/stage.mjs'

plainErrors()

const [command, ...rest] = process.argv.slice(2)
const { values: v, positionals } = parseArgs({ args: rest, allowPositionals: true, options: {
  out: { type: 'string' }, in: { type: 'string' }, root: { type: 'string' }, experiments: { type: 'string' },
  format: { type: 'string', default: '9x16' }, fps: { type: 'string', default: '30' }, title: { type: 'string' },
  subtitle: { type: 'string' }, 'with-clips': { type: 'boolean' }, 'silent-audio': { type: 'boolean' }, force: { type: 'boolean' },
  from: { type: 'string', default: '0' }, seconds: { type: 'string', default: '6' }, width: { type: 'string', default: '420' },
  at: { type: 'string', default: '0' }, 'max-bytes': { type: 'string', default: '1400000' },
} })
const fps = Number(v.fps)

if (command === 'reel') {
  if (!v.out || !positionals.length) throw new Error('Usage: compose.mjs reel --out FILE.mp4 PART.mp4 [PART.mp4 ...]')
  concat(positionals.map(p => resolve(p)), resolve(v.out), { fps, silentAudio: v['silent-audio'] })
  console.log(JSON.stringify({ out: resolve(v.out), facts: facts(resolve(v.out)), parts: positionals.length }))
} else if (command === 'loop') {
  if (!v.in || !v.out) throw new Error('Usage: compose.mjs loop --in FILE.mp4 --out loop.webp|loop.gif')
  console.log(JSON.stringify(loop(resolve(v.in), resolve(v.out), { from: Number(v.from), seconds: Number(v.seconds), width: Number(v.width), maxBytes: Number(v['max-bytes']) })))
} else if (command === 'poster') {
  if (!v.in || !v.out) throw new Error('Usage: compose.mjs poster --in FILE.mp4 --at SECONDS --out poster.png')
  const raw = resolve(v.out).replace(/\.png$/, '.full.png')
  still(resolve(v.in), Number(v.at), raw)
  console.log(JSON.stringify(await shrinkPng(raw, resolve(v.out), Number(v['max-bytes']))))
} else if (command === 'grand') {
  // Every experiment that render-all has processed leaves its inputs beside
  // its outputs, so this needs no worktree and no retraining.
  const root = resolve(v.root ?? showcaseRoot())
  const names = v.experiments ? v.experiments.split(',') : readdirSync(root).filter(n => !n.startsWith('_') && statSync(resolve(root, n)).isDirectory()).sort()
  const found = names.map(name => {
    const read = file => existsSync(resolve(root, name, 'inputs', file)) ? readJson(resolve(root, name, 'inputs', file)) : undefined
    return { name, dir: resolve(root, name), ladder: read('ladder.json'), results: read('results.json'), media: read('media.json') }
  }).filter(e => e.ladder || e.results)
  // Unless named, sample experiments (smoke tests) stay out of a reel that has real ones.
  const isSample = e => e.ladder?.sample || e.results?.sample || e.media?.sample
  if (!v.experiments && found.some(e => !isSample(e))) found.splice(0, found.length, ...found.filter(e => !isSample(e)))
  if (!found.length) throw new Error(`No rendered experiments under ${root}. Run render-all for each experiment first.`)
  const size = format(v.format), out = resolve(v.out ?? resolve(root, '_grand', `grand-${v.format}.mp4`))
  const work = resolve(out, '..')
  const sample = found.some(isSample)
  const opts = { force: v.force }
  try {
    const parts = []
    const title = v.title ?? `${found.length} experiments: can a learned footballer beat the hand-written one?`
    const subtitle = v.subtitle ?? 'One deterministic simulator. Same seeds and physical limits for both players.'
    parts.push(await segment(work, `segments/title-${v.format}.mp4`, titleSpec({ title, subtitle, kicker: 'Reinforcement learning in a football simulator', ...size, fps, seconds: 2.6, sample }), hash('grand-title', title, subtitle, sample), opts))
    const tally = { win: 0, null: 0, loss: 0 }, totals = { games: 0, chances: 0, simulatedMinutes: 0, decisions: 0, cpuHours: 0 }
    for (const e of found) {
      const doubt = verdictCheck(e.results)
      if (doubt) console.error(`Check ${e.name}: ${doubt}`)
      // Each chapter: a short climb, the comparison if asked for, then the card.
      if (e.ladder) parts.push(await segment(work, `segments/${e.name}-ladder-${v.format}.mp4`, ladderSpec(e.ladder, { ...size, fps, seconds: 3.4, hold: 1.8 }), hash('grand-ladder', e.ladder), opts))
      if (v['with-clips']) {
        const clip = (e.media?.clips ?? []).find(c => c.kind === 'compare') ?? e.media?.clips?.[0]
        const file = clip && resolve(e.dir, 'clips', `${clip.id}-${v.format}.mp4`)
        if (file && existsSync(file)) parts.push({ out: file })
      }
      if (e.results) {
        parts.push(await segment(work, `segments/${e.name}-card-${v.format}.mp4`, cardSpec(e.results, { ...size, fps, seconds: 3 }), hash('grand-card', e.results), opts))
        const verdict = e.results.headline?.verdict
        if (verdict in tally) tally[verdict]++
        const sims = e.results.simulations
        for (const key of ['simulatedMinutes', 'decisions', 'cpuHours']) totals[key] += sims?.[key] ?? 0
        // A drill (07, 09) counts chances of a few seconds each, not matches.
        totals[/chance/i.test(sims?.gamesLabel ?? '') ? 'chances' : 'games'] += sims?.games ?? 0
      }
    }
    // The closing card counts every outcome, including the ones that did not work.
    const judged = tally.win + tally.null + tally.loss
    const lines = []
    if (judged) lines.push(`${tally.win} of ${judged} beat the hand-written player. ${tally.null} showed no clear difference. ${tally.loss} did worse.`)
    if (totals.games) lines.push(`${compact(totals.games)} matches${totals.chances ? ` and ${compact(totals.chances)} drill chances` : ''}, ${footballTime(totals.simulatedMinutes)}, ${compact(totals.cpuHours)} CPU hours.`)
    parts.push(await segment(work, `segments/end-${v.format}.mp4`, endSpec({ title: `${found.length} experiments, one simulator`, lines, ...size, fps, seconds: 3.4, sample }), hash('grand-end', lines, found.length, sample), opts))
    const done = concat(parts.map(p => p.out), out, { fps, silentAudio: v['silent-audio'] })
    const report = { out, seconds: done.duration, width: done.width, height: done.height, bytes: done.bytes, experiments: found.map(e => e.name), tally, totals, sample,
      parts: parts.map(p => basename(p.out)) }
    writeJson(resolve(work, `grand-${v.format}.json`), report, true)
    console.log(JSON.stringify(report, null, 2))
  } finally {
    await closeBrowser()
  }
} else {
  console.log(`Usage: compose.mjs reel|grand|loop|poster ...
  reel   --out FILE.mp4 PART.mp4 ...            join pieces (stream copy when sizes and rates match)
  grand  [--root DIR] [--experiments a,b] [--format 9x16] [--with-clips] [--title TEXT] [--subtitle TEXT]
  loop   --in FILE.mp4 --out loop.webp|gif [--from S] [--seconds S] [--width PX] [--max-bytes N]
  poster --in FILE.mp4 --at S --out poster.png`)
  process.exit(command ? 1 : 0)
}
