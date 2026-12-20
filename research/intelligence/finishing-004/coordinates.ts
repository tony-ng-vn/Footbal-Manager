// Static input test only. No policy is connected to a match. The player,
// the observed ball and the intended target keep the same local geometry.
import { fileURLToPath } from 'node:url'
import { atan2, cos, sin } from '../../../src/small-match/angles.ts'
import { field, type Belief, type Point } from '../../../src/small-match/model.ts'
import { moments } from './transfer.ts'
import { loadActor } from './individual.ts'
import { finishAt } from './policy.ts'

const net = loadActor(fileURLToPath(new URL('open-play.json', import.meta.url)), 'match').actor
const half = field.length / 2
const tolerance = 1e-8
const cases = [
  { length: 105, reverse: false }, { length: 32, reverse: true }, { length: 105, reverse: true },
].map(test => ({ ...test, rawMismatches: 0, localMismatches: 0, largestError: 0 }))

// Compare step (m), forward and lateral components of requested heading,
// and swing (m/s), after expressing the outputs toward the attacking end.
function request(b: Belief, aim: Point, sign: number) {
  const d = finishAt(b, net, aim)
  return [sign * (d.target.x - b.self.x), d.target.y - b.self.y,
    sign * cos(d.facing), sin(d.facing), d.swing]
}

// Put a copy of the two observed bodies in the archived attacking frame.
// Pitch length changes the origin. It never scales a metre or a velocity.
function local(b: Belief, aim: Point, sign: number) {
  const place = (p: Point & { vx: number }) => ({ x: half - sign * (aim.x - p.x), vx: sign * p.vx })
  const p = b.self
  const self = { ...p, ...place(p), team: 0 as const, facing: atan2(sin(p.facing), sign * cos(p.facing)) }
  return request({ ...b, self, ball: b.ball && { ...b.ball, ...place(b.ball) } }, { ...aim, x: half }, 1)
}

const count = [0, 0]
for (let seed = 1450; seed <= 1473; seed++) {
  for (const { first, aim } of moments(seed)) {
    const { self: p, ball } = first
    if (!ball) throw Error('Missing observed ball')
    const attack = p.team ? -1 : 1
    count[p.team]++
    // The archived motor has no inputs for other runners. Drop them rather
    // than mixing runner coordinates from one pitch with another.
    const original = { ...first, others: [] }
    const ref = request(original, aim, attack)
    const error = (v: number[]) => Math.max(...ref.map((r, i) => Math.abs(r - v[i])))
    for (const test of cases) {
      const mirror = test.reverse ? -1 : 1
      const sign = attack * mirror
      const shift = sign * (test.length - field.length) / 2
      const target = { x: sign * test.length / 2, y: aim.y }
      const transformed = { ...original,
        self: { ...p, x: mirror * p.x + shift, vx: mirror * p.vx,
          facing: test.reverse ? Math.PI - p.facing : p.facing },
        ball: { ...ball, x: mirror * ball.x + shift, vx: mirror * ball.vx } }
      const raw = error(request(transformed, target, sign))
      const corrected = error(local(transformed, target, sign))
      if (!Number.isFinite(raw + corrected)) throw Error('Non-finite request')
      if (raw > tolerance) test.rawMismatches++
      if (corrected > tolerance) test.localMismatches++
      test.largestError = Math.max(test.largestError, corrected)
    }
  }
}
console.log(JSON.stringify({ count, tolerance, cases }))
if (count.includes(0) || cases.some(c => c.localMismatches)) process.exitCode = 1
