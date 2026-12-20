// Keep the two studies in one offline viewer. The original report has its
// own independent data slot and can still be checked on its own.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { TICK_HZ } from '../../../src/types.ts'
import { fixed, full, random, track } from '../attention.ts'
import { play } from '../drill.ts'
import { learned } from '../frozen.ts'
import { pack } from '../pack.ts'
import { deg } from '../perception.ts'
import { candidate, selected } from './frozen.ts'
import { anticipate } from './receive.ts'
import { scenario, type Condition } from './scenarios.ts'

// Selected illustrations from the validation range, separate from all rates.
const examples: [number, Condition, string, number, string, string][] = [
  [55500004, 'standard', 'old', .15, 'Read the run-up',
    'Before the kick, #7 reads the line from #8 to the ball and aims to meet it closer to the passer. Compare the two targets, then jump to Touch.'],
  [55500004, 'concealed', 'old', .15, 'Hide the opening clue',
    'Same intended pass, new approach. With #8 directly behind the ball at the start, the estimate points straight ahead. The receiver corrects too late.'],
  [55500035, 'standard', 'track', .75, 'See the pressure',
    'Both receivers use the new movement and gain control. Only one sees #3 before the touch and angles the boot away from pressure.'],
  [55500002, 'cut', 'track', 1.25, 'A defender cuts across',
    'The defender attacks the lane. Compare what each receiver remembers just before contact and who still has the ball at the end.'],
  [55510042, 'combined', 'previous', .65, 'A delayed glimpse',
    'Both players have a narrower view, coarser detail and a 100 ms delay. The revised gaze finds #3 just before the kick.'],
  [55520050, 'fast', 'previous', .35, 'A short, fast pass',
    'The kick is less than half a second away. The revised player briefly spots the defender and settles the ball before the reception deadline.'],
  [55530006, 'oblique', 'track', .75, 'A look that costs possession',
    'The boot strikes off centre. Ball tracking keeps this pass. The scanning player gains control, then loses it to #3.'],
]

const clips = examples.map(([seed, panel, against, cue, title, note]) => {
  const s = scenario(seed, panel)
  const actors = { learned: candidate(), old: learned(), previous: learned(), track, fixed,
    random: random(173_000_000 + seed), full }
  const arms = Object.fromEntries(Object.entries(actors).map(([key, actor]) => {
    const plan = () => key === 'old' ? undefined : anticipate()
    const trial = play(s, actor, { record: true, plan: plan() })
    return [key, pack(trial, s.receiver, plan(), true)] as const
  }))
  assert.equal(new Set(Object.values(arms).map(a => a.kick)).size, 1)
  const lens = { edge: s.lens.edge / deg, focus: s.lens.focus / deg, delay: s.lens.delayTicks }
  return { seed, panel, against, cue, title, note, lens, arms }
})
const panels = ['standard', 'combined', 'cut', 'follow', 'fast', 'sprint', 'slowGaze', 'oblique',
  'concealed', 'rotated', 'longer'].map(name =>
  JSON.parse(readFileSync(new URL('results/' + name + '.json', import.meta.url), 'utf8')))
const { arms: summary, n } = panels[0]
const { old, track: tracking, previous, fixed: rule, random: chance, full: complete } = summary
const arms = { old, track: tracking, random: chance, fixed: rule, previous, learned: summary['fit' + selected], full: complete }
const measures = Object.fromEntries(['total', 'vsTrack', 'vsPrevious'].map(key =>
  [key, panels.map(p => p.contrasts[key])]))
const data = JSON.stringify({ clips, arms, n, hz: TICK_HZ, ...measures })
assert.ok(!data.includes('<'))
const file = new URL('../viewer.html', import.meta.url)
const html = readFileSync(file, 'utf8')
const slot = /(<script id="anticipation" type="application\/json">\n)[\s\S]*?(\n<\/script>)/
assert.ok(slot.test(html), 'Missing anticipation data slot')
const built = html.replace(slot, (_, open, close) => open + data + close)
if (process.argv.includes('--check')) assert.ok(html === built, 'Anticipation replay or results changed')
else writeFileSync(file, built)
console.log(clips.length, 'anticipation examples,', Buffer.byteLength(built), 'bytes')
