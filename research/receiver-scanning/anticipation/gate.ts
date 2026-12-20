// Check that movement improvements and information have separate effects
// before spending CPU on a new policy. The old gaze model stays frozen.
import { TICK_HZ } from '../../../src/types.ts'
import { fixed, full, track, type Attention } from '../attention.ts'
import { play } from '../drill.ts'
import { learned } from '../frozen.ts'
import { mean } from '../stats.ts'
import { anticipate, readLine, type Skills } from './receive.ts'
import { compact, compare, save, scenario, type Condition } from './scenarios.ts'

const first = 55_010_000, n = 3000
function run(condition: Condition) {
  const straight: number[] = [], inferred: number[] = []
  function trials(skills: Skills | null, make: () => Attention = learned) {
    return Array.from({ length: n }, (_, i) => {
      const s = scenario(first + i, condition)
      const { frames, outcome } = play(s, make(), { plan: skills ? anticipate(skills) : undefined, record: !skills })
      if (!skills && outcome.kick !== null) {
        const t = outcome.kick
        const f = frames.find(f => f.tick / TICK_HZ > t + .1)
        if (f && f.tick / TICK_HZ < Math.min(outcome.touch ?? Infinity, outcome.rival ?? Infinity)) {
          // A measurement made only after the play. Compare initial forecasts
          // at the original receiver x with the observed free flight line.
          const a = s.ball.position
          const line = readLine()(frames[0].mind, s.receiver)!
          const y = a.y + (f.ball.y - a.y) * (s.receiver.x - a.x) / (f.ball.x - a.x)
          const guess = line.origin.y + Math.tan(line.course) * (s.receiver.x - line.origin.x)
          straight.push(Math.abs(y - s.receiver.y))
          inferred.push(Math.abs(y - guess))
        }
      }
      return outcome
    })
  }
  const old = trials(null), revised = trials({})
  const baseline = trials({}, () => track), rule = trials({}, () => fixed), complete = trials({}, () => full)
  const effects = Object.fromEntries(Object.entries({
    noApproach: { run: false }, noFlightLine: { flight: false }, fixedDepth: { brake: false },
    originalChase: { follow: false }, centred: { offset: 0 }, oldOffset: { offset: .025 },
  }).map(([key, skills]) => {
    const obs = trials(skills)
    return [key, { kept: compact(obs).retained, revisedMinusVariant: compare(revised, obs) }]
  }))
  const arms = { old, track: baseline, fixed: rule, revised, full: complete }
  console.log(condition, Object.values(arms).map(a => compact(a).retained))
  return {
    condition, n, error: { samples: straight.length, direct: mean(straight), anticipated: mean(inferred) },
    arms: Object.fromEntries(Object.entries(arms).map(([k, a]) => [k, compact(a)])),
    vsOld: compare(revised, old), vsTrack: compare(revised, baseline), vsFixed: compare(revised, rule),
    fullVsTrack: compare(complete, baseline), effects,
  }
}
const panels = (['standard', 'combined', 'oblique', 'fast', 'cut'] as const).map(run)
const pass = panels.slice(0, 2).every(p => p.vsOld.lower > 0) &&
  panels.slice(0, 2).some(p => p.vsTrack.lower > 0 && p.fullVsTrack.lower > 0)
save('gate', { first, n, pass, panels })
if (!pass) process.exitCode = 1
