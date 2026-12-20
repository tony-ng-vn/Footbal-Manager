import assert from 'node:assert/strict'
import type { opening } from '../replay.ts'
import type { Contrast } from '../options/summary.ts'
import type { observer } from './observe.ts'

type Choice = ReturnType<ReturnType<typeof observer>['read']>[number]
type First = NonNullable<Choice['first']>
export type Ranked = Choice & { seed: number, team: number, press: number }

export function rankings(entries: First[]) {
  let parentPasses = 0, updatedPasses = 0, gained = 0, lost = 0, switched = 0, different = 0
  let added = 0, removed = 0, newer = 0, older = 0
  for (const { before, after, newKick, newer: fresh, older: faded } of entries) {
    assert(after)
    const originalPass = before.action === 'pass', otherPass = after.action === 'pass'
    parentPasses += Number(originalPass)
    updatedPasses += Number(otherPass)
    gained += Number(otherPass && !originalPass)
    lost += Number(originalPass && !otherPass)
    switched += Number(originalPass && otherPass && before.receiver !== after.receiver)
    different += Number(newKick)
    added += after.candidates.filter(id => !before.candidates.includes(id)).length
    removed += before.candidates.filter(id => !after.candidates.includes(id)).length
    newer += Number(fresh.length > 0)
    older += Number(faded.length > 0)
  }
  return { cases: entries.length, parentPasses, updatedPasses, gained, lost, switched, different,
    added, removed, newer, older }
}

// A later choice may have regained the same information. Count both
// candidate lists and both selections, including the original choice.
export function revisit(data: { first: Choice['first'], ids: string[] }[]) {
  const totals = { outlets: 0, noChoice: 0, earlier: 0, stale: 0, priorDifference: 0,
    eligible: 0, eligibleWithUpdate: 0, chosen: 0, chosenWithUpdate: 0 }
  for (const { first, ids } of data) for (const id of ids) {
    totals.outlets++
    if (!first) totals.noChoice++
    else if (first.ms < 250) totals.earlier++
    else if (!first.after) totals.stale++
    else if (!first.agreedBefore) totals.priorDifference++
    else {
      totals.eligible += Number(first.before.candidates.includes(id))
      totals.eligibleWithUpdate += Number(first.after.candidates.includes(id))
      totals.chosen += Number(first.before.receiver === id)
      totals.chosenWithUpdate += Number(first.after.receiver === id)
    }
  }
  return totals
}

const key = (r: Pick<Ranked, 'seed' | 'press' | 'team' | 'tick' | 'player'>) =>
  [r.seed, r.press, r.team, r.tick, r.player].join('/')

export function score(entries: Ranked[], observations: Contrast[], openings: ReturnType<typeof opening>[]) {
  const later = observations.filter(r => r.ms === 250)
  const byKey = new Map(later.map(r => [key(r), r]))
  const ranked = new Map(entries.map(r => [key(r), r]))
  assert.equal(byKey.size, later.length)
  assert.equal(ranked.size, entries.length)
  const pairs = openings.flatMap(({ seed, games }) => games.flatMap(({ team, press, rows }) => rows.map(row => {
    const id = key({ seed, team, press, ...row })
    const record = ranked.get(id), test = byKey.get(id)
    assert(record && test)
    ranked.delete(id)
    byKey.delete(id)
    return { ...record, added: test.gained, parent: row.parent.strike, glance: row.glance.strike }
  })))
  assert(!byKey.size && !ranked.size)
  return [.64, .86].map(press => {
    const group = pairs.filter(r => r.press === press)
    const chosen = group.flatMap(r => r.first ? [r.first] : [])
    const fresh = chosen.filter(c => c.after)
    const again = (tag: string) => revisit(group.map(r => ({ first: r.first,
      ids: r.added.filter(o => o.update === tag).map(o => o.id) })))
    const affected = group.filter(r => r.added.some(o => o.update === 'defender' || o.update === 'both'))
    // Include every recorded branch in this descriptive subgroup, even
    // if the original player never made a new choice.
    const recorded = { cases: affected.length, parent: affected.filter(r => r.parent !== null).length,
      glance: affected.filter(r => r.glance !== null).length,
      paired: affected.filter(r => r.parent !== null && r.glance !== null).length }
    const seeds = openings.map(({ seed }) => {
      const rows = group.filter(r => r.seed === seed)
      const exact = rows.flatMap(r => r.first?.agreedBefore && r.first.after ? [r.first] : [])
      return { seed, total: rows.length, choices: rows.filter(r => r.first).length, ...rankings(exact) }
    })
    return { press, total: group.length, noChoice: group.length - chosen.length,
      missing: chosen.filter(c => c.glanceAge === null).length,
      stale: chosen.filter(c => !c.after && c.glanceAge !== null).length,
      matched: rankings(fresh.filter(c => c.agreedBefore)), differentPrefix: rankings(fresh.filter(c => !c.agreedBefore)),
      defender: again('defender'), both: again('both'), recorded, seeds }
  })
}
