// Offline explanation only. A real player never gets the alternate memory.
import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../src/types.ts'
import { support } from '../../../src/small-match/team.ts'
import type { Belief, Intent, Team } from '../../../src/small-match/model.ts'
import { gap } from '../perception.ts'
import { watchTeam } from './match.ts'

function same(a: Intent, b: Intent) {
  return a.facing === b.facing && a.swing === b.swing && a.target.x === b.target.x && a.target.y === b.target.y
}

// Test one field at a time with both positions and velocities held fixed.
// Only explain a support decision if the existing rule reproduces it exactly.
function ageSwaps(view: Belief, other: Belief, before: Intent, after: Intent) {
  if (!['support', 'cover'].includes(before.action) || !same(support(view), before)) return []
  return view.others.flatMap(p => {
    const alt = other.others.find(q => q.id === p.id)
    if (!alt || alt.age === p.age) return []
    const others = view.others.map(q => q === p ? { ...q, age: alt.age } : q)
    return same(support({ ...view, others }), after) ? [p.id] : []
  })
}

export function inspect(seed: number, side: Team, unfamiliar = false) {
  const track = watchTeam(seed, side, 'track', unfamiliar)
  const learned = watchTeam(seed, side, 'learned', unfamiliar)
  for (const [i, a] of track.frames.entries()) {
    const b = learned.frames[i]
    assert.deepEqual([a.players, a.ball, a.boots], [b.players, b.ball, b.boots])
    const j = a.intents.findIndex((x, k) => !same(x, b.intents[k]))
    if (j < 0) continue
    const id = a.players[j].id
    const left = a.intents[j], right = b.intents[j]
    const x = a.beliefs.find(v => v.self.id === id)!
    const y = b.beliefs.find(v => v.self.id === id)!
    const reverse = ageSwaps(y, x, right, left)
    const ages = ageSwaps(x, y, left, right).filter(key => reverse.includes(key)).map(key => {
      const player = a.players.find(p => p.id === key)!
      const estimate = (view: Belief) => {
        const seen = view.others.find(p => p.id === key)!
        return { seconds: seen.age, errorMetres: gap(seen, player) }
      }
      return { id: key, track: estimate(x), learned: estimate(y) }
    })
    return { seed, side, tick: a.tick, seconds: a.tick / TICK_HZ, id,
      track: left.action, learned: right.action, targetGapMetres: gap(left.target, right.target), ages }
  }
}

if (import.meta.main) {
  const seed = Number(process.argv[2] ?? 42)
  assert.ok(Number.isSafeInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Expected an unsigned 32-bit seed')
  for (const side of [0, 1] as const) {
    const change = inspect(seed, side)
    console.log(JSON.stringify(change ?? { seed, side, unchanged: true }))
  }
}
