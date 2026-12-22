#!/usr/bin/env node
// Development inputs for the renderers. The replays are real simulator
// output. The ladder and results are invented, flagged "sample": true, and
// every renderer stamps SAMPLE DATA over anything carrying that flag.
//
//   node research/rl/media/sample.mjs [--out DIR] [--fresh]   (--fresh simulates the replays again)
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { mediaDir, readJson, showcaseRoot, withMeta, writeJson, plainErrors } from './lib/io.mjs'
import { simulate } from '../../../src/small-match/engine.ts'
import { makeBrain } from '../../../src/small-match/player.ts'
import { support } from '../../../src/small-match/team.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { trackBall } from '../../../src/small-match/perception/gaze.ts'

plainErrors()

const { values } = parseArgs({ options: { out: { type: 'string' }, fresh: { type: 'boolean' } } })
const out = resolve(values.out ?? resolve(showcaseRoot(), '_samples/inputs'))
mkdirSync(out, { recursive: true })
const repo = resolve(mediaDir, '../../..')

// Keep only what a replay file needs. Gaze is the achieved line of sight,
// copied from the observer hook exactly as the match inspector does.
function record(seed, seconds, variantHome) {
  const seen = []
  const observe = b => (seen[b.tick] ??= new Map()).set(b.self.id, b.gaze)
  const base = makeBrain(support)
  const home = variantHome ? makeBrain(support, { attention: trackBall, observe }) : base
  const replay = simulate({ seed, seconds, brains: [home, base], motor })
  if (variantHome) for (const f of replay.frames) f.gaze = f.players.map(p => seen[f.tick]?.get(p.id) ?? null)
  return replay
}

const seed = 24, seconds = 30
const missing = name => values.fresh || !existsSync(resolve(out, name))
if (missing(`3v3-seed${seed}-hand.json.gz`)) writeJson(resolve(out, `3v3-seed${seed}-hand.json.gz`), withMeta(record(seed, seconds, false),
  { labels: ['Hand-written', 'Hand-written'], experiment: 'sample-experiment' }))
// A hand-written variant (the home side tracks the ball with its gaze)
// stands in for a learned policy until a real one exists.
if (missing(`3v3-seed${seed}-standin.json.gz`)) writeJson(resolve(out, `3v3-seed${seed}-standin.json.gz`), withMeta(record(seed, seconds, true),
  { labels: ['Stand-in', 'Hand-written'], experiment: 'sample-experiment', sample: true }))
if (missing('3v3-seed42.json.gz')) writeJson(resolve(out, '3v3-seed42.json.gz'), withMeta(record(42, 60, false), { labels: ['Amber', 'Cobalt'] }))

if (missing('11v11-seed83167.json.gz')) {
  const eleven = resolve(out, '11v11-seed83167.raw.json')
  execFileSync(process.execPath, ['tools/play-match.ts', '--seed', '83167', '--seconds', '60', '--record', eleven], { cwd: repo, stdio: 'ignore' })
  const raw = readJson(eleven)
  rmSync(eleven)
  writeJson(resolve(out, '11v11-seed83167.json.gz'), withMeta({ seed: raw.seed, frames: raw.frames, events: raw.events, frameHits: raw.frameHits },
    { env: '11v11', labels: ['Sky', 'Red'], pitch: { length: raw.config.pitch.length, width: raw.config.pitch.width, goalWidth: raw.config.pitch.goalWidth } }))
}

