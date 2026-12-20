// Diagnostic interventions. None are candidates for selection.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { publish } from '../../simulation-engine/batch.ts'
import { rng } from '../../src/random.ts'
import { track, fixed, type Attention } from './attention.ts'
import { learned, oneRandomLook } from './frozen.ts'
import { opening, play, type Outcome } from './drill.ts'
import { gap, type Look } from './perception.ts'
import { interval, paired, summary } from './stats.ts'

const started = performance.now(), n = 12000, first = 47_300_000
const out = 'artifacts/scanning'
mkdirSync(out, { recursive: true })
const donor = Array.from({ length: 3000 }, (_, i) => {
  const actor = learned(), tape: Look[] = []
  play(opening(47_200_000 + i), { decide(m, t) {
    const choice = actor.decide(m, t)
    tape.push(choice)
    return choice
  } })
  return tape
})

function altered(i: number, firstOnly: boolean): Attention {
  const actor = learned(), draw = rng(92_000_000 + i)
  let done = false
  return { decide(m, t) {
    if (done) return 0
    const action = actor.decide(m, t)
    if (!action) return 0
    if (firstOnly) { done = true; return action }
    return draw() < .5 ? -1 : 1
  } }
}

const errors: Record<string, { count: number, raw: number, estimated: number, scale: number }> = {}
const sides = { hit: { n: 0, opposite: 0 }, empty: { n: 0, opposite: 0 }, hiddenFirst: 0, correctFirst: 0 }
const groups: Record<string, number[]> = { hidden: [], visible: [], short: [], medium: [], long: [] }
const scanTimes = [0, 0, 0, 0, 0]
const choices: Record<string, number> = {}
const actors = {
  track: () => track, fixed: () => fixed, learned: () => learned(), randomOnce: oneRandomLook,
  firstOnly: (i: number) => altered(i, true), randomSide: (i: number) => altered(i, false),
  // The other player's commands come from unrelated starts. No own future clock.
  copied: (i: number): Attention => ({ decide: (_, t) => donor[i % donor.length][t] ?? 0 }),
  noMemory: () => learned(), noMemoryTrack: () => track, locked: () => learned(), lockedTrack: () => track,
}
type Variant = keyof typeof actors
const trials = {} as Record<Variant, Outcome[]>

for (const key of Object.keys(actors) as Variant[]) {
  trials[key] = Array.from({ length: n }, (_, i) => {
    const world = opening(first + i)
    const { frames, outcome } = play(world, actors[key](i), {
      record: key === 'learned',
      response: key === 'locked' || key === 'lockedTrack' ? { offset: 0 } : {},
      forgetDefender: key === 'noMemory' || key === 'noMemoryTrack',
    })
    if (key !== 'track') assert.equal(outcome.kick, trials.track[i].kick)
    if (key !== 'learned') return outcome

    const initial = frames[0].mind, runUp = gap(initial.passer!, initial.ball!)
    groups[initial.defender ? 'visible' : 'hidden'].push(i)
    groups[runUp < 1.5 ? 'short' : runUp <= 2 ? 'medium' : 'long'].push(i)
    const end = Math.min(outcome.rival ?? Infinity, outcome.touch ?? Infinity)
    const before = frames.filter(f => f.tick / 20 < end)
    const sequence = before.filter(f => f.tick % 4 === 0)
      .map(f => f.look === 0 ? '.' : f.look > 0 ? 'R' : 'L').join('').replace(/\.+$/, '')
    choices[sequence] = (choices[sequence] ?? 0) + 1
    const firstCommand = frames[0].look
    if (!initial.defender && firstCommand) {
      sides.hiddenFirst++
      if (firstCommand * (world.defender.y - world.receiver.y) < 0) sides.correctFirst++
      const group = frames[4].mind.defender ? sides.hit : sides.empty
      group.n++
      if (outcome.scans.some(s => s.side === -firstCommand)) group.opposite++
    }
    for (const s of outcome.scans) scanTimes[Math.min(4, Math.floor(s.at / .4))]++
    for (const f of before) {
      for (const name of ['ball', 'defender'] as const) {
        const p = f.mind[name]
        if (!p || p.age === 0) continue
        const actual = name === 'ball' ? f.ball : f.players[2]
        const bin = name + (p.age <= .2 ? 'UpTo200' : p.age <= .6 ? 'To600' : 'Older')
        const row = errors[bin] ??= { count: 0, raw: 0, estimated: 0, scale: 0 }
        row.count++
        row.raw += gap(actual, p.seen)
        row.estimated += gap(actual, p)
        row.scale += p.uncertainty
      }
    }
    return outcome
  })
}

const frozen = trials.learned
// A completed turn and a missed ball image are different measurements.
// Include zero in the histogram to keep the denominator inspectable.
const missedImagesPerReturn: Record<number, number> = {}
for (const { scans } of frozen) {
  for (const s of scans) {
    if (s.back !== null) missedImagesPerReturn[s.blind] = (missedImagesPerReturn[s.blind] ?? 0) + 1
  }
}
const subsamples = Object.fromEntries(Object.entries(groups).map(([key, ids]) => {
  const select = (os: Outcome[]) => ids.map(i => os[i])
  const test = select(frozen)
  return [key, { vsTrack: paired(test, select(trials.track)), vsFixed: paired(test, select(trials.fixed)),
    turns: summary(test).turns, retained: summary(test).retained }]
}))
const intervention = Object.fromEntries(Object.entries(trials).map(([name, os]) =>
  [name, { retained: summary(os).retained, turns: summary(os).turns, learnedMinusArm: paired(frozen, os) }]))
const interaction = interval(frozen.map((o, i) => Number(o.retained) - Number(trials.track[i].retained)
  - Number(trials.locked[i].retained) + Number(trials.lockedTrack[i].retained)))
for (const row of Object.values(errors)) {
  row.raw /= row.count
  row.estimated /= row.count
  row.scale /= row.count
}
// Descriptive decomposition of the net wins. Conditioning on both receiving
// removes cases where the ability to receive changed across arms.
function afterControl(base: Outcome[]) {
  const both = frozen.flatMap((o, i) => o.received && base[i].received ? [i] : [])
  const a = both.map(i => frozen[i]), b = both.map(i => base[i])
  const whenBoth = paired(a, b)
  const onlyLearned = frozen.filter((o, i) => o.retained && !base[i].received).length
  const onlyOther = base.filter((o, i) => o.retained && !frozen[i].received).length
  const total = paired(frozen, base)
  assert.equal(whenBoth.saved + onlyLearned, total.saved)
  assert.equal(whenBoth.lost + onlyOther, total.lost)
  return { whenBoth, learnedKept: a.filter(o => o.retained).length, otherKept: b.filter(o => o.retained).length,
    onlyLearned, onlyOther }
}

const report = {
  first, n, subsamples, intervention, interaction,
  noMemoryGain: paired(trials.noMemory, trials.noMemoryTrack), lockedGain: paired(trials.locked, trials.lockedTrack),
  afterControl: { track: afterControl(trials.track), fixed: afterControl(trials.fixed) },
  sides, scanTimes, missedImagesPerReturn, sequences: Object.entries(choices).sort((a, b) => b[1] - a[1]).slice(0, 10), errors,
}
publish(out + '/audit.json', JSON.stringify(report, null, 2) + '\n')
console.log('Audit seconds', (performance.now() - started) / 1000)
