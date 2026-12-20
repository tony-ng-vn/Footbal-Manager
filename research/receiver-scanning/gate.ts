// Fresh controlled experiment. No model, actions chosen in advance.
import assert from 'node:assert/strict'
import { fixed, full, track, type Attention } from './attention.ts'
import { opening, play, type Outcome } from './drill.ts'
import { paired, summary } from './stats.ts'

const arms = {
  track, fixed, full,
  both: { decide: (_, i) => i === 0 ? 1 : i === 2 ? -1 : 0 },
  away: { decide: () => 1 },
  late: { decide: (_, i) => i === 5 ? 1 : 0 },
  lockedTrack: track, lockedFixed: fixed, reversed: fixed, constantLeft: track, constantRight: track,
  advance: track,
} satisfies Record<string, Attention>

const first = 47_010_000, n = 5000
const trials = {} as Record<keyof typeof arms, Outcome[]>
const before = performance.now()
for (const name of Object.keys(arms) as (keyof typeof arms)[]) {
  const response = name === 'lockedTrack' || name === 'lockedFixed' ? { offset: 0 }
    : name === 'reversed' ? { offset: -.025 } : name === 'advance' ? { step: 3.2 }
    : name === 'constantLeft' ? { side: -1 as const } : name === 'constantRight' ? { side: 1 as const } : {}
  trials[name] = Array.from({ length: n }, (_, i) => {
    const o = play(opening(first + i), arms[name], { response }).outcome
    if (name !== 'track') assert.equal(o.kick, trials.track[i].kick)
    return o
  })
}
const { track: baseline, fixed: one, lockedFixed, lockedTrack, away, reversed } = trials
const scanBenefit = paired(one, baseline)
const responseBenefit = paired(one, reversed)
const cost = paired(away, baseline)
const locked = paired(lockedFixed, lockedTrack)
const pass = scanBenefit.lower > 0 && responseBenefit.lower > 0 && cost.upper < 0 && locked.pp < scanBenefit.pp
const report = { first, n, pass, scanBenefit, responseBenefit, cost, locked,
  arms: Object.fromEntries(Object.entries(trials).map(([name, data]) =>
    [name, { ...summary(data), vsTrack: paired(data, baseline) }])) }
console.log(JSON.stringify(report, null, 2))
console.error(n * Object.keys(arms).length, 'trials in', (performance.now() - before) / 1000, 'seconds')
if (!pass) process.exitCode = 1
