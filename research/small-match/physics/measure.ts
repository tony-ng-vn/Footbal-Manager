import { DT, RADIUS } from '../../../src/physics/types.ts'
import { simulate } from '../../../src/small-match/engine.ts'
import { contactDistance, type Boot } from '../../../src/small-match/model.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { makeBrain } from '../../../src/small-match/player.ts'
import { support } from '../../../src/small-match/team.ts'
import { audit } from '../evaluation/index.ts'

// Count substeps and penetration separately from logged impulses. A display
// tick can miss five consecutive samples. Dead-ball placements are excluded.
export function measure(seed: number) {
  const brain = makeBrain(support)
  let steps = 0, overlaps = 0, deep = 0, compression = 0, longest = 0, worst = 0, deepest = 0
  let speed = 0, bootSpeed = 0, minReach = Infinity, maxReach = 0, double = 0
  let rolling = 0, sliding = 0, airborne = 0
  let releases = 0, releaseWorst = 0, deadDepth = 0, deadSamples = 0
  let previous: Boot[] = [], prior = -1
  let time = 0, who = ''
  const runs: number[] = []
  const game = simulate({ seed, motor, brains: [brain, brain] }, {
    inspect(step, ball, feet, players) {
      steps++
      if (step !== prior + 1) releases++
      speed = Math.max(speed, Math.hypot(ball.velocity.x, ball.velocity.y, ball.velocity.z))
      const { position: p, velocity: v, spin: w } = ball
      if (p.z > 0 || v.z !== 0) airborne++
      else if (Math.hypot(v.x - w.y * RADIUS, v.y + w.x * RADIUS) > 1e-6) sliding++
      else if (v.x || v.y) rolling++
      let near = 0
      for (let i = 0; i < feet.length; i++) {
        const b = feet[i], a = previous[i]
        if (step === prior + 1) bootSpeed = Math.max(bootSpeed, Math.hypot(b.x - a.x, b.y - a.y) / DT)
        const reach = Math.hypot(b.x - players[i].x, b.y - players[i].y)
        minReach = Math.min(minReach, reach)
        maxReach = Math.max(maxReach, reach)
        const d = p.z > .12 ? Infinity : Math.hypot(b.x - p.x, b.y - p.y)
        if (d <= contactDistance + .001) near++
        const depth = contactDistance - d
        if (step !== prior + 1) releaseWorst = Math.max(releaseWorst, depth)
        if (d < RADIUS) deep++
        if (depth > .001) {
          overlaps++
          compression += depth * DT
          runs[i] = (step === prior + 1 ? runs[i] ?? 0 : 0) + 1
          longest = Math.max(longest, runs[i])
          if (depth > worst) {
            worst = depth
            time = step * DT
            who = players[i].id
          }
          if (depth > .03) deepest++
        } else runs[i] = 0
      }
      if (near > 1) double++
      previous = feet
      prior = step
    }
  })
  // Whistle placements are discontinuous. Report the other runners' boot
  // distances at observation ticks separately from physical live steps.
  for (const f of game.frames) {
    if (!f.restart) continue
    for (const [i, b] of f.boots.entries()) {
      if (f.players[i].id === f.restart.taker) continue
      const d = Math.hypot(f.ball.x - b.x, f.ball.y - b.y)
      if (d < RADIUS) deadSamples++
      deadDepth = Math.max(deadDepth, contactDistance - d)
    }
  }
  const a = audit(game)
  const displayed = game.frames.reduce((n, f) => n + (f.restart || f.ball.z > .12 ? 0 :
    f.boots.filter(b => Math.hypot(b.x - f.ball.x, b.y - f.ball.y) < RADIUS).length), 0)
  const [x, y] = a.teams
  return { seed, releases, releaseWorst, deadDepth, deadSamples, steps, rolling, sliding, airborne, overlaps, compression, deep, displayed, over3cm: deepest, double, longest,
    worst, time, who, speed, bootSpeed, minReach, maxReach,
    contacts: x.touches + y.touches + x.strikes + y.strikes, strikes: x.strikes + y.strikes,
    repeat: x.repeatStrikes + y.repeatStrikes, burst: a.peakContacts.count,
    direct: x.openDirect + y.openDirect, passes: x.openPasses + y.openPasses,
    turnovers: x.turnovers + y.turnovers, shots: x.shots + y.shots, goals: x.goals + y.goals,
    live: a.liveSeconds, restart: a.longestRestart, stall: a.longestStall, errors: a.errors }
}

if (process.argv[1] === import.meta.filename) {
  const [seed = 1, count = 12] = process.argv.slice(2).map(Number)
  if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(count) || count < 1) throw Error('Expected first seed and count')
  for (let i = 0; i < count; i++) {
    const row = measure(seed + i)
    console.log(JSON.stringify(row))
    if (row.errors.length) process.exitCode = 1
  }
}
