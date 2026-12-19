// Run with node tools/bench-ball.ts. Measures ball physics and resets only.
import assert from 'node:assert/strict'
import { advance } from '../src/physics/motion.ts'
import { strike } from '../src/physics/strike.ts'
import { DT, type Ball, type Environment } from '../src/physics/types.ts'

const surfaces = ['dry', 'slick', 'slow'] as const
const launches = 1800
const steps = 360
assert.equal(launches * steps * DT, 90 * 60)

function run() {
  const startCPU = process.cpuUsage()
  const start = performance.now()
  let hits = 0, impacts = 0, checksum = 0
  for (let i = 0; i < launches; i++) {
    const ball: Ball = {
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      spin: { x: 0, y: 0, z: 0 },
    }
    const env: Environment = {
      surface: surfaces[i % surfaces.length],
      wind: { x: i % 11 - 5, y: i % 9 - 4, z: 0 },
    }
    if (strike(ball, {
      speed: 6 + i % 21,
      azimuth: i * 47 % 360,
      elevation: i * 7 % 43 - 5,
      side: (i * 13 % 121 - 60) / 1000,
      height: (i * 17 % 111 - 55) / 1000,
    })) hits++
    for (let k = 0; k < steps; k++) if (advance(ball, env)) impacts++
    const p = ball.position
    checksum += p.x + 2 * p.y + 3 * p.z
  }
  const wallMs = performance.now() - start
  const cpu = process.cpuUsage(startCPU)
  assert.equal(hits, launches)
  assert.ok(Number.isFinite(checksum))
  return { wallMs, cpuMs: (cpu.user + cpu.system) / 1000, impacts, checksum }
}

const warmup = run()
const runs = Array.from({ length: 7 }, run)
for (const result of runs) {
  assert.equal(result.impacts, warmup.impacts)
  assert.equal(result.checksum, warmup.checksum)
}
function median(key: 'cpuMs' | 'wallMs') {
  return runs.map(r => r[key]).sort((a, b) => a - b)[Math.floor(runs.length / 2)]
}
console.log({
  node: process.version, steps: launches * steps, launches,
  impacts: warmup.impacts, checksum: warmup.checksum,
  measuredRuns: runs.length, medianCpuMs: median('cpuMs'), medianWallMs: median('wallMs'),
})
