import { passTime, stop } from './trial.ts'
import { measure } from './deliveries.ts'
import { rng } from '../../../src/random.ts'
const metrics = []
for (let i = 0; i < 120; i++) {
  const seed = 9863000 + i, random = rng(seed)
  const heading = (random() * 2 - 1) * Math.PI
  const swing = [.5, 2.7, 4, 11, 12][i % 12] ?? .5 + random() * 11.5
  const phase = .01 + .98 * random()
  for (const angle of [heading, heading + Math.PI / 2]) {
    for (const path of ['impact','sweep'] as const) {
      const actual = measure(swing, angle, path, phase).stop
      metrics.push({seed, swing, angle, path, actual, bias: stop(swing)-actual,
        oneMicronPast: passTime(actual + 1e-6, swing) !== undefined,
        tenMicronsPast: passTime(actual + 1e-5, swing) !== undefined,
        oneMicronBefore: passTime(actual - 1e-6, swing) === undefined,
        tenMicronsBefore: passTime(actual - 1e-5, swing) === undefined})
    }
  }
}
for (const path of ['impact','sweep']) {
  const group = metrics.filter(r => r.path === path).sort((a,b)=>a.bias-b.bias)
  console.log(JSON.stringify({path, min:group[0],max:group.at(-1),n:group.length,positiveBias:group.filter(r=>r.bias>0).length,
    oneMicronPast:group.filter(r=>r.oneMicronPast).length, tenMicronsPast:group.filter(r=>r.tenMicronsPast).length,
    oneMicronBefore:group.filter(r=>r.oneMicronBefore).length, tenMicronsBefore:group.filter(r=>r.tenMicronsBefore).length}))
}
