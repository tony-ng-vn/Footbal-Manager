import assert from 'node:assert/strict'
import type { Arm } from '../execution/link.ts'
import type { response } from '../outcome.ts'
import { timing, visibility } from '../score.ts'
import { wait } from './access.ts'
import type { Row } from './audit.ts'

type Result = ReturnType<typeof response>
type Pair = { a: Result, b: Result, from: string | null, to: string | null }
type Rule = { pairedOpenings: number, cappedDeltaMs: number | null, lostDirect: number }

export function decision(groups: Rule[]) {
  return groups.length === 2 && groups.every(g => g.pairedOpenings >= 6 &&
    g.cappedDeltaMs !== null && g.cappedDeltaMs < 0 && g.lostDirect === 0)
}

function time(rows: Pair[]) {
  const result = timing(rows.map(r => ({ parent: r.a, glance: r.b })))
  const requested = rows.filter(r => r.a.request !== null && r.b.request !== null)
  return {
    ...result,
    requestEarlier: requested.filter(r => r.b.request! < r.a.request!).length,
    requestLater: requested.filter(r => r.b.request! > r.a.request!).length,
  }
}

// a is the reference and b has access from the initial tick. Preserve
// the pilot conventions for events, deadlines, censored times and ties.
export function paired(rows: Pair[]) {
  const strikes = rows.filter(r => r.a.strike !== null && r.b.strike !== null)
  const known = strikes.filter(r => r.from !== null && r.to !== null)
  const same = known.filter(r => r.from === r.to)
  const { earlier, later, requestEarlier, requestLater, bothDeltaMs } = time(same)
  return { ...time(rows), unknownTarget: strikes.length - known.length, changedTarget: known.length - same.length,
    sameTarget: { cases: same.length, earlier, later, requestEarlier, requestLater, bothDeltaMs } }
}

export function recipient({ stop, impact, choices }: Arm) {
  if (stop !== 'pass' || !impact?.powered) return null
  return choices.find(c => c.tick === impact.origin)?.receiver ?? null
}

function sight(rows: Row[], key: 'restricted' | 'full') {
  const arms = rows.map(r => r[key])
  const count = (test: (arm: Row['full']) => boolean) => arms.filter(test).length
  return {
    asked: count(a => a.look.request !== null),
    eligibleAt250: rows.filter(r => r[key].offers.some(o => o.tick === r.tick + wait)).length,
    firstLater: count(a => a.look.request !== null && a.look.request > wait),
    anyLater: rows.filter(r => r[key].offers.some(o => o.allowed && o.tick > r.tick + wait)).length,
    beforeChoice: count(a => a.look.beforeChoice),
    afterOrAtChoice: count(a => a.look.request !== null && !a.look.beforeChoice && !!a.arm.choices.length),
    noChoice: count(a => a.look.request !== null && !a.arm.choices.length),
    turn: count(a => a.look.turn !== null), mates: count(a => a.look.mates !== null),
    rivals: count(a => a.look.rivals !== null), ball: count(a => a.look.ball !== null),
    rivalsByChoice: count(a => a.look.rivalsByChoice),
  }
}

function results(rows: Row[]) {
  function versus(key: 'restricted' | 'parent') {
    return paired(rows.map(r => ({ a: r[key].observed, b: r.full.observed,
      from: recipient(r[key].arm), to: recipient(r.full.arm) })))
  }
  return {
    cases: rows.length, restricted: sight(rows, 'restricted'), full: sight(rows, 'full'),
    at250: visibility(rows.map(r => r.full.atQuarter)),
    againstRestricted: versus('restricted'), againstUsual: versus('parent'),
  }
}

export function summarize(rows: Row[], seeds: number[]) {
  const press = [.64, .86].map(pressure => {
    const subset = rows.filter(row => row.press === pressure)
    const openings = seeds.map(seed => ({ seed, ...results(subset.filter(row => row.seed === seed)) }))
    const pairedOpenings = openings.filter(g => g.againstRestricted.strike.both > 0).length
    assert.equal(openings.reduce((n, g) => n + g.cases, 0), subset.length)
    return { pressure, pairedOpenings, ...results(subset), openings }
  })
  assert.equal(press[0].cases + press[1].cases, rows.length)
  const followUp = decision(press.map(({ pairedOpenings, againstRestricted: r }) => ({
    pairedOpenings, cappedDeltaMs: r.cappedDeltaMs, lostDirect: r.direct.lost,
  })))
  return { seeds, press, followUp }
}
