import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { gap } from '../perception.ts'
import { eyes, load, type Recording } from './recording.ts'
import { image } from './sightings.ts'

function mean(values: number[]) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
}

const cases = () => ({ gaps: 0, absentNext: 0, agedOut: 0, unavailable: 0 })

function measure(data: Recording, warmup: number) {
  const read = eyes(data)
  const teammate = cases(), opponent = cases()
  const crossed = new Set<string>()
  const trace: unknown[] = []
  const ages: number[] = [], errors: number[] = [], alternatives: number[] = []
  let first, checked = 0
  const offset = data.offset ?? 0
  for (const f of data.frames) {
    for (let i = 0; i < f.players.length; i++) {
      const self = f.players[i]
      const { gaps } = read[i](image(f, self), f.tick >= warmup - 1)
      for (const { kept, missed } of gaps) {
        assert.ok(f.tick >= warmup)
        checked++
        // Only the offline scorer compares a track to the runner's actual position.
        const actual = f.players.find(p => p.id === kept.id)!
        const own = kept.team === self.team
        const totals = own ? teammate : opponent
        const cutoff = own ? .6 : .8
        const tick = offset + f.tick
        const removed = tick - Math.round(kept.age * data.hz)
        const key = JSON.stringify([self.id, kept.id, removed])
        const before = gap(kept, actual)
        const after = missed ? gap(missed, actual) : null
        trace.push([key, tick, kept.age, missed?.age ?? null, before, after])
        if (kept.age === 1 / data.hz) {
          totals.gaps++
          if (!missed) totals.absentNext++
          else {
            ages.push(missed.age)
            errors.push(before)
            alternatives.push(after!)
          }
        }
        // A runner may fail the age gate on several ticks of the same gap.
        // Never count those ticks as independent chances to change a choice.
        if (crossed.has(key) || kept.age >= cutoff || (missed && missed.age < cutoff)) continue
        crossed.add(key)
        if (missed) totals.agedOut++
        else totals.unavailable++
        first ??= { tick, seconds: tick / data.hz, observer: self.id, runner: kept.id, removed,
          cutoff, keptSeconds: kept.age, missedSeconds: missed?.age ?? null, errorM: before, missedErrorM: after }
      }
    }
  }
  assert.equal(ages.length + teammate.absentNext + opponent.absentNext, teammate.gaps + opponent.gaps)
  return { seed: data.seed, offset, frames: data.frames.length, warmup, checked,
    teammate, opponent, first, crossings: crossed.size,
    bothOnNextImage: { count: ages.length, keptSeconds: 1 / data.hz, missedSeconds: mean(ages),
      errorM: mean(errors), missedErrorM: mean(alternatives),
      worse: errors.filter((v, i) => alternatives[i] > v + 1e-9).length,
      better: errors.filter((v, i) => alternatives[i] < v - 1e-9).length },
    traceSHA256: hash('sha256', JSON.stringify(trace)) }
}

const minute = load(process.argv[2]), rebound = load(process.argv[3])
console.log(JSON.stringify({ minute: measure(minute, 0), rebound: measure(rebound, 2 * rebound.hz) }, null, 2))
