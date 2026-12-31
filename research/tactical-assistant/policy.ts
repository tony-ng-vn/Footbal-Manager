import assert from 'node:assert/strict'
import type { State } from './replay.ts'
import { best } from './scoring.ts'

export type Example = { state: State, values: number[] }

// The state is the only argument available when choosing a move.
function features(s: State) {
  const { shortOptions, escapeRate, breaches } = s.signals ?? { shortOptions: null, escapeRate: null, breaches: 0 }
  const scarce = shortOptions !== null && shortOptions <= 1
  const trapped = escapeRate !== null && escapeRate < .5
  return {
    secondsLeft: s.secondsLeft, goalDiff: s.goalDiff,
    width: s.plan.width, press: s.plan.press, direct: s.plan.direct, support: s.plan.support, line: s.plan.line,
    ours: Number(s.now.possession === 'us'), progress: s.now.progress, pressure: s.now.pressure, behind: s.now.behind,
    buildSeen: s.buildUp.seen, buildRisk: s.buildUp.risk, buildAge: s.buildUp.oldestAgeS ?? 30,
    defendSeen: s.defence.seen, defendRisk: s.defence.risk, defendAge: s.defence.oldestAgeS ?? 30,
    shortOptions: shortOptions ?? -1, escapeRate: escapeRate ?? -1, breaches,
    // These predicates implement references only. Neither tree may train on them.
    shipped: Number(!!s.triggered),
    fiveNow: Number(!!s.triggered && (s.now.possession === 'us' ? s.buildUp : s.defence).risk >= 5),
    pressureSpace: Number(s.now.possession === 'us' ? scarce || trapped : s.now.behind > 0 || breaches > 0)
  }
}

type Feature = keyof ReturnType<typeof features>
export type Tree = { action: number } | { feature: Feature, threshold: number, left: Tree, right: Tree }
export function choose(tree: Tree, state: State): number {
  if ('action' in tree) return tree.action
  return choose(features(state)[tree.feature] <= tree.threshold ? tree.left : tree.right, state)
}

export function fit(rows: Example[], size: number, expanded = false) {
  assert(rows.length && rows.every(r => r.values.length >= size && r.values.every(Number.isFinite)))
  const data = rows.map(r => ({ x: features(r.state), values: r.values.slice(0, size) }))
  const later = !!rows[0].state.signals
  assert(rows.every(r => !!r.state.signals === later) && (!expanded || later))
  const fields = (Object.keys(data[0].x) as Feature[]).filter(k =>
    !['shipped', 'fiveNow', 'pressureSpace'].includes(k) &&
    (expanded || !['shortOptions', 'escapeRate', 'breaches'].includes(k)))
  function leaf(group: typeof data) {
    const totals = Array.from({ length: size }, (_, i) => group.reduce((sum, r) => sum + r.values[i], 0))
    const action = best(totals)
    return { action, value: totals[action] }
  }

  // Optimize the utility of the chosen action directly. A tiny win is
  // worth less than a large one, even when the winner's identity is the same.
  function grow(group: typeof data, depth: number): Tree {
    const { action, value } = leaf(group)
    if (!depth || group.length < 20) return { action }
    let largest = value
    let split: { feature: Feature, threshold: number, left: typeof data, right: typeof data } | undefined
    for (const feature of fields) {
      const levels = [...new Set(group.map(r => r.x[feature]))].sort((a, b) => a - b)
      for (let i = 1; i < levels.length; i++) {
        const threshold = (levels[i - 1] + levels[i]) / 2
        const left = group.filter(r => r.x[feature] <= threshold)
        if (left.length < 10 || group.length - left.length < 10) continue
        const right = group.filter(r => r.x[feature] > threshold)
        const gain = leaf(left).value + leaf(right).value
        if (gain > largest + 1e-10) {
          largest = gain
          split = { feature, threshold, left, right }
        }
      }
    }
    if (!split) return { action }
    const { feature, threshold, left, right } = split
    return { feature, threshold, left: grow(left, depth - 1), right: grow(right, depth - 1) }
  }

  const constant = leaf(data).action
  function byPhase(ours: number) {
    const group = data.filter(r => r.x.ours === ours)
    return { action: group.length ? leaf(group).action : constant }
  }
  const rules: Record<string, Tree> = {
    hold: { action: 0 }, accept: { action: 1 },
    five: { feature: 'ours', threshold: .5,
      left: { feature: 'defendRisk', threshold: 4.5, left: { action: 0 }, right: { action: 1 } },
      right: { feature: 'buildRisk', threshold: 4.5, left: { action: 0 }, right: { action: 1 } } },
    constant: { action: constant },
    phase: { feature: 'ours', threshold: .5, left: byPhase(0), right: byPhase(1) }
  }
  if (later) {
    const when = (feature: Feature): Tree => ({ feature, threshold: .5, left: { action: 0 }, right: { action: 1 } })
    rules.five = when('fiveNow')
    rules.shipped = when('shipped')
    rules.pressureSpace = when('pressureSpace')
  }
  const totals = Object.values(rules).map(t => rows.reduce((sum, r) => sum + r.values[choose(t, r.state)], 0))
  return { rules, reference: Object.keys(rules)[best(totals)], tree: grow(data, 2) }
}
