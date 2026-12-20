import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { panels, type measure, type Panel } from './study.ts'
import { TICK_HZ } from '../../../src/types.ts'

type Game = ReturnType<typeof measure>
type Row = Game['rows'][number]
type Pair = Extract<Row, { visible: unknown }>
const metrics = ['recovery', 'shot', 'forward', 'progress', 'goal', 'exposed', 'pressed'] as const
const covers = ['covered', 'elsewhere', 'unseen'] as const
type Metric = typeof metrics[number]
const points = (ratio: number) => Number((ratio * 100).toFixed(3))
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0)

// Estimate the event-rate difference across all windows, but use whole
// independent openings for the uncertainty, including those with no losses.
export function paired(games: { seed: number, n: number, net: number }[]) {
  const bySeed = new Map<number, { n: number, net: number }>()
  for (const game of games) {
    const seed = bySeed.get(game.seed) ?? { n: 0, net: 0 }
    seed.n += game.n
    seed.net += game.net
    bySeed.set(game.seed, seed)
  }
  const seeds = [...bySeed.values()], g = seeds.length
  const total = sum(seeds.map(s => s.n))
  if (!total) return { delta: null, interval: null }
  const delta = sum(seeds.map(s => s.net)) / total
  const squares = sum(seeds.map(s => (s.net - delta * s.n) ** 2))
  const half = g > 1 ? 1.96 * Math.sqrt(g / (g - 1) * squares) / total : 0
  return { delta: points(delta), interval: half ? [points(delta - half), points(delta + half)] : null }
}

function comparison(games: Game[], reference: 'current' | 'screen', key: Metric) {
  let added = 0, removed = 0
  const changes = games.map(({ seed, rows }) => {
    let net = 0
    for (const row of rows) {
      assert('visible' in row)
      const diff = Number(row.visible[key]) - Number(row[reference][key])
      if (diff > 0) added++
      if (diff < 0) removed++
      net += diff
    }
    return { seed, n: rows.length, net }
  })
  return { added, removed, ...paired(changes) }
}

function totals(outcomes: Row['current'][]) {
  const pressure = outcomes.flatMap(o => o.pressureTicks === null ? [] : [o.pressureTicks])
  return {
    ...Object.fromEntries(metrics.map(key => [key, outcomes.filter(o => o[key]).length])),
    reached: pressure.length,
    meanSecondsWhenReached: pressure.length ? Number((sum(pressure) / TICK_HZ / pressure.length).toFixed(4)) : null
  }
}

function split(rows: Pair[]) {
  const rates = (arm: 'current' | 'visible' | 'screen') => Object.fromEntries(
    metrics.slice(0, 6).map(key => [key, rows.filter(r => r[arm][key]).length]))
  return { windows: rows.length, current: rates('current'), visible: rates('visible'), screen: rates('screen') }
}

export function report(panel: Panel, data: string) {
  const games: Game[] = data.trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
  const [first, last] = panels[panel]
  const swap = panel === 'transfer', pairedRun = panel !== 'diagnostic'
  assert.equal(games.length, (last - first + 1) * (swap ? 2 : 1), 'Incomplete ' + panel)
  for (const [i, game] of games.entries()) {
    assert.equal(game.seed, first + Math.floor(i / (swap ? 2 : 1)))
    assert.equal(game.side, swap ? i % 2 : undefined)
    assert.equal(game.opponent, !swap ? 'default' : game.seed % 4 < 2 ? 'compact' : 'stretched')
    for (const row of game.rows) {
      if (swap) assert.equal(row.team, game.side)
      assert.equal('visible' in row, pairedRun)
      if ('visible' in row) {
        assert.equal(row.changed, row.sightings.unseen + row.sightings.elsewhere > 0)
        assert.equal(typeof row.hidden === 'boolean', row.changed)
        assert.equal(row.screened, row.changed || row.sightings.covered > 0)
        if (!row.changed) assert.deepEqual(row.visible, row.current)
        if (!row.usedCover) assert.deepEqual(row.visible, row.screen)
      }
    }
  }
  const rows = games.flatMap(g => g.rows)
  const warnings = games.flatMap(g => g.warnings)
  const summary = {
    seeds: [first, last], minutes: games.length, sha256: hash('sha256', data),
    warnings: Object.fromEntries([...new Set(warnings)].sort().map(w => [w, warnings.filter(v => w === v).length])),
    late: sum(games.map(g => g.late)), superseded: sum(games.map(g => g.superseded)),
    windows: rows.length, eligible: rows.filter(r => Object.values(r.sightings).some(Boolean)).length,
    decisions: Object.fromEntries(covers.map(k => [k, sum(rows.map(r => r.sightings[k]))])),
    windowsBySight: Object.fromEntries(covers.map(k => [k, rows.filter(r => r.sightings[k] > 0).length])),
    current: totals(rows.map(r => r.current))
  }
  if (!pairedRun) return summary

  const pairs = rows.filter((r): r is Pair => 'visible' in r)
  const changes = (ref: 'current' | 'screen') =>
    Object.fromEntries(metrics.map(key => [key, comparison(games, ref, key)]))
  const labels = games.flatMap(game => game.rows.map(r => ({ seed: game.seed, ...r } as Pair & { seed: number })))
    .sort((a, b) => a.seed - b.seed || a.tick - b.tick || a.team - b.team)
  function example(condition: (r: Pair) => boolean) {
    const row = labels.find(condition)
    return row ? { seed: row.seed, tick: row.tick, team: row.team } : null
  }
  const profile = (name: string) => split(games.filter(g => g.opponent === name).flatMap(g => g.rows) as Pair[])
  return {
    ...summary, changed: pairs.filter(r => r.changed).length, usedCover: pairs.filter(r => r.usedCover).length,
    exploratoryHiddenAtFirstSwitch: pairs.filter(r => r.hidden).length,
    visible: totals(pairs.map(r => r.visible)), screen: totals(pairs.map(r => r.screen)),
    visibleVsCurrent: changes('current'), visibleVsScreen: changes('screen'),
    home: split(pairs.filter(r => r.team === 0)), away: split(pairs.filter(r => r.team === 1)),
    ...(swap && { compact: profile('compact'), stretched: profile('stretched') }),
    examples: {
      gained: example(r => r.visible.recovery && !r.current.recovery),
      lost: example(r => !r.visible.recovery && r.current.recovery),
      newShot: example(r => r.visible.shot && !r.current.shot),
      newPass: example(r => r.visible.forward && !r.current.forward)
    }
  }
}

if (import.meta.main) {
  const folder = process.argv[2] ?? 'artifacts/pressing'
  const names = Object.keys(panels) as Panel[]
  const result = Object.fromEntries(names.map(p => [p, report(p, readFileSync(join(folder, p + '.jsonl'), 'utf8'))]))
  console.log(JSON.stringify(result, null, 2))
}
