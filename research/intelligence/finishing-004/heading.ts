// A fixed observation and a fixed motor request. No ball or opponent is
// advanced in the isolated body check. Only untouched originals get scored.
import { fileURLToPath } from 'node:url'
import { DT } from '../../../src/physics/types.ts'
import { cos, sin } from '../../../src/small-match/angles.ts'
import type { Boot, Intent } from '../../../src/small-match/model.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { attempt } from './approach.ts'
import { loadActor } from './individual.ts'
import { finishAt } from './policy.ts'
import { moments, type Moment } from './transfer.ts'

const net = loadActor(fileURLToPath(new URL('open-play.json', import.meta.url)), 'match').actor
const tolerance = 1e-8
const steps = Math.round(2 / (TICK_HZ * DT))
const components = (d: Intent) => [d.target.x, d.target.y, cos(d.facing), sin(d.facing), d.swing]

function hold({ cp, point }: Moment, facing: number, command: Intent) {
  const step = motor(structuredClone(cp.legs))
  const body = { ...cp.state.players[point.index], facing }
  let boot: Boot | undefined, peak = 0
  for (let i = 0; i < steps; i++) {
    boot = step([body], [command])[0]
    peak = Math.max(peak, boot.swing)
  }
  if (!boot || !Number.isFinite(peak + boot.x + boot.y)) throw Error('Invalid body response')
  return { x: boot.x, y: boot.y, peak }
}

const archive = process.argv.includes('--archive')
const [start, count] = archive ? [6045000, 64] : [1450, 24]
const stats = { requests: 0, changed: 0, quarterChanged: 0, maxError: 0, preloaded: 0,
  originalOnly: 0, reflectedOnly: 0, both: 0, neither: 0, separated: 0, largestGap: 0 }
const originals = []
let example
for (let seed = start; seed < start + count; seed++) {
  for (const shot of moments(seed)) {
    const { first, cp, point, aim } = shot
    const { self } = first
    const p = cp.state.players[point.index]
    if (p.id !== self.id || p.facing !== self.facing) throw Error('Mismatched starting body')
    const command = finishAt(first, net, aim)
    const parts = components(command)
    const error = (facing: number) => {
      const d = finishAt({ ...first, self: { ...self, facing } }, net, aim)
      return Math.max(...components(d).map((v, i) => Math.abs(v - parts[i])))
    }
    const reverse = Math.PI - p.facing
    const diff = error(reverse), quarter = error(p.facing + Math.PI / 2)
    if (!Number.isFinite(diff + quarter)) throw Error('Invalid request')
    stats.requests++
    if (diff > tolerance) stats.changed++
    if (quarter > tolerance) stats.quarterChanged++
    stats.maxError = Math.max(stats.maxError, diff)
    const key = { seed, tick: point.tick, player: p.id }
    if (archive) {
      const { hit, powered, first, direct } = attempt(shot, net, false)
      const forward = (p.team ? -1 : 1) * cos(p.facing)
      originals.push({ ...key, forward, hit, powered, first, direct })
    }
    const gait = cp.legs.get(p.id)
    if (gait?.swing || gait?.preparationSteps) {
      stats.preloaded++
      continue
    }
    const a = hold(shot, p.facing, command), b = hold(shot, reverse, command)
    const gap = Math.hypot(a.x - b.x, a.y - b.y)
    if (gap > tolerance) stats.separated++
    stats.largestGap = Math.max(stats.largestGap, gap)
    const result = a.peak ? b.peak ? 'both' : 'originalOnly' : b.peak ? 'reflectedOnly' : 'neither'
    stats[result]++
    if (result === 'originalOnly' || result === 'reflectedOnly')
      example ??= { ...key, facing: p.facing, reverse, swing: command.swing, a, b }
  }
}
console.log(JSON.stringify({ start, count, seconds: steps * DT, tolerance, stats, example, originals }))
