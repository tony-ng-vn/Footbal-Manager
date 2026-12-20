import assert from 'node:assert/strict'
import type { Point } from '../../../../../src/small-match/model.ts'
import { clearance } from '../../motion-window/forecast.ts'
import { subsets } from '../score.ts'
import { pairedErrors } from './summary.ts'

export type Rival = Point & { id: string }
type Extra = { id: string, age: number, projected: Point }
type Paired = { from: Point, to: Point, ids: string[], late: number, combined: number }

// Forecasts are complete before the scorer sees the true positions.
function include(input: Paired, others: Extra[]) {
  const { from, to, late, combined } = input
  function append(added: Extra[]) {
    const gap = added.length ? clearance(from, to, added.map(r => r.projected)) : Infinity
    return { late: Math.min(late, gap), combined: Math.min(combined, gap) }
  }
  return { paired: { late, combined }, visible: append(others.filter(p => !p.age)), memory: append(others) }
}

export function evaluate(input: Paired, others: Extra[], truth: Rival[]) {
  const { paired, visible, memory } = include(input, others)
  const { ids, from, to } = input
  const all = new Set(truth.map(p => p.id))
  const known = [...ids, ...others.map(p => p.id)]
  assert(ids.length && all.size === truth.length && new Set(known).size === known.length)
  assert(known.every(id => all.has(id)))
  const actual = clearance(from, to, truth)
  const nearest = truth.filter(p => clearance(from, to, [p]) <= actual + 1e-9).map(p => p.id)
  assert(nearest.length)
  const extra = others.find(p => p.id === nearest[0])
  const source = nearest.length > 1 ? 'tie' : ids.includes(nearest[0]) ? 'paired' :
    !extra ? 'missing' : extra.age ? 'remembered' : 'visible'
  return { nearest, source, paired: { ...paired, actual }, visible: { ...visible, actual }, memory: { ...memory, actual } }
}

type Example = ReturnType<typeof evaluate> & { seed: number, press: number, metres: number, pressure: number }

function group(rows: Example[]) {
  const count = (name: Example['source']) => rows.filter(r => r.source === name).length
  return { strikes: rows.length, openings: new Set(rows.map(r => r.seed)).size,
    nearest: { paired: count('paired'), visible: count('visible'), remembered: count('remembered'),
      missing: count('missing'), tie: count('tie') },
    paired: pairedErrors(rows.map(r => r.paired)), visible: pairedErrors(rows.map(r => r.visible)),
    memory: pairedErrors(rows.map(r => r.memory)) }
}

export function report(rows: Example[], seeds: number[]) {
  const series = (cases: Example[]) => ({
    ...group(cases),
    byOpening: seeds.map(seed => ({ seed, ...group(cases.filter(r => r.seed === seed)),
      without: pairedErrors(cases.filter(r => r.seed !== seed).map(r => r.memory)).change })),
  })
  return { all: group(rows), pressures: [.64, .86].map(press => {
    const games = rows.filter(r => r.press === press)
    return { press, all: series(games), shortPressured: series(games.filter(subsets.shortPressured)) }
  }) }
}
