import assert from 'node:assert/strict'
import { compare as frozen } from '../bench.ts'
import { seconds } from '../motion.ts'
import { digest } from './game.ts'
import { fixtures, legacy, original, version, type Study, type Incident } from './study.ts'
import type { Phase } from './response.ts'

export function timing(previous: number, candidate: number | null) {
  if (candidate === null) return { delay: null, safe: false }
  const delay = (candidate - previous) / 20
  return { delay, safe: delay <= .20 }
}

export function check(report: Study) {
  assert.equal(report.version, version, 'Instrument changed')
  assert.equal(report.original, original)
  assert.equal(report.seconds, seconds)
  const identity = ({ seed, key, direction, opponent, input }: Study['rows'][number] | ReturnType<typeof fixtures>[number]) =>
    [seed, key, direction, opponent, input]
  assert.deepEqual(report.rows.map(identity), fixtures(report.split).map(identity), 'Different or missing opening')
  for (const row of report.rows) {
    assert.equal(row.responses.length, row.old.responses.length * 2, 'Missing incident')
    row.responses.forEach((i, n) => {
      const r = row.old.responses[n >> 1]
      assert(i.previous === r.previous && i.winner === r.winner && i.loss === r.loss && i.rank === n % 2 + 1)
      if (i.rank === 1) assert.equal(i.id, r.runner)
      assert.equal(!!i.confirmed, !i.missing)
    })
  }
}

// Keep the clocks apart. No nearest-event matching once one world changes.
function pairs(a: Study, b: Study, phase: Phase) {
  function index(report: Study) {
    const entries = report.rows.flatMap(row => row.responses.flatMap((i: Incident) => {
      const v = i[phase]
      if (!v) return []
      const name = [row.key, i.loss, i.id, i.rank, i.winner, v.start].join('/')
      const state = digest([v.key, v.prefix, v.view, v.runner, v.gait, v.boot, v.gaze, v.seen,
        v.rival, v.incoming, v.outlet, i.initial, i.previous])
      return [{ name, key: name + '/' + state, i, v }]
    }))
    const result = new Map(entries.map(e => [e.key, e]))
    assert.equal(entries.length, result.size, 'Duplicate opportunity')
    return result
  }
  const old = index(a), next = index(b)
  const lost = [], gained = [], unmatchedBefore = [], required = [], screens = [], noPair = []
  let matched = 0
  for (const [key, x] of old) {
    const y = next.get(key)
    const recovery = phase === 'confirmed' && x.i.required
    const screen = phase === 'confirmed' && x.v.screening
    if (!y) {
      unmatchedBefore.push(x.key)
      if (screen || recovery) noPair.push({ name: x.name, reason: 'unmatched input' })
      continue
    }
    matched++
    next.delete(key)
    for (const field of ['issued', 'physical', 'closing', 'screening', 'cueClosing', 'cueScreening'] as const) {
      if (x.v[field] && !y.v[field]) lost.push({ name: x.name, field })
      if (!x.v[field] && y.v[field]) gained.push({ name: x.name, field })
    }
    if ((recovery || screen) && (!y.v.complete || y.v.interaction || !y.v.isolated)) {
      noPair.push({ name: x.name, reason: y.v.status })
      continue
    }
    if (recovery) {
      if (y.v.entries.actual === null && y.v.entryEnd < x.v.entries.actual! + 4) {
        noPair.push({ name: x.name, reason: 'entry follow-up cut short' })
        continue
      }
      const { delay, safe } = timing(x.v.entries.actual!, y.v.entries.actual)
      const retained = y.i.required && (!x.v.issued || y.v.issued) && (!x.v.physical || y.v.physical) &&
        (!x.v.cueClosing || y.v.cueClosing)
      required.push({ name: x.name, delay, retained, safe: retained && safe })
    }
    if (screen) screens.push({ name: x.name, retained: y.v.screening && (!x.v.cueScreening || y.v.cueScreening) })
  }
  return { phase, matched, unmatchedBefore, unmatchedAfter: [...next.keys()],
    lost, gained, required, screens, noPair }
}

export function compare(a: Study, b: Study) {
  check(a)
  check(b)
  assert.equal(a.split, b.split)
  const phases = (['early', 'confirmed', 'pass'] as const).map(phase => pairs(a, b, phase))
  const { required, screens, noPair } = phases[1]
  const rejected = required.some(x => !x.safe) || screens.some(x => !x.retained)
  const safety = rejected ? 'reject' : noPair.length || !required.length ? 'inconclusive' : 'retained'
  const diagnostic = a.split === 'development' ? frozen(legacy(a.rows, a.split), legacy(b.rows, b.split))[0] : null
  return { split: a.split, safety, diagnostic, phases, before: a.summary, after: b.summary,
    next: safety === 'retained' && diagnostic?.passed ? 'independent evaluation needed' : 'no acceptance evidence' }
}
