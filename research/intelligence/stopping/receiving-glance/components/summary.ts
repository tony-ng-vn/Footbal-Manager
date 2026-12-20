import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { advantage, change } from '../values/margin.ts'
import { highest, type Bid } from '../values/measure.ts'
import type { Pick } from '../windows/timeline.ts'
import type { Audit } from './audit.ts'
import type { Field, Rival } from './tracks.ts'

export function difference(a: Pick, b: Pick) {
  const action = a.action !== b.action
  const target = a.action === 'pass' && b.action === 'pass' && a.receiver !== b.receiver
  const kick = action || target || a.swing !== b.swing || !isDeepStrictEqual(a.aim, b.aim)
  return { action, target, kick, menu: !isDeepStrictEqual(a.candidates, b.candidates) }
}

// Test both directions. With interacting fields a single substitution
// can explain a switch in one direction only.
export function explanation(rows: { fields: Field[], pick: Pick }[]) {
  const first = rows[0], last = rows.at(-1)!
  const forward: Field[] = [], reverse: Field[] = []
  for (const field of last.fields) {
    const add = rows.find(r => r.fields.length === 1 && r.fields[0] === field)!
    const undo = rows.find(r => r.fields.length === last.fields.length - 1 && !r.fields.includes(field))!
    if (!difference(add.pick, last.pick).kick) forward.push(field)
    if (!difference(undo.pick, first.pick).kick) reverse.push(field)
  }
  return { forward, reverse }
}

export function prices(first: Bid[], last: Bid[], recipient: string) {
  const original = highest(first.filter(b => b.kick.action === 'carry'))!
  const a = advantage(first, recipient), b = advantage(last, recipient)
  function side(bids: Bid[], named: typeof a) {
    const best = advantage(bids)
    const carry = highest(bids.filter(b => b.kick.action === 'carry'))!
    return {
      bestPass: best?.recipient ?? null, bestUtility: best?.pass.utility ?? null,
      pass: named?.pass.utility ?? null, passRisk: named?.pass.risk ?? null,
      carry: carry.utility, carryRisk: carry.risk, margin: named?.margin ?? null,
      original: bids.find(b => isDeepStrictEqual(b.kick, original.kick))?.utility ?? null,
    }
  }
  return { recipient, early: side(first, a), late: side(last, b), change: a && b ? change(a, b) : null }
}

type Row = {
  seed: number, press: number,
  pairs: { group: string, count: number, rivals: Rival[], audit: Audit | null }[]
}

export function summarize(rows: Row[]) {
  const pairs = rows.flatMap(({ seed, press, pairs }, i) =>
    pairs.map(p => ({ index: i + 1, seed, press, ...p })))
  const scored = pairs.flatMap(({ audit, rivals, ...info }) => {
    if (!audit) return []
    const { variants, individual } = audit
    const a = variants[0], b = variants.at(-1)!
    const delta = difference(a.pick, b.pick)
    const records = rivals.length, missing = rivals.filter(r => !!r.early !== !!r.late).length
    const tables = [...variants, ...individual.flatMap(r => [r.forward, r.reverse])]
    const bids = tables.reduce((sum, t) => sum + t.bids.length, 0)
    const forward = individual.filter(r => !difference(r.forward.pick, b.pick).kick).map(r => r.id)
    const reverse = individual.filter(r => !difference(r.reverse.pick, a.pick).kick).map(r => r.id)
    const changes = delta.kick ? { ...info, ...delta, early: a.pick.receiver ?? a.pick.action,
      late: b.pick.receiver ?? b.pick.action, fields: explanation(variants), forward, reverse } : null
    const recipient = a.pick.receiver ?? b.pick.receiver
    const switchCost = delta.action && recipient && [a.pick.action, b.pick.action].includes('carry')
      ? prices(a.bids, b.bids, recipient) : null
    return [{ ...info, ...delta, records, missing, samples: variants.length, bids, changes, switchCost }]
  })
  function totals(subset: typeof scored) {
    const sum = (k: 'records' | 'missing' | 'samples' | 'bids') => subset.reduce((n, r) => n + r[k], 0)
    const n = (k: 'menu' | 'action' | 'target' | 'kick') => subset.filter(r => r[k]).length
    const changed = subset.flatMap(s => s.changes ? [s.changes] : [])
    const fields = (['age', 'position', 'velocity', 'presence'] as const).map(field => ({ field,
      forward: changed.filter(s => s.fields.forward.includes(field)).length,
      reverse: changed.filter(s => s.fields.reverse.includes(field)).length }))
    assert.equal(n('kick'), changed.length)
    return { choices: subset.length, records: sum('records'), missing: sum('missing'),
      combinations: sum('samples'), bids: sum('bids'), menu: n('menu'), kick: n('kick'),
      action: n('action'), target: n('target'), menuOnly: subset.filter(s => s.menu && !s.kick).length,
      fields, singleForward: changed.filter(s => s.forward.length).length,
      singleReverse: changed.filter(s => s.reverse.length).length }
  }
  const groups = ['earlier', 'exclusive'].flatMap(group => [1, 2].map(count => {
    const match = (s: { group: string, count: number }) => s.group === group && s.count === count
    return { group, count, pairs: pairs.filter(match).length, ...totals(scored.filter(match)) }
  }))
  const pressures = [.64, .86].map(press => ({ press, ...totals(scored.filter(s => s.press === press)) }))
  const changed = scored.flatMap(s => s.changes ? [{ ...s.changes, prices: s.switchCost }] : [])
  return { controls: rows.length, pairs: pairs.length, all: totals(scored), groups, pressures, changed }
}
