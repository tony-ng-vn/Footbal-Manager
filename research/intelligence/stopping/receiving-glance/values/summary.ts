import assert from 'node:assert/strict'
import type { Ranked } from '../choice/score.ts'
import { advantage, change } from './margin.ts'
import { highest, type Bid } from './measure.ts'

function best(menu: Bid[], kind: 'pass' | 'carry') {
  return highest(menu.filter(b => b.kick.action === kind))
}

function compareMenus({ seed, team, player, tick, first, tables }: Ranked) {
  assert(first?.agreedBefore && first.after)
  const [a, b] = tables
  const oldPass = best(a, 'pass'), newPass = best(b, 'pass')
  const oldCarry = best(a, 'carry'), newCarry = best(b, 'carry')
  const pass = oldPass && newPass ? newPass.utility - oldPass.utility : null
  const carry = oldCarry && newCarry ? newCarry.utility - oldCarry.utility : null
  const switched = first.newAction && [first.before.action, first.after.action].every(k => k === 'carry' || k === 'pass')
  const id = first.before.receiver ?? first.after.receiver
  const anchor = switched && id ? { seed, team, player, tick, ms: first.ms, recipient: id,
    move: first.after.action, before: advantage(a, id), after: advantage(b, id) } : null
  const { before, after } = anchor ?? {}
  return {
    seed, pass, carry, changedTarget: !!(oldPass && newPass && oldPass.receiver !== newPass.receiver),
    changedDirection: !!(oldCarry && newCarry && a.indexOf(oldCarry) !== b.indexOf(newCarry)),
    changedLength: !!(oldCarry && newCarry && oldCarry.kick.swing !== newCarry.kick.swing),
    action: anchor && { ...anchor, delta: before && after ? change(before, after) : null },
  }
}

function counts(rows: ReturnType<typeof compareMenus>[]) {
  function shifts(field: 'pass' | 'carry') {
    const deltas = rows.flatMap(r => r[field] === null ? [] : [r[field]])
    return {
      higher: deltas.filter(d => d > 0).length, lower: deltas.filter(d => d < 0).length,
      same: deltas.filter(d => d === 0).length, missing: rows.length - deltas.length,
    }
  }
  return { matched: rows.length, bestPass: shifts('pass'), bestCarry: shifts('carry'),
    changedTarget: rows.filter(r => r.changedTarget).length,
    changedDirection: rows.filter(r => r.changedDirection).length,
    changedLength: rows.filter(r => r.changedLength).length,
    toPass: rows.filter(r => r.action?.move === 'pass').length,
    toCarry: rows.filter(r => r.action?.move === 'carry').length }
}

export function explain(rows: Ranked[], seeds: number[]) {
  for (const { first, tables } of rows) assert.equal(tables.length, !first ? 0 : first.after ? 2 : 1)
  return [.64, .86].map(press => {
    const all = rows.filter(r => r.press === press)
    const matched = all.filter(r => r.first?.agreedBefore && r.first.after).map(compareMenus)
    const noChoice = all.filter(r => !r.first).length
    return {
      press, total: all.length, noChoice, excluded: all.length - noChoice - matched.length,
      ...counts(matched), switches: matched.flatMap(r => r.action ? [r.action] : []),
      openings: seeds.map(seed => ({ seed, ...counts(matched.filter(r => r.seed === seed)) })),
    }
  })
}
