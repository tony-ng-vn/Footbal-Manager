import assert from 'node:assert/strict'
import { epsilon } from '../../../small-match/evaluation/events.ts'
import { limit, type response } from './outcome.ts'
import type { opening } from './replay.ts'
import type { changes } from './visibility.ts'

type Opening = ReturnType<typeof opening>
type Row = Opening['games'][number]['rows'][number]
type Pair = { parent: ReturnType<typeof response>, glance: ReturnType<typeof response> }
type Change = ReturnType<typeof changes>

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const ms = (xs: number[]) => xs.length ? 1000 * sum(xs) / xs.length : null
function counts(keys: string[]) {
  const result: Record<string, number> = {}
  for (const key of keys) result[key] = (result[key] ?? 0) + 1
  return result
}

export function timing(rows: Pair[]) {
  function compare(key: 'contact' | 'request' | 'strike' | 'direct') {
    const parent = rows.filter(r => r.parent[key] !== null).length
    const glance = rows.filter(r => r.glance[key] !== null).length
    const both = rows.filter(r => r.parent[key] !== null && r.glance[key] !== null).length
    return { parent, glance, gained: glance - both, lost: parent - both, both }
  }
  const matched = rows.filter(r => r.parent.strike !== null && r.glance.strike !== null)
  const differences = matched.map(r => r.glance.strike! - r.parent.strike!)
  const delta = rows.map(r => (r.glance.strike ?? limit) - (r.parent.strike ?? limit))
  return { opportunities: rows.length, contact: compare('contact'), request: compare('request'),
    strike: compare('strike'), direct: compare('direct'),
    stops: { parent: counts(rows.map(r => r.parent.stop)), glance: counts(rows.map(r => r.glance.stop)) },
    otherReceiver: rows.filter(r => r.parent.direct && r.glance.direct && r.parent.direct !== r.glance.direct).length,
    cappedDeltaMs: ms(delta), bothDeltaMs: ms(differences),
    bothParentMs: ms(matched.map(r => r.parent.strike!)), bothGlanceMs: ms(matched.map(r => r.glance.strike!)),
    earlier: differences.filter(d => d < -epsilon).length, later: differences.filter(d => d > epsilon).length }
}

export function visibility(views: ({ delta: Change } | null)[]) {
  const data = views.flatMap(v => v ? [v.delta] : [])
  function difference(key: 'mates' | 'rivals' | 'options') {
    const terms = data.map(d => d[key])
    return { gained: sum(terms.map(d => d.gained.length)), lost: sum(terms.map(d => d.lost.length)),
      withGain: terms.filter(d => d.gained.length).length, withLoss: terms.filter(d => d.lost.length).length,
      traded: terms.filter(d => d.gained.length && d.lost.length).length }
  }
  const players = (key: 'mates' | 'rivals') => ({ ...difference(key),
    refreshed: sum(data.map(d => d[key].refreshed.length)),
    remembered: sum(data.map(d => d[key].remembered.length)) })
  return { available: data.length, ball: { gained: data.filter(d => d.ball > 0).length,
    lost: data.filter(d => d.ball < 0).length },
    mates: players('mates'), rivals: players('rivals'), options: difference('options') }
}

function altered(row: Row) {
  return [row.first, row.later].some(v => v &&
    [v.delta.rivals, v.delta.mates, v.delta.options].some(d => d.gained.length || d.lost.length))
}

function condition(openings: Opening[], press: number) {
  const groups = openings.map(o => {
    const fixtures = o.games.filter(g => g.press === press)
    const rows = fixtures.flatMap(g => g.rows)
    const { opportunities, strike, direct, cappedDeltaMs } = timing(rows)
    return { seed: o.seed, opportunities, empty: fixtures.filter(g => !g.rows.length).length,
      changed: rows.filter(altered).length, strike, direct, cappedDeltaMs }
  })
  const rows = openings.flatMap(o => o.games.filter(g => g.press === press).flatMap(g => g.rows))
  return { groups, support: { eligible: groups.filter(g => g.opportunities).length,
    changed: groups.filter(g => g.changed).length, paired: groups.filter(g => g.strike.both).length },
    sources: counts(rows.map(r => r.source)),
    first: visibility(rows.map(r => r.first)), later: visibility(rows.map(r => r.later)),
    all: timing(rows), teammatePass: timing(rows.filter(r => r.source === 'teammatePass')) }
}

export function summarize(openings: Opening[]) {
  const seeds = openings.map(o => o.seed)
  assert.deepEqual(seeds, Array.from({ length: 8 }, (_, i) => 78700000 + i))
  for (const o of openings)
    assert.deepEqual(o.games.map(g => [g.press, g.team]), [[.64, 0], [.64, 1], [.86, 0], [.86, 1]])
  const games = openings.flatMap(o => o.games)
  for (const g of games) assert.equal(g.rows.length, new Set(g.rows.map(r => r.player)).size)
  const press = { '0.64': condition(openings, .64), '0.86': condition(openings, .86) }
  const support = Object.values(press).map(p => p.support)
  return { seeds, fixtures: games.length, frames: sum(games.map(g => g.frames)), press,
    enoughVisibility: support.every(p => p.eligible >= 6 && p.changed >= 2),
    enoughTiming: support.every(p => p.paired >= 6) }
}
