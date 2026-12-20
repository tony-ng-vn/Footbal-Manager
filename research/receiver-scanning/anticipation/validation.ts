import { track } from '../attention.ts'
import { learned } from '../frozen.ts'
import { candidate, selected } from './frozen.ts'
import { matched } from './matched.ts'
import { compact, compare, practice, save } from './scenarios.ts'

const first = 55_500_000, n = 2000
const arms = { track: { gaze: () => track }, previous: { gaze: () => learned() }, candidate: { gaze: () => candidate() } }
const trials = practice.map((condition, i) => matched(first + i * 10_000, n, condition, arms))
const panels = trials.map((a, i) => ({
  condition: practice[i],
  track: compact(a.track), previous: compact(a.previous), candidate: compact(a.candidate),
  vsTrack: compare(a.candidate, a.track), vsPrevious: compare(a.candidate, a.previous),
}))
const pooled = compare(trials.flatMap(a => a.candidate), trials.flatMap(a => a.track))
const pass = pooled.lower > 0 && panels.slice(0, 2).every(p => p.vsPrevious.pp >= -1)
save('validation', { first, n, selected, panels, pooled, pass })
for (const p of panels) console.log(p.condition, p.track.retained, p.previous.retained, p.candidate.retained)
console.log({ pooled, pass })
