// After confirmation only. Compare matched actual receiver contacts.
// The measured contact times and boot locations here are never features.
import { readFileSync } from 'node:fs'
import { OFFSET } from '../../../../src/possession.ts'
import { predict, type Model } from './calibration.ts'
import { byDepth, race } from './space.ts'
import { outcome, play } from './trials.ts'

function movement(opening: ReturnType<typeof play>) {
  const { seen, end } = opening
  const p = byDepth(seen)[1]
  const { foot } = end.touches[1]
  const dx = p.x + OFFSET * Math.cos(p.facing) - foot.x
  const dy = p.y + OFFSET * Math.sin(p.facing) - foot.y
  const v = seen.velocity
  const closest = race(seen).coast.farClosest
  return {
    metres: (dx * v.x + dy * v.y) / Math.hypot(v.x, v.y),
    late: closest - outcome(opening).time!, clipped: Number(closest === 2.5),
  }
}

const pairs: ReturnType<typeof movement>[][] = []
for (let seed = 3340000; seed < 3341000; seed++) {
  const a = play(seed), b = play(seed, undefined, true)
  if (outcome(a).y[1] && outcome(b).y[1]) pairs.push([movement(a), movement(b)])
}
for (const i of [0, 1]) {
  const mean = (key: 'metres' | 'late') => pairs.reduce((s, p) => s + p[i][key], 0) / pairs.length
  console.log(i ? 'long' : 'standard', {
    matched: pairs.length, metres: mean('metres'), secondsLate: mean('late'),
    clipped: pairs.filter(p => p[i].clipped).length,
  })
}

const { model } = JSON.parse(readFileSync(new URL('frozen.json', import.meta.url), 'utf8')) as { model: Model }
const inputs = Array.from({ length: 200 }, (_, i) => play(3300000 + i).seen)
const query = () => inputs.reduce((s, seen) => s + predict(model, race(seen)).joint[0], 0)
query()
const start = performance.now()
let checksum = 0
for (let i = 0; i < 5; i++) checksum += query()
console.log({ microsecondsPerQuery: (performance.now() - start) * 1000 / (5 * inputs.length), checksum })
