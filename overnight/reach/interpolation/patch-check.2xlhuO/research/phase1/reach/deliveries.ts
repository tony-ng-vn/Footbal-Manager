// No rendering, learning or fixtures. Measure every query on its own actual
// ball path, including marks just short of, at and beyond the measured stop.
import assert from 'node:assert/strict'
import { OFFSET } from '../../../src/possession.ts'
import { impact } from '../../../src/physics/strike.ts'
import { DT } from '../../../src/physics/types.ts'
import { rng } from '../../../src/random.ts'
import { contactDistance, type Boot } from '../../../src/small-match/model.ts'
import { stepBall } from '../../../src/small-match/rules/contact.ts'
import { advance } from '../../../src/small-match/turf.ts'
import { passSwing, passTime } from '../../../src/small-match/perception/reach.ts'
import { request, rolling, runner } from '../../contact/drills.ts'

const dry = { surface: 'dry', wind: { x: 0, y: 0, z: 0 } } as const
// Make room to measure rest without a boundary, irrespective of heading.
const field = { length: 120, width: 120, goalWidth: 7.32, goalHeight: 2.44 }
const marks = [1, 2, 5, 10, 15, 18, 20, 25, 30, 35, 37, 40]
const offsets = [.00005, .0005, .005, .05, .25, 1]
const fractions = [.05, .2, .4, .6, .75, .85, .9, .95, .975, .99, .999]
type Path = 'impact' | 'sweep'
type Estimate = (metres: number, swing: number) => number | undefined

function measure(swing: number, heading: number, path: Path, phase: number) {
  let ball = rolling(0, 0), fraction = 0, speed: number
  const x = Math.cos(heading), y = Math.sin(heading)
  const along = [0]
  if (path === 'impact') {
    assert(impact(ball, { x: x * swing, y: y * swing, z: 0 }, { x, y, z: 0 }))
    speed = Math.hypot(ball.velocity.x, ball.velocity.y)
  } else {
    // Prepared normal contact inside the step, then an empty pitch. Keep
    // the solver's impact rounding and the remainder of that same step.
    const boot = (d: number): Boot => ({ x: -x * d, y: -y * d, phase: 0, plant: 1, swing })
    const start = [boot(contactDistance + phase * .01)]
    const end = [boot(contactDistance - (1 - phase) * .01)]
    const distance = contactDistance + OFFSET
    const p = runner(-x * distance, -y * distance, heading)
    const result = stepBall(ball, [p], [request(p, heading, swing)], { start, end, spent: new Set() }, 0, undefined, field)
    assert.equal(result.contacts.length, 1)
    const hit = result.contacts[0]
    assert.equal(hit.kind, 'strike')
    assert(Math.abs(hit.fraction - phase) < 1e-10)
    fraction = hit.fraction
    speed = hit.speed
    ball = result.ball
    along.push(x * ball.position.x + y * ball.position.y)
  }
  const empty = { start: [], end: [], spent: new Set<number>() }
  while (ball.velocity.x || ball.velocity.y) {
    assert(along.length <= 20 / DT, 'ball failed to stop')
    if (path === 'impact') advance(ball, dry)
    else {
      const result = stepBall(ball, [], [], empty, 0, undefined, field)
      assert(!result.exit && !result.frameHits)
      ball = result.ball
    }
    along.push(x * ball.position.x + y * ball.position.y)
  }
  const stop = along.at(-1)!
  function arrival(metres: number) {
    const i = along.findIndex(d => d >= metres)
    return i < 0 ? undefined : Math.max(0, (i - fraction) * DT)
  }
  return { speed, stop, arrival }
}

// Frozen pre-change estimate at fa0d8af, for a paired negative control.
export const original: Estimate = (d, s) => d / s * (.7 + 2.8 * d / (s * s))

function audit() {
  const swing = passSwing(40)
  const { speed, stop, arrival } = measure(swing, 0, 'impact', 0)
  return { swing, speed, stop, secondsToStop: arrival(stop),
    marks: marks.map(metres => ({ metres, measured: arrival(metres) ?? null,
      before: original(metres, swing), estimate: passTime(metres, swing) ?? null })) }
}