// Invented numbers from here on.
function ladder(experiment, title, curve) {
  const steps = [0, 100, 200, 300, 400, 600, 800, 1000, 1200, 1500, 1800, 2000]
  const entries = [
    { id: 'baseline', label: 'Hand-written', kind: 'baseline', step: 0, elo: 1000, lo: 1000, hi: 1000, games: 0, spec: 'hand' },
    { id: 'random', label: 'Random actions', kind: 'opponent', step: 0, elo: 642, lo: 610, hi: 674, games: 400, spec: 'random' },
    { id: 'chaser', label: 'Ball chaser', kind: 'opponent', step: 0, elo: 871, lo: 846, hi: 896, games: 400, spec: 'chaser' },
    { id: 'gaze', label: 'Hand-written + scan', kind: 'opponent', step: 0, elo: 1068, lo: 1041, hi: 1095, games: 400, spec: 'hand-gaze' },
  ]
  steps.forEach((k, i) => {
    const elo = Math.round(curve(k / 2000, i))
    const half = Math.round(46 - 14 * i / steps.length)
    entries.push({ id: 'ckpt-' + k, label: k ? k + 'K steps' : 'Untrained', kind: i === steps.length - 1 ? 'final' : 'checkpoint',
      step: k * 1000, elo, lo: elo - half, hi: elo + half, games: 400, spec: 'ckpt-' + k })
  })
  return { experiment, title, env: '3v3', sample: true, xLabel: 'Training steps', anchor: { id: 'baseline', elo: 1000 }, entries }
}
const wobble = [0, 14, -9, 22, -6, 11, -18, 9, 4, -7, 6, 0]
const rising = ladder('sample-experiment', 'Sample: learning when to press',
  (u, i) => 628 + 540 * (1 - Math.exp(-3.1 * u)) / (1 - Math.exp(-3.1)) + wobble[i])
const falling = ladder('sample-flat', 'Sample: a run that did not work',
  (u, i) => 905 + 70 * Math.sin(u * 5) * (1 - u) - 40 * u + wobble[i])

function results(experiment, title, question, headline, iterations) {
  return { experiment, branch: 'utkarsh/' + experiment, title, question, sample: true, headline,
    simulations: { games: 48200, simulatedMinutes: 24100, decisions: 173_500_000, cpuHours: 61.5 },
    panels: [], iterations }
}

const dir = resolve(out, 'sample-experiment')
writeJson(resolve(dir, 'ladder.json'), rising, true)
writeJson(resolve(dir, 'results.json'), results('sample-experiment', 'Sample: learning when to press',
  'Can a learned policy decide when to press better than the hand-written rule?',
  { metric: 'Goal difference per match', baseline: 0.02, learned: 0.41, delta: 0.39, ci95: [0.27, 0.51], n: 4000, unit: 'goals', verdict: 'win' },
  [{ n: 1, expected: 'Reward on goals alone is enough', observed: 'No learning in 400K steps', change: 'Added a small reward for winning the ball' },
    { n: 2, expected: 'Shaped reward lifts Elo past the baseline', observed: '+168 Elo after 2M steps', change: 'Kept; next test is held-out seeds' }]), true)
writeJson(resolve(dir, 'media.json'), { experiment: 'sample-experiment', ladder: 'ladder.json', clips: [
  { id: 'press-goal', kind: 'compare', env: '3v3', seed, from: 12, to: 22.4,
    left: { label: 'Hand-written', home: 'hand', away: 'hand', replay: `../3v3-seed${seed}-hand.json.gz` },
    right: { label: 'Learned', home: 'standin', away: 'hand', replay: `../3v3-seed${seed}-standin.json.gz` },
    caption: 'Same kickoff, same seed. Only the home side differs.', focus: ['home-8'] },
  { id: 'single', kind: 'single', env: '3v3', seed, from: 14, to: 22.4,
    left: { label: 'Learned', home: 'standin', away: 'hand', replay: `../3v3-seed${seed}-standin.json.gz` },
    caption: 'The move that ends in the goal.', focus: ['home-8'] },
] }, true)

const flat = resolve(out, 'sample-flat')
writeJson(resolve(flat, 'ladder.json'), falling, true)
writeJson(resolve(flat, 'results.json'), results('sample-flat', 'Sample: a run that did not work',
  'Does a larger network learn to keep possession longer?',
  { metric: 'Possession share', baseline: 50.1, learned: 48.6, delta: -1.5, ci95: [-3.4, 0.4], n: 2000, unit: '%', verdict: 'null' },
  [{ n: 1, expected: 'More capacity, longer possession', observed: 'No change outside the interval', change: 'Stopped; kept the small network' }]), true)
