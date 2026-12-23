import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = 'artifacts/foundation/'
const rows = []
for (const seed of [83167, 42, 482917, 71593, 204811]) {
  let hash
  for (const mode of seed === 83167
    ? ['base', 'flip', 'blend', 'partial', 'warp', 'final']
    : seed === 42 || seed === 482917
      ? ['base', 'flip', 'final']
      : ['base', 'final']) {
    const data = JSON.parse(readFileSync(dir + mode + seed + '.json'))
    hash ??= data.hash
    assert.equal(data.hash, hash)
    const { back: b, transition: t, touch, strike, forward, impact } = data.groups
    rows.push({
      seed,
      mode,
      backCM: b.targetCm[2],
      forwardCM: forward.targetCm[2],
      impactCM: impact.targetCm[2],
      large: b.over30[1],
      slip: b.slip[1],
      pairs: b.slip[0],
      high: b.supportHigh[1],
      reach: b.reach[1],
      residual99: b.residualCm[4],
      jump95: b.jointDeg[3],
      transition95: t.jointDeg[3],
      jerk95: b.hipJerk[3],
      touchMax: touch.gapMm[5],
      strikeMax: strike.gapMm[5],
      events: touch.gapMm[0] + strike.gapMm[0],
      simMs: Math.round(data.simMs),
      pose95: data.poseMs[3],
      rss: data.rss,
    })
  }
}
const csv = [Object.keys(rows[0]), ...rows.map(Object.values)].map((r) => r.join(',')).join('\n') + '\n'
writeFileSync(dir + 'results.csv', csv)
console.log(csv)