type Observation = {
  seed: number, path: Path, heading: number, swing: number, metres: number, stop: number,
  measured?: number, forecast?: number
}
function score(rows: Observation[]) {
  const reachable = rows.filter(r => r.measured !== undefined)
  const predicted = reachable.filter(r => r.forecast !== undefined)
  const rejects = reachable.filter(r => r.forecast === undefined)
  const beyond = rows.filter(r => r.measured === undefined && r.forecast !== undefined)
  const error = (r: Observation) => Math.abs(r.forecast! - r.measured!)
  const errors = predicted.map(error).sort((a, b) => a - b)
  const hits = errors.filter(e => e <= .25).length
  const quantile = (q: number) => errors[Math.ceil(q * errors.length) - 1] ?? null
  return { n: rows.length, reachable: reachable.length, beyond: rows.length - reachable.length,
    falsePositive: beyond.length, falseNegative: rejects.length, hits, missesTimed: errors.length - hits,
    rateAllReachable: reachable.length ? hits / reachable.length : null,
    rateConditional: errors.length ? hits / errors.length : null,
    medianSeconds: quantile(.5), p95Seconds: quantile(.95), worstSeconds: quantile(1),
    furthestOverMetres: beyond.reduce((d, r) => Math.max(d, r.metres - r.stop), 0),
    furthestUnderMetres: rejects.reduce((d, r) => Math.max(d, r.stop - r.metres), 0),
    worstTime: predicted.find(r => error(r) === quantile(1)), firstFalsePositive: beyond[0], firstFalseNegative: rejects[0] }
}

function compare(first: number, count: number, sweep: boolean, additional: boolean) {
  const rows: Observation[] = []
  const randomDistances: Observation[] = [], boundary: Observation[] = []
  let maxStopDelta = 0
  for (let i = 0; i < count; i++) {
    const seed = first + i, random = rng(seed)
    const heading = (random() * 2 - 1) * Math.PI
    const swing = [.5, 2.7, 4, 11, 12][i % 12] ?? .5 + random() * 11.5
    const phase = .01 + .98 * random()
    const varied = marks.map(d => d + (random() - .5) * .8)
    const control = measure(swing, 0, 'impact', 0).stop
    // Keep the original denominator. Also compare identical random distances
    // in metres on both headings and paths, independent of the measured stop
    // on each path. Test the two sides of the final micrometre separately.
    const extra = additional ? marks.map(() => random() * 1.2 * control) : []
    for (const angle of [heading, heading + Math.PI / 2]) {
      for (const path of (sweep ? ['impact', 'sweep'] : ['impact']) as Path[]) {
        const { stop, arrival } = measure(swing, angle, path, phase)
        maxStopDelta = Math.max(maxStopDelta, Math.abs(stop - control))
        const distances = [...varied, ...fractions.map(f => f * stop), stop,
          ...offsets.flatMap(d => [stop - Math.min(stop / 2, d), stop + d])]
        function observe(metres: number): Observation {
          const forecast = passTime(metres, swing)
          assert(forecast === undefined || (Number.isFinite(forecast) && forecast >= 0))
          return { seed, path, heading: angle, swing, metres, stop, measured: arrival(metres), forecast }
        }
        rows.push(...distances.map(observe))
        if (additional) {
          randomDistances.push(...extra.map(observe))
          boundary.push(observe(stop - 1e-6), observe(stop + 1e-6))
        }
      }
    }
  }
  const before = rows.map(r => ({ ...r, forecast: original(r.metres, r.swing) }))
  const split = (data: Observation[]) => ({
    all: score(data), impact: score(data.filter(r => r.path === 'impact')),
    sweep: sweep ? score(data.filter(r => r.path === 'sweep')) : undefined,
    exactStop: score(data.filter(r => r.metres === r.stop)),
    withinOneCm: score(data.filter(r => Math.abs(r.metres - r.stop) <= .01)),
    awayFromStop: score(data.filter(r => Math.abs(r.metres - r.stop) > .01)),
    weak: score(data.filter(r => r.swing <= 4)), firm: score(data.filter(r => r.swing === 11)),
    offGrid: score(data.filter(r => !Number.isInteger(r.swing * 10))) })
  const good = (r: Observation) => r.measured !== undefined
    ? r.forecast !== undefined && Math.abs(r.measured - r.forecast) <= .25 : r.forecast === undefined
  return { first, count, maxStopDelta, original: split(before), candidate: split(rows),
    rescued: rows.filter((r, i) => good(r) && !good(before[i])).length,
    lost: rows.filter((r, i) => !good(r) && good(before[i])).length,
    extra: additional ? {
      randomDistances: score(randomDistances), oneMicrometre: score(boundary),
      allIncludingExtras: score([...rows, ...randomDistances, ...boundary])
    } : undefined }
}

if (import.meta.main) {
  const group = process.argv[2]
  if (group === 'audit') console.log(JSON.stringify(audit(), null, 2))
  else {
    const plan = { develop: [9863000, 120], stress: [9863120, 80],
      validate: [9863200, 240], final: [9863500, 240] }[group]
    assert(plan, 'Choose audit, develop, stress, validate or final')
    const heldOut = group === 'validate' || group === 'final'
    const result = compare(plan[0], plan[1], group !== 'develop', heldOut)
    console.log(JSON.stringify(result, null, 2))
    if (heldOut) {
      for (const s of [result.candidate.impact, result.candidate.sweep!, result.extra!.allIncludingExtras]) {
        assert.equal(s.falsePositive, 0)
        assert(s.rateAllReachable! >= .9)
      }
    }
  }
}
