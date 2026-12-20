// The offline viewer gets detached frames after the contest ends.
import { TICK_HZ } from '../../src/types.ts'
import { OFFSET } from '../../src/possession.ts'
import type { Point } from '../../src/small-match/model.ts'
import type { play } from './drill.ts'
import { gap, type Track } from './perception.ts'
import { receive, shift } from './players.ts'

const round = (x: number) => Math.round(1000 * x) / 1000
const xy = (p: Point) => [round(p.x), round(p.y)]
function observation(t?: Track) {
  if (!t) return null
  return [...xy(t.seen), ...xy(t), t.age, round(t.uncertainty), t.seen.zone]
}

// Replay the plan on the same remembered observations with the pressure
// adjustment disabled. The requested boot shift is not the physical miss.
export function pack({ frames, outcome }: ReturnType<typeof play>, home: Point, centre = receive, forecast = false) {
  const { kick, touch, rival, control, received, retained, intercepted, firstSpeed, scans } = outcome
  let bias: number | null = null
  const records = frames.map(({ tick, players, boots, mind, ball, look, intent }) => {
    const touched = touch !== null && tick / TICK_HZ >= touch
    const ref = centre(mind, home, touched, { offset: 0 })
    const record = [
      xy(players[0]), xy(players[1]), xy(players[2]), xy(ball), xy(boots[1]),
      round(mind.self.facing), round(mind.gaze), look, observation(mind.defender),
      observation(mind.ball), observation(mind.passer), xy(intent.target),
    ]
    if (!touched) {
      bias = null
      if (intent.action === 'receive') {
        const p = ref.target, q = intent.target
        if (touch !== null) bias = Math.round(1000 * Math.sign(q.y - p.y) * Math.hypot(q.x - p.x, q.y - p.y))
        if (forecast && mind.ball) {
          const goal = shift(p, ref.facing, OFFSET)
          const origin = shift(goal, ref.facing, gap(goal, mind.ball))
          record.push([...xy(origin), ...xy(goal)])
        }
      }
    }
    return record
  })
  return { kick, touch, rival, control, received, retained, intercepted, firstSpeed, scans, bias, frames: records }
}
