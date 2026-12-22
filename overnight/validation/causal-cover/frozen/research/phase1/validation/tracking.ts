import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { centred, count, development, measure, seconds, smooth, supported, type Sample } from './motion.ts'

import { capture, reference } from './passage.ts'

// The local Metrica sample is an unquoted numeric CSV with three header lines.
// Keep each substitute in its own column even when another track disappears.
export function tracking(dir: string, game: number, select: (frame: number) => boolean) {
  const frames: Sample[] = [], names: string[] = []
  for (const side of ['Home', 'Away']) {
    const lines = readFileSync(join(dir, 'met_' + game + '_' + side + '.csv'), 'utf8').trimEnd().split(/\r?\n/)
    const header = lines[2].split(',')
    assert.equal(header.at(-2), 'Ball')
    for (let k = 5; k < header.length - 2; k += 2) names.push(side + '-' + header[k].replaceAll(' ', ''))
    let n = 0
    for (let i = 3; i < lines.length; i++) {
      if (!select(i - 2)) continue
      const row = lines[i].split(',')
      assert.equal(row.length, header.length)
      const [period, id, time] = row.slice(0, 3).map(Number)
      assert.equal(id, i - 2)
      assert.ok(Math.abs(id / 25 - time) < 1e-7)
      const ball = centred(row[row.length - 2], row[row.length - 1])
      if (side === 'Home') frames.push({ time, period, live: true, ball, players: [] })
      const f = frames[n++]
      assert.equal(f.time, time)
      assert.equal(f.period, period)
      assert.deepEqual(f.ball, ball)
      // Column pair 3-4 is assumed to be the keeper, as in the corrected audit.
      for (let k = 5; k < row.length - 2; k += 2) f.players.push(centred(row[k], row[k + 1]))
    }
    assert.equal(n, frames.length)
  }
  const home = names.filter(s => s.startsWith('Home')).length
  const complete = frames.map(f => f.players.slice(0, home).filter(Boolean).length === 10 &&
    f.players.slice(home).filter(Boolean).length === 10)
  return { frames, names, complete }
}

function archived(zip: string, seed: number): Sample[] {
  const rows: number[][] = JSON.parse(execFileSync('unzip',
    ['-p', zip, 'runs/' + seed + '-base-paths.json'], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }))
  return rows.map(([time, x, y, ...xy]) => {
    assert.equal(xy.length, 44)
    const players = []
    for (let j = 0; j < 22; j++) if (j % 11) players.push({ x: xy[2 * j], y: xy[2 * j + 1] })
    return { time, period: time < 2700 ? 1 : 2, live: true, ball: { x, y }, players }
  })
}

function audit(dir: string, zip: string) {
  const real = [1, 2].map(game => {
    const { frames } = tracking(dir, game, id => (id - 1) % 25 === 0)
    return { game, ...count(frames) }
  })
  const sim = development.map(seed => {
    const frames = archived(zip, seed)
    const i = frames.findIndex(f => f.time === 10)
    const anchor = seed === 83167 ? measure(frames[i - 1], frames[i], frames[i + 1], 0, 1) : undefined
    return { seed, ...count(frames), anchor }
  })
  return { real, sim }
}

function paired(old: Map<number, boolean>, now: Map<number, boolean>) {
  let gained = 0, lost = 0, addedTurns = 0, removedTurns = 0
  for (const [key, turn] of now) {
    if (!old.has(key)) gained++
    if (turn && !old.get(key)) addedTurns++
  }
  for (const [key, turn] of old) {
    if (!now.has(key)) lost++
    if (turn && !now.get(key)) removedTurns++
  }
  return { gained, lost, addedTurns, removedTurns }
}

function compare(raw: Sample[], allow: (i: number) => boolean, padded: (i: number) => boolean) {
  const full = new Map<number, boolean>(), short = new Map<number, boolean>()
  const one = count(raw, 5, 5, (k, v) => full.set(k, v))
  const fifth = count(raw, 1, 5, (k, v) => short.set(k, v))
  const matched = new Map<number, boolean>()
  const masked = count(raw, 5, 5, (k, v) => matched.set(k, v), allow)
  const before = new Map<number, boolean>(), after = new Map<number, boolean>()
  const rawPadded = count(raw, 5, 5, (k, v) => before.set(k, v), padded)
  const filtered = count(smooth(raw), 5, 5, (k, v) => after.set(k, v), padded)
  return { one, fifth, shorter: paired(full, short), masked, maskChange: paired(full, matched),
    rawPadded, filtered, smoothingChange: paired(before, after) }
}

export const starts = development.map((_, i) => 300 + 900 * i)
export const inBlock = (time: number) => starts.some(t => time >= t && time <= t + seconds)

function passages(dir: string) {
  const sims = development.map(seed => capture(reference(seed)).tracks.filter((_, i) => i % 4 === 0))
  return [1, 2].flatMap(game => {
    const { frames, complete } = tracking(dir, game, id =>
      id % 5 === 0 && inBlock(id / 25))
    return development.map((seed, k) => {
      const start = starts[k], i = frames.findIndex(f => f.time === start)
      assert.ok(i >= 0)
      const block = frames.slice(i, i + seconds * 5 + 1)
      assert.equal(block.at(-1)?.time, start + seconds)
      const maskedBlock = block.map((f, j) => ({ ...f, live: complete[i + j] }))
      const allow = (j: number) => supported(maskedBlock, sims[k], j)
      const padded = (j: number) => supported(maskedBlock, sims[k], j, 6)
      const centres = Array.from({ length: seconds - 1 }, (_, j) => 5 * (j + 1)).filter(allow).length
      return { game, seed, start, centres, missingBall: block.filter(f => !f.ball).length,
        missingRoster: maskedBlock.filter(f => !f.live).length,
        real: compare(block, allow, padded), sim: compare(sims[k], allow, padded) }
    })
  })
}

if (import.meta.main) {
  const [dir, zip] = process.argv.slice(2)
  assert.ok(dir, 'Provide Metrica CSV directory and optionally audit raw.zip')
  console.log(JSON.stringify(zip ? audit(dir, zip) : passages(dir), null, 2))
}
