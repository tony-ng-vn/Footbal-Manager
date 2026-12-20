import { hash } from 'node:crypto'
import { DT } from '../../../src/physics/types.ts'
import { simulate } from '../../../src/small-match/engine.ts'
import { field, type Motor, type Point } from '../../../src/small-match/model.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { makeBrain } from '../../../src/small-match/player.ts'
import { support } from '../../../src/small-match/team.ts'
import { audit } from '../evaluation/index.ts'

// Independent distance to the four rectangular posts visible in Match Lab.
// An exact touch is legal. Count more than a micrometre of overlap.
function depth(p: Point, radius: number) {
  const dx = Math.abs(Math.abs(p.x) - field.length / 2) - .05
  if (dx >= radius) return 0
  const dy = Math.abs(Math.abs(p.y) - (field.goalWidth / 2 + .05)) - .05
  if (dy >= radius) return 0
  return radius - Math.hypot(Math.max(0, dx), Math.max(0, dy))
}

export function clearance(seed: number) {
  let step = 0, body = 0, centre = 0, worst = 0, time = 0, first = Infinity, player = ''
  let maxSpeed = 0, minSpace = Infinity, maxOut = 0, boots = 0, footDepth = 0
  const observe: Motor = () => {
    const move = motor()
    return (players, intents) => {
      const feet = move(players, intents)
      step++
      for (let i = 0; i < players.length; i++) {
        const p = players[i]
        maxSpeed = Math.max(maxSpeed, p.vx*p.vx + p.vy*p.vy)
        maxOut = Math.max(maxOut, Math.abs(p.x) - field.length / 2, Math.abs(p.y) - field.width / 2)
        for (let j = 0; j < i; j++) {
          const dx = p.x - players[j].x, dy = p.y - players[j].y
          minSpace = Math.min(minSpace, dx*dx + dy*dy)
        }
        const d = depth(p, .32)
        if (d <= 1e-6) continue
        body++
        if (d >= .32) centre++
        first = Math.min(first, step * DT)
        if (d > worst) {
          worst = d
          time = step * DT
          player = p.id
        }
      }
      return feet
    }
  }
  const brain = makeBrain(support)
  const game = simulate({ seed, brains: [brain, brain], motor: observe })
  for (const frame of game.frames) for (const boot of frame.boots) {
    const d = depth(boot, .1)
    if (d > 1e-6) boots++
    footDepth = Math.max(footDepth, d)
  }
  const a = audit(game), [x, y] = a.teams
  return { seed, body, centre, worst, first, time, player, boots, footDepth, maxOut,
    minSpace: Math.sqrt(minSpace), maxSpeed: Math.sqrt(maxSpeed), restart: a.longestRestart,
    stall: a.longestStall, direct: x.openDirect + y.openDirect, attempts: x.openPasses + y.openPasses,
    goals: x.goals + y.goals, posts: game.frameHits?.length ?? 0,
    errors: a.errors, replay: hash('sha256', JSON.stringify(game)) }
}

if (process.argv[1] === import.meta.filename) {
  const [seed = 800, count = 12] = process.argv.slice(2).map(Number)
  if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(count) || count < 1) throw Error('Expected first seed and count')
  for (let i = 0; i < count; i++) {
    const row = clearance(seed + i)
    console.log(JSON.stringify(row))
    if (row.errors.length || row.minSpace < .64 - 1e-6 || row.maxSpeed > 6 + 1e-6) process.exitCode = 1
  }
}
