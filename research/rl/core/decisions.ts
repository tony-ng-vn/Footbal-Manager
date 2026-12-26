import type { Step } from './spec.ts'

// Keep each player's decision order while building a single list per player.
export function byPlayer(steps: readonly Step[]) {
  const groups = new Map<string, number[]>()
  steps.forEach((s, i) => {
    const list = groups.get(s.agent)
    if (list) list.push(i)
    else groups.set(s.agent, [i])
  })
  return groups
}