writeJson(resolve(flat, 'media.json'), { experiment: 'sample-flat', ladder: 'ladder.json', clips: [] }, true)
writeJson(resolve(out, 'sample-loss-results.json'), results('sample-loss', 'Sample: a change that hurt',
  'Does removing the scan before a pass speed up play without losing the ball?',
  { metric: 'Passes completed', baseline: 71.3, learned: 63.8, delta: -7.5, ci95: [-9.9, -5.1], n: 3000, unit: '%', verdict: 'loss' }, []), true)

// Two long ladders, to check that a real league stays readable. Invented
// numbers, flagged as sample like the rest. A fixed generator keeps them the
// same on every run.
let state = 20261222
const noise = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32 - .5) * 2
const names = ['Counter', 'High press', 'Low block', 'Long ball', 'Wing play', 'Tiki', 'Man mark', 'Sweeper', 'Overload', 'Narrow',
  'Wide', 'Direct', 'Patient', 'Chaos', 'Anchor', 'Rotation', 'Third man', 'False nine', 'Catenaccio', 'Gegen',
  'Park the bus', 'Hoof', 'Triangle', 'Switch']
// 1. A league: 24 opponents, 16 generations with two or three entries each.
const league = { experiment: 'sample-league', title: 'Sample: league ladder', env: '3v3', sample: true, xLabel: 'Generation',
  anchor: { id: 'baseline', elo: 1000 }, entries: [{ id: 'baseline', label: 'Hand-written', kind: 'baseline', step: 0, elo: 1000, lo: 1000, hi: 1000, games: 640, spec: 'hand' }] }
names.forEach((label, i) => {
  const elo = Math.round(700 + 640 * i / (names.length - 1) + 30 * noise())
  league.entries.push({ id: 'opp-' + i, label, kind: 'opponent', step: 0, elo, lo: elo - 38, hi: elo + 38, games: 640, spec: 'opp-' + i })
})
for (let g = 1; g <= 16; g++) {
  const level = 760 + 560 * (1 - Math.exp(-g / 6)) - (g > 9 && g < 13 ? 90 : 0)
  const members = g === 16 ? 1 : 2 + (g % 3 === 0)
  for (let m = 0; m < members; m++) {
    const elo = Math.round(level + 55 * noise() - 40 * m)
    league.entries.push({ id: `gen-${g}-${m}`, label: `Generation ${g}` + (m ? ' ' + 'abc'[m] : ''), kind: g === 16 ? 'final' : 'checkpoint',
      step: g, elo, lo: elo - 44, hi: elo + 44, games: 640, spec: `gen-${g}-${m}` })
  }
}
writeJson(resolve(out, 'sample-league/ladder.json'), league, true)
// 2. One long run that rises, collapses and only partly recovers.
const long = { experiment: 'sample-long', title: 'Sample: a long run that fell back', env: '11v11', sample: true, xLabel: 'Generation',
  anchor: { id: 'baseline', elo: 1000 }, entries: [
    { id: 'baseline', label: 'Hand-written', kind: 'baseline', step: 0, elo: 1000, lo: 1000, hi: 1000, games: 320, spec: 'hand' },
    { id: 'press', label: 'Pressing panel', kind: 'opponent', step: 0, elo: 1012, lo: 961, hi: 1060, games: 320, spec: 'press' },
    { id: 'direct', label: 'Direct panel', kind: 'opponent', step: 0, elo: 955, lo: 902, hi: 1004, games: 320, spec: 'direct' },
    { id: 'random', label: 'Random plan', kind: 'opponent', step: 0, elo: 812, lo: 760, hi: 861, games: 320, spec: 'random' }] }
for (let g = 1; g <= 37; g++) {
  const u = g / 37
  const elo = Math.round(880 + 250 * Math.sin(Math.min(u, .5) * Math.PI) - (u > .5 ? 210 * Math.sin((u - .5) * Math.PI) : 0) + (u > .8 ? 260 * (u - .8) : 0) + 22 * noise())
  long.entries.push({ id: 'gen-' + g, label: 'Generation ' + g, kind: g === 37 ? 'final' : 'checkpoint', step: g, elo,
    lo: elo - 52, hi: elo + 52, games: 320, spec: 'gen-' + g })
}
writeJson(resolve(out, 'sample-long/ladder.json'), long, true)

console.log(out)
