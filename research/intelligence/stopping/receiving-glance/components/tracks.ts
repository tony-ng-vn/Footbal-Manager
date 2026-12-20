import assert from 'node:assert/strict'
import type { Belief } from '../../../../../src/small-match/model.ts'

type Track = Belief['others'][number]
export type Rival = { id: string, early: Track | null, late: Track | null }
export type Field = 'age' | 'position' | 'velocity' | 'presence'

export function samples(rivals: Rival[]) {
  const groups: Field[] = ['position', 'velocity', 'age']
  if (rivals.some(r => !!r.early !== !!r.late)) groups.push('presence')
  return groups.reduce<Field[][]>((sets, field) => [
    ...sets, ...sets.map(set => [...set, field]),
  ], [[]])
}

// Replacement starts from the two actual private records at the same instant.
// An expired track has no position or speed to mix with those of a live one.
export function mix(others: Track[], rivals: Rival[], fields: (Field | 'facing')[]) {
  const selected = new Set(rivals.map(r => r.id))
  assert.equal(selected.size, rivals.length)
  const result = others.filter(p => !selected.has(p.id))
  for (const { id, early, late } of rivals) {
    assert((!early || early.id === id) && (!late || late.id === id))
    if (!early || !late) {
      const track = fields.includes('presence') ? late : early
      if (track) result.push(track)
      continue
    }
    const position = fields.includes('position') ? late : early
    const velocity = fields.includes('velocity') ? late : early
    const age = fields.includes('age') ? late.age : early.age
    const facing = fields.includes('facing') ? late.facing : early.facing
    result.push({ ...early, x: position.x, y: position.y, vx: velocity.vx, vy: velocity.vy, age, facing })
  }
  return result.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}
