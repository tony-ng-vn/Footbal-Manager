import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import type { Belief } from '../../../../../src/small-match/model.ts'
import { compare } from '../choice/rank.ts'
import type { Reading } from '../execution/trace.ts'
import { baseline, highest, record, type Bid, type Original, type Recorded } from '../values/measure.ts'
import type { Pick } from '../windows/timeline.ts'
import { trace, type Forecast } from './route.ts'
import { mix, samples, type Rival } from './tracks.ts'

export function price({ view, entry, choose }: Reading, meter: Recorded, others: Belief['others']) {
  assert(entry && view.ball?.age === 0)
  const menus: Original[][] = [], tables: Bid[][] = []
  const changed = { ...view, others }
  const result = compare(baseline(choose, menus), entry, view, changed)
  assert.deepEqual(compare(record(meter, tables, menus), entry, view, changed), result)
  assert(result.after && menus.length === 2 && tables.length === 2)
  return { pick: result.after, bids: tables[1] }
}

type Pair = { rivals: Rival[], fixed: { early: Pick | null, late: Pick | null } }

export function inspect(reading: Reading, meter: Recorded, tools: Forecast, { rivals, fixed }: Pair) {
  if (!fixed.early || !fixed.late) {
    assert(!fixed.early && !fixed.late)
    return null
  }
  const { view } = reading
  const score = (others: Belief['others']) => price(reading, meter, others)
  const sets = samples(rivals), all = sets.at(-1)!
  const first = mix(view.others, rivals, []), last = mix(view.others, rivals, [...all, 'facing'])
  for (const { id, early, late } of rivals) {
    assert(early?.team !== view.self.team && late?.team !== view.self.team)
    assert.deepEqual(first.find(p => p.id === id) ?? null, early)
    assert.deepEqual(last.find(p => p.id === id) ?? null, late)
  }
  const individual = rivals.map(r => ({
    id: r.id, forward: score(mix(first, [r], [...all, 'facing'])), reverse: score(mix(last, [r], [])),
  }))
  const initial = score(first)
  assert.deepEqual(initial.pick, fixed.early)
  const swap = [fixed.early.action, fixed.late.action]
  const carry = swap.includes('carry') && swap.includes('pass')
    ? highest(initial.bids.filter(b => b.kick.action === 'carry')) : undefined

  const variants = sets.map(fields => {
    const others = mix(view.others, rivals, fields)
    const result = fields.length ? score(others) : initial
    // The actual late version also has the late heading. Verify the
    // complete ranking with each heading, including the two endpoints.
    assert.deepEqual(score(mix(view.others, rivals, [...fields, 'facing'])), result)
    const same = carry && result.bids.find(b => isDeepStrictEqual(b.kick, carry.kick))
    const route = same ? trace(tools, { ...view, others }, rivals, same, fields.includes('age')) : null
    return { fields, ...result, route }
  })
  assert.deepEqual(variants.at(-1)!.pick, fixed.late)
  return { variants, individual }
}

export type Audit = NonNullable<ReturnType<typeof inspect>>
