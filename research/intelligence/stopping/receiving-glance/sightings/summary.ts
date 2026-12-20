import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { paired, recipient } from '../delay/summary.ts'
import type { Row } from '../delay/audit.ts'
import { earlier, type Track } from './clock.ts'
import type { Case } from './examine.ts'

const orders = ['earlier', 'later', 'tie', 'fullOnly', 'restrictedOnly', 'neither'] as const

// Count each observed identity once within its own approach. A single
// receiver can see different people earlier, later or only on one path.
export function counts(cases: Track[][]) {
  function total(count: (group: Track[]) => number) {
    return Object.fromEntries(orders.map(order =>
      [order, cases.reduce((n, rows) => n + count(rows.filter(r => r.order === order)), 0)]))
  }
  const tracks = total(rows => rows.length)
  const group = cases.flat()
  assert.equal(Object.values(tracks).reduce((a, b) => a + b, 0), group.length)
  return { n: group.length, tracks, cases: total(rows => Number(!!rows.length)) }
}

function clock(group: Case[]) {
  const updates = group.flatMap(r => r.tracks.filter(earlier))
  return {
    cases: group.length, empty: group.filter(r => !r.window.ticks).length,
    rivals: counts(group.map(r => r.tracks.filter(t => !t.mate && t.initial !== 0))),
    retained: {
      sight: updates.filter(t => t.difference === 'sight').length,
      motion: updates.filter(t => t.difference === 'motion').length,
      same: updates.filter(t => t.difference === 'same').length,
    },
  }
}

type Choice = NonNullable<Case['choices']>
export function differences(choices: Choice[], key: Exclude<keyof Choice, 'waiting'>) {
  const count = (compare: (a: Choice['waiting'], b: Choice['waiting']) => boolean) =>
    choices.filter(c => compare(c.waiting, c[key])).length
  return {
    action: count((a, b) => a.action !== b.action),
    toPass: count((a, b) => a.action !== 'pass' && b.action === 'pass'),
    fromPass: count((a, b) => a.action === 'pass' && b.action !== 'pass'),
    teammate: count((a, b) => !!a.receiver && !!b.receiver && a.receiver !== b.receiver),
    kick: count((a, b) => a.action !== b.action || a.swing !== b.swing || !isDeepStrictEqual(a.aim, b.aim)),
  }
}

export function summarize(data: Case[], rows: Row[], seeds: number[]) {
  assert.equal(data.length, rows.length)
  return [.64, .86].map(pressure => {
    const group = data.filter(r => r.press === pressure)
    const choices = group.flatMap(r => r.choices ? [r.choices] : [])
    const observed = (matches: (track: Track) => boolean) => counts(group.map(r => r.tracks.filter(matches)))
    const change = (key: Exclude<keyof Choice, 'waiting'>) => differences(choices, key)
    function releases(seen: boolean) {
      return paired(rows.flatMap((r, i) => r.press === pressure && data[i].tracks.some(earlier) === seen
        ? [{ a: r.restricted.observed, b: r.full.observed, from: recipient(r.restricted.arm), to: recipient(r.full.arm) }]
        : []))
    }
    const openings = seeds.map(seed => ({ seed, ...clock(group.filter(r => r.seed === seed)) }))
    assert.equal(openings.reduce((n, part) => n + part.cases, 0), group.length)
    return {
      pressure, ...clock(group),
      remembered: observed(t => !t.mate && t.initial !== null && t.initial > 0),
      missing: observed(t => !t.mate && t.initial === null),
      repeat: observed(t => !t.mate && t.initial === 0),
      mates: observed(t => t.mate && t.initial !== 0),
      repeatMates: observed(t => t.mate && t.initial === 0),
      choices: { total: choices.length, withEarlier: group.filter(r => r.choices && r.tracks.some(earlier)).length,
        selected: change('selected'), rest: change('rest'), all: change('all'), immediate: change('immediate') },
      withEarlier: releases(true), withoutEarlier: releases(false), openings,
    }
  })
}
