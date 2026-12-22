import assert from 'node:assert/strict'
import { record, type Fork, type Tape } from './game.ts'
import { checkpoints } from './motor.ts'
import { opportunities } from './opportunity.ts'
import { prefixes } from './free.ts'
import { probe, protect } from './response.ts'
import { fixtures } from './study.ts'
import { timing } from './compare.ts'

// Select the first exposed off-ball runner before looking at outcomes.
// The incoming control, actual and shadow decisions all run the same way.
export function negatives() {
  const { f, key } = fixtures('development')[0]
  const stock = record(f)
  const first = opportunities(stock).find(o => o.rank === 1 && o.initial > 5 &&
    o.initial <= 23 && o.cue !== null && o.cue < o.end && o.reading.intents[o.cue - 1].swing === 0)
  assert(first && first.cue !== null)
  const { id, cue, old } = first
  const end = Math.ceil(20 * (old.loss + 3))
  function observe(tape: Tape, arm: Fork['arm'] | 'stock') {
    const o = opportunities(tape).find(o => o.old.loss === old.loss && o.id === id && o.rank === 1)
    assert(o && o.winner === old.winner && o.old.previous === old.previous)
    const ticks = new Set([cue, o.cue].filter(t => t !== null))
    const keys = prefixes(tape, ticks), legs = checkpoints(tape, ticks)
    const effect = o.cue === null ? null : probe(tape, o, 'confirmed', o.cue, o.end, legs.get(o.cue)!, keys.get(o.cue)!)
    const legacy = old.entered !== null ? timing(old.entered, o.old.entered) : null
    const legacyPass = legacy?.safe === true && (o.old.gainMetres ?? 0) > 0
    return { arm, key, id, cue, prefix: keys.get(cue), ageAtCue: o.reading.beliefs[cue].ball?.age ?? null,
      computed: tape.first ?? tape.frames[cue].intents[o.index], sent: tape.frames[cue].intents[o.index],
      entry: o.old, legacy, legacyPass, effect, required: protect(o, effect) }
  }
  const baseline = observe(stock, 'stock')
  return [baseline, ...(['hold', 'renamed', 'stand', 'miss'] as const).map(arm =>
    observe(record(f, end, { id, tick: cue, arm }), arm))].map(r => {
    assert.equal(r.prefix, baseline.prefix)
    const matched = !!baseline.effect && r.effect?.key === baseline.effect.key
    return { ...r, matched, retained: matched ? r.required : null }
  })
}
