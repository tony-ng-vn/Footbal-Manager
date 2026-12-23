import { readFileSync } from 'node:fs'
const read = (f) => JSON.parse(readFileSync('artifacts/foundation/' + f + '.json'))
const human = read('human'),
  duels = read('duels')
const names = human.names
function measure(set, hz, impact) {
  const out = []
  for (const [start, end] of [
    [-0.35, 0],
    [0, 0.34],
    [0.34, 1.34],
  ]) {
    const frames = set.filter((_, i) => i / hz - impact >= start && i / hz - impact < end)
    let twist = 0,
      width = 0,
      low = 10,
      high = -10,
      distance = 0,
      foot = 0,
      prev,
      lean = 0
    for (const { points } of frames) {
      const pt = (n) => points[names.indexOf(n)]
      const diff = (a, b) => a.map((v, k) => v - b[k])
      const angle = (n) => {
        const [x, , z] = diff(pt('Left' + n), pt('Right' + n))
        return Math.atan2(z, x)
      }
      const a = angle('Arm') - angle('UpLeg')
      twist = Math.max(twist, (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180) / Math.PI)
      width = Math.max(width, Math.hypot(...diff(pt('LeftHand'), pt('RightHand'))))
      foot = Math.max(foot, pt('LeftToeBase')[1], pt('RightToeBase')[1])
      const [x, y, z] = pt('Hips')
      const [dx, dy, dz] = diff(pt('Neck'), pt('Hips'))
      lean = Math.max(lean, (Math.atan2(Math.hypot(dx, dz), dy) * 180) / Math.PI)
      low = Math.min(low, y)
      high = Math.max(high, y)
      if (prev) distance += Math.hypot(x - prev[0], z - prev[2])
      prev = [x, y, z]
    }
    out.push({
      start,
      speed: (distance * hz) / (frames.length - 1),
      bounce: 100 * (high - low),
      twist,
      width,
      foot,
      lean,
    })
  }
  return out.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, +v.toFixed(2)])))
}
const kick = read('mesh')[2]
for (const [name, set, hz, time] of [
  ['CMU', human.frames, 120, 379 / 120],
  ['production', kick.production, 30, kick.originalImpact],
  ['trial', kick.trial, 30, kick.impact],
])
  console.log(name, measure(set, hz, time))
for (const d of duels)
  for (const side of ['base', 'trial']) {
    let longest = 0,
      air = 0,
      stance = 0,
      travel = 0,
      last
    for (const v of d[side]) {
      air = v.plant ? 0 : air + 1
      longest = Math.max(longest, air)
      const toe = v.points[names.indexOf((v.plant < 0 ? 'Left' : 'Right') + 'ToeBase')]
      if (v.plant && last?.plant === v.plant && toe[1] < 0.08 && last.toe[1] < 0.08) {
        stance++
        travel += Math.hypot(toe[0] - last.toe[0], toe[2] - last.toe[2])
      }
      last = { plant: v.plant, toe }
    }
    console.log(
      d.title,
      side,
      'low toe pairs',
      stance,
      'speed',
      (travel * 30) / stance,
      'longest unsupported s',
      longest / 30,
    )
  }
