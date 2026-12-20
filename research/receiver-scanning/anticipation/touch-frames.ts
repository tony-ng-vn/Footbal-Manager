// Later diagnostic on a different, pinned solver. These validation examples
// share their first impact. No forward prediction is used by the main study.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as ankle from '../../../src/small-match/ankle.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { track } from '../attention.ts'
import { play } from '../drill.ts'
import { pack } from '../pack.ts'
import { deg } from '../perception.ts'
import { candidate } from './frozen.ts'
import { anticipate } from './receive.ts'
import { scenario } from './scenarios.ts'

const { gain, panels } = JSON.parse(readFileSync(new URL('results/touch.json', import.meta.url), 'utf8'))
const examples: [number, string, string][] = [
  [56110001, 'Move with the rebound',
    'Same gaze and first impact. The left player anticipates the sideways rebound as vision catches up. Both keep the ball. Compare the time to control.'],
  [56110062, 'Faster control, then a loss',
    'Prediction settles the ball earlier but fails the later possession check. Step from Touch to Control, then choose End.'],
  [56110152, 'A later payoff',
    'Both players gain control at the same time. Only one still has the ball under control at the retention check.'],
]
const clips = examples.map(([seed, title, note]) => {
  const s = scenario(seed, 'combined')
  const arm = (scan: boolean, predict: boolean) => {
    const trial = play(s, scan ? candidate() : track, { record: true,
      plan: anticipate({ rebound: predict ? gain : 0 }), contact: { ...ankle, beforeKick: true } })
    return pack(trial, s.receiver, anticipate(), true)
  }
  const arms = { learned: arm(true, true), straight: arm(true, false), track: arm(false, true), plain: arm(false, false) }
  for (const [a, b] of [[arms.learned, arms.straight], [arms.track, arms.plain]]) {
    assert.equal(a.firstSpeed, b.firstSpeed)
    assert.equal(a.touch, b.touch)
    const pre = Math.ceil((a.touch ?? Infinity) * TICK_HZ)
    assert.deepEqual(a.frames.slice(0, pre), b.frames.slice(0, pre))
  }
  const cue = Math.ceil(arms.learned.touch! * TICK_HZ) / TICK_HZ
  const lens = { edge: s.lens.edge / deg, focus: s.lens.focus / deg, delay: s.lens.delayTicks }
  return { seed, title, note, cue, lens, arms, against: 'straight' }
})

const primary = panels[0]
const arms = { learned: primary.revised, straight: primary.base, track: primary.trackingRevised, plain: primary.tracking }
const changes = panels.map((p: { effect: { quick: unknown, retained: unknown } }) => p.effect)
process.stdout.write(JSON.stringify({ clips, arms, n: primary.n, hz: TICK_HZ,
  quickGain: changes.map((e: typeof primary.effect) => e.quick),
  retentionGain: changes.map((e: typeof primary.effect) => e.retained) }))
