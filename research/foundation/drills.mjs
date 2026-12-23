// Motor-controlled drills, using the same 20Hz recorder contract with 60Hz
// presentation samples. Keep the ball clear to isolate locomotion.
import { motor } from '../../src/small-match/movement.ts'
import { timeline } from '../../src/match-view/timeline.ts'
import { prefix, sides } from '../../src/body/rig.ts'
import { soleHeight } from '../../src/body/boots.ts'
import { Vector3 } from 'three'
import assert from 'node:assert/strict'
const { PI, sin, cos, hypot, max, abs } = Math
export function drills(cast, camera) {
  const cases = []
  for (const speed of [1.35, 2.8, 6])
    for (const degrees of [0, 45, -90, 135, 180]) cases.push({ type: 'turn', degrees, speed })
  for (const type of ['abrupt', 'gradual', 'reverse', 'shuffle', 'pivot', 'shoulder', 'interrupt'])
    cases.push({ type, degrees: 0, speed: type === 'pivot' ? 0 : type === 'shuffle' ? 2.5 : 4 })
  return cases.flatMap((c) =>
    [0, PI].map((phase) => {
      const { speed, type, degrees } = c
      const players = [
        { id: 'p', team: 0, number: 8, keeper: false, x: 0, y: 0, vx: 0, vy: 0, speed: 0, facing: 0 },
      ]
      if (type === 'shoulder')
        players.push({ ...players[0], id: 'q', team: 1, x: 5, y: 1.8, facing: -PI / 2 })
      const move = motor(
        new Map([['p', { phase, plant: phase ? 1 : -1, preparationSteps: 0, swing: 0 }]]),
      )
      const frames = []
      let minSeparation = Infinity,
        travel = 0,
        steps = 0,
        last = 0,
        flight = 0
      for (let k = 0; k < 600; k++) {
        const t = k / 120,
          second = t >= 2
        let v = speed,
          heading = second ? (degrees * PI) / 180 : 0,
          face = heading
        if (second)
          switch (type) {
            case 'gradual':
              v *= max(0, 1 - (t - 2) / 2)
              break
            case 'abrupt':
              v = 0
              break
            case 'pivot':
              face = PI
              break
            case 'shuffle':
              heading = t < 3.5 ? PI / 2 : -PI / 2
              break
            case 'reverse':
              heading = PI
              break
            case 'interrupt':
              heading = face = t < 2.25 ? PI / 2 : -PI / 4
              break
          }
        const commands = players.map((p, i) => {
          const a = i ? -PI / 2 : heading,
            pace = i ? (t > 0.7 ? 3 : 0) : v
          // The motor switches from proportional approach to a braking envelope.
          const d = max(0.25 * pace, (pace * pace) / (2 * 0.8 * 9))
          return {
            action: 'support',
            target: { x: p.x + d * cos(a), y: p.y + d * sin(a) },
            facing: i ? a : face,
            swing: 0,
            reason: type,
          }
        })
        const boots = move(players, commands)
        if (players[1])
          minSeparation = Math.min(
            minSeparation,
            hypot(players[0].x - players[1].x, players[0].y - players[1].y),
          )
        travel += players[0].speed / 120
        if (!boots[0].plant) flight++
        else {
          if (last && last !== boots[0].plant) steps++
          last = boots[0].plant
        }
        if (k % 6 === 5)
          frames.push({
            tick: frames.length,
            players: players.map((p) => ({ ...p })),
            boots,
            ball: { x: 50, y: 50, z: 0 },
          })
      }
      const reel = timeline({ seed: 0, events: [], frames })
      cast.prepare(frames, false, { events: [], radius: 0.11 })
      const mesh = cast.group.children[0]
      const joint = (name) => mesh.skeleton.getBoneByName(prefix + name)
      let prev,
        slip = 0,
        pairs = 0,
        maxDelta = 0,
        minY = Infinity,
        air = 0,
        expected
      function sample(i) {
        const pose = reel.pose(i / 3)
        cast.update(pose, camera, 800, true)
        const feet = sides.map((s) => {
          const foot = joint(s + 'Foot'),
            toe = joint(s + 'ToeBase')
          const low = soleHeight(s, foot, toe)
          return { low, sole: new Vector3(0, -0.09, 0.04).applyMatrix4(foot.matrixWorld) }
        })
        return {
          feet,
          plant: pose.boots[0].plant,
          q: mesh.skeleton.bones.map((b) => b.quaternion.clone()),
        }
      }
      for (let i = 0; i <= 297; i++) {
        const p = sample(i)
        if (i === 147) expected = p
        minY = Math.min(minY, ...p.feet.map((f) => f.low))
        if (p.feet.every((f) => f.low > 0.03)) air++
        if (prev) {
          maxDelta = max(maxDelta, ...p.q.map((q, k) => (q.angleTo(prev.q[k]) * 180) / PI))
          if (p.plant && prev.plant === p.plant) {
            const k = p.plant < 0 ? 0 : 1,
              a = prev.feet[k],
              b = p.feet[k]
            if (max(a.low, b.low) < 0.01) {
              pairs++
              slip += 60 * hypot(a.sole.x - b.sole.x, a.sole.z - b.sole.z)
            }
          }
        }
        prev = p
      }
      if (type === 'shoulder') assert(minSeparation < 0.641)
      assert(Number.isFinite(maxDelta))
      assert(sample(147).q.every((q, k) => abs(q.dot(expected.q[k])) > 1 - 1e-7))
      return {
        ...c,
        phase,
        travel,
        steps,
        flight,
        minSeparation,
        air,
        minY,
        maxDelta,
        pairs,
        slip: pairs ? slip / pairs : null,
      }
    }),
  )
}
