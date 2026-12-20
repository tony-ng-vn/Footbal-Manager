import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import type { Row } from './audit.ts'
import type { Arm } from './link.ts'

type Target = { action: string, receiver: string | null }
const same = (a: Target, b: Target) => a.action === b.action && a.receiver === b.receiver

// A replacement that selects the same teammate is still a new decision.
export function credit({ choices, impact }: Arm) {
  if (!impact) return 'none'
  if (!impact.powered) return 'windDown'
  const current = choices.find(c => c.tick === impact.origin)
  if (!current) return 'prior'
  if (current === choices[0]) return 'first'
  if (current.action !== choices[0].action) return 'differentAction'
  return same(current, choices[0]) ? 'reselected' : 'differentTarget'
}

function path(arms: Arm[]) {
  const count = (test: (arm: Arm) => boolean) => arms.filter(test).length
  const passes = arms.filter(a => a.stop === 'pass')
  const first = (action: string) => {
    const chosen = arms.filter(a => a.choices[0]?.action === action)
    return {
      chosen: chosen.length,
      requested: chosen.filter(a => a.requests.some(r => r.origin === a.choices[0].tick)).length,
      struck: chosen.filter(a => a.impact?.firstChoice).length,
    }
  }
  const stops = ['pass', 'differentKick', 'shared', 'whistle', 'other', 'timeout']
  const sources = ['first', 'reselected', 'differentTarget', 'differentAction', 'prior', 'windDown']
  return {
    noChoice: count(a => !a.choices.length),
    reconsidered: count(a => a.choices.length > 1),
    passes: first('pass'), carries: first('carry'), shots: first('shoot'),
    stops: Object.fromEntries(stops.map(stop => [stop, count(a => a.stop === stop)])),
    passStrikes: Object.fromEntries(sources.map(tag => [tag, passes.filter(a => credit(a) === tag).length])),
    passWarnings: {
      changedPass: passes.filter(a => a.requests.some(c => c.action === 'pass' && c.origin !== a.impact!.origin)).length,
      gap: passes.filter(a => a.impact!.gap).length,
      previousPower: passes.filter(a => a.impact!.previousPower).length,
      earlierPower: passes.filter(a => a.requests.some(c => c.tick < (a.impact!.run ?? a.impact!.command))).length,
      movingBoot: passes.filter(a => a.impact!.bootAtStart !== 0).length,
      recovering: passes.filter(a => a.impact!.recovering).length,
    },
  }
}

export function alignment(row: Row) {
  if (!row.first) return 'noChoice'
  if (!row.first.agreedBefore) return 'excluded'
  const actual = row.glance.choices[0], reference = row.parent.choices[0]
  if (!actual) return 'missing'
  if (actual.tick !== reference.tick) return actual.tick < reference.tick ? 'earlier' : 'later'
  return 'same'
}

function inPlay(rows: Row[]) {
  const atChoice = rows.filter(r => alignment(r) === 'same')
  let action = 0, target = 0, kick = 0, exact = 0, gains = 0, losses = 0
  let newPasses = 0, requested = 0, struck = 0, reverse = 0
  for (const row of atChoice) {
    const { before, after, newAction } = row.first!
    assert(after)
    const { tick, ...live } = row.glance.choices[0]
    gains += Number(before.action !== 'pass' && live.action === 'pass')
    losses += Number(before.action === 'pass' && live.action !== 'pass')
    if (after.action === live.action) action++
    if (!same(after, live)) continue
    target++
    // The recorded JSON uses one representation for both signs of zero.
    if (after.swing === live.swing && after.aim.x === live.aim.x && after.aim.y === live.aim.y) {
      kick++
      if (isDeepStrictEqual(after.candidates, live.candidates)) exact++
    }
    if (!newAction) continue
    if (live.action === 'pass') {
      newPasses++
      if (row.glance.requests.some(c => c.origin === tick)) requested++
      if (row.glance.impact?.firstChoice) struck++
    } else reverse++
  }
  return { cases: atChoice.length, action, target, kick, exact, gains, losses,
    reproduced: { newPasses, requested, struck, reverse } }
}

export function summarize(rows: Row[], seeds: number[]) {
  return [.64, .86].map(press => {
    const group = rows.filter(r => r.press === press)
    const times = ['noChoice', 'excluded', 'missing', 'earlier', 'later', 'same']
    return { press, cases: group.length,
      times: Object.fromEntries(times.map(t => [t, group.filter(r => alignment(r) === t).length])),
      matched: inPlay(group),
      parent: path(group.map(r => r.parent)), glance: path(group.map(r => r.glance)),
      openings: seeds.map(seed => {
        const cases = group.filter(r => r.seed === seed)
        const strikes = (key: 'parent' | 'glance') => {
          const passes = cases.filter(r => r[key].stop === 'pass')
          return { total: passes.length, first: passes.filter(r => credit(r[key]) === 'first').length }
        }
        return { seed, cases: cases.length, matched: inPlay(cases), parent: strikes('parent'), glance: strikes('glance') }
      }),
    }
  })
}
