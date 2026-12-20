// Optional offline diagrams. Replay only the two decisions being shown.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { physicsFingerprint } from '../../simulation-engine/batch.ts'
import { readPass, type Forecast } from '../../src/pass-forecast.ts'
import { passOptions, passStart } from '../../src/pass-scenarios.ts'
import { decisionTicks, recordPossession, type Sample } from '../../src/possession.ts'
import { defenseFor, timingInput } from '../../src/stopping.ts'
import { outcome } from '../../src/timing-traces.ts'
import { TICK_HZ } from '../../src/types.ts'
import { intermediateFor } from '../intelligence/stopping/comparison.ts'
import { controller, type Model } from '../intelligence/stopping/policies.ts'
import type { summarize } from './evaluate.ts'

type Example = ReturnType<typeof summarize>['examples'][number]
type Point = { x: number, y: number }

function replay(e: Example, fit: Model | Forecast) {
  const { seed, runTicks } = e
  const selected = 'mode' in fit
  const choose = selected ? controller(fit) : undefined
  const forecast = selected ? undefined : readPass(fit)
  const opening = passStart(seed)
  const options = passOptions(0, runTicks)
  const now = recordPossession(opening, options)
  let index = 0, slot: number = decisionTicks.length
  const other = recordPossession(opening, { ...options, shouldStart(seen) {
    const i = index++
    const go = choose ? choose(timingInput(seen), i) : forecast!.shouldStart(seen)
    if (!go) return false
    slot = i
    return true
  } })
  assert.equal(slot, selected ? e.slot : e.forecastSlot, 'Saved approach slot differs')
  assert.equal(outcome(now.at(-1)!).received, e.immediate, 'Immediate outcome differs')
  assert.equal(outcome(other.at(-1)!).received, selected ? e.selected : e.forecast, 'Saved policy outcome differs')
  return { now, other, slot }
}

// Include sub-tick contact positions so a deflection turns at the actual touch.
function trace(frames: Sample[]) {
  const last = frames.at(-1)!
  const player = (number: number) => frames.map(s => s.frame.players.find(p => p.number === number)!)
  const path = frames.map(({ frame }) => ({ time: frame.tick / TICK_HZ, position: frame.ball }))
  return { passer: player(8)[0], defender: player(3), receiver: player(7), last,
    ball: [...path, ...last.touches].sort((a, b) => a.time - b.time).map(p => p.position) }
}

export function diagrams(first: Sample[], second: Sample[], actions: [string, string]) {
  const plays = [trace(first), trace(second)]
  // Keep both views on the same part of the pitch at the same scale.
  const points = plays.flatMap(p => [p.passer, ...p.ball, ...p.defender, ...p.receiver])
  const xs = points.map(p => p.x), ys = points.map(p => p.y)
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2
  const scale = Math.min(440 / (Math.max(...xs) - Math.min(...xs)), 210 / (Math.max(...ys) - Math.min(...ys)))
  const xy = (p: Point) => [(240 + scale * (p.x - cx)).toFixed(1), (125 + scale * (p.y - cy)).toFixed(1)].join(',')
  const player = (p: Point, shirt: number) => `<g transform="translate(${xy(p)})">
    <circle r="15" fill="${shirt === 3 ? '#9dcdff' : '#caff83'}"/><text y="6">${shirt}</text></g>`
  const line = (path: Point[], color: string) =>
    `<polyline points="${path.map(xy).filter((p, i, a) => p !== a[i - 1]).join(' ')}" stroke="${color}"/>`
  return plays.map(({ passer, defender, receiver, ball, last }, i) => {
    const action = actions[i]
    const { received, kickTime } = outcome(last)
    const result = received ? '#7 received' : last.control ? `#${last.control.split('-')[1]} controlled` : 'Loose ball'
    const touch = last.touches.find(t => t.player === 'away-3')
    const kick = kickTime === null ? 'No pass' : `Kick at ${kickTime.toFixed(2)} s`
    const contact = touch ? `#3 touch at ${touch.time.toFixed(2)} s` : 'No defender touch'
    const end = `${result} at ${(last.frame.tick / TICK_HZ).toFixed(2)} s`
    return `<figure>
      <figcaption>${action}<strong class="${received ? 'gain' : 'loss'}">${end}</strong>
        <small>${kick} / ${contact}</small></figcaption>
      <svg role="img" aria-label="${action}. ${kick}. ${contact}. ${end}." viewBox="0 0 480 250">
        ${line(defender, '#9dcdff')}${line(receiver, '#caff83')}${line(ball, 'white')}
        ${touch ? `<circle transform="translate(${xy(touch.position)})" r="5" fill="#9dcdff"/>` : ''}
        ${player(passer, 8)}${player(defender[0], 3)}${player(receiver[0], 7)}
        <circle transform="translate(${xy(ball.at(-1)!)})" r="6" fill="white"/>
      </svg>
    </figure>`
  }).join('')
}

function section() {
  const { data, fingerprint, groups } = JSON.parse(readFileSync(0, 'utf8'))
  assert.equal(physicsFingerprint(), data.physics, 'Physics fingerprint differs')
  const names = groups.primary ? ['primary', 'unfamiliar'] : ['validation']
  const cases = names.flatMap(name => (groups[name].examples as Example[]).map(e => ({ name, e })))
  const changed = cases.some(({ e }) => e.selected !== e.immediate)
  const selected = changed && existsSync(process.argv[2])
  const policy = selected ? 'selected' : 'forecast'
  const raw = readFileSync(selected ? process.argv[2] :
    new URL('../intelligence/stopping/results/policy.json', import.meta.url), 'utf8')
  // frozen.json is the canonical digest payload followed by a newline.
  assert.equal(hash('sha256', selected ? raw.trimEnd() : raw), selected ? fingerprint : data.baseline,
    'Saved ' + policy + ' fingerprint differs')
  const fit = selected ? JSON.parse(raw).model : JSON.parse(raw)
  const title = selected ? 'Selected model' : 'Frozen forecast'
  const note = selected ? '' : changed ? 'The selected weights are unavailable.' :
    'The selected model changed no saved reception outcomes.'
  const rows = [true, false].map(win => {
    const match = cases.find(({ e }) => e[policy] === win && e.immediate === !win)
    if (!match) return ''
    const { name, e } = match
    const { first, n } = groups[name]
    assert.ok(Number.isSafeInteger(e.seed) && e.seed >= first && e.seed < first + n, 'Seed outside scored group')
    assert.equal(e.runTicks, name === 'unfamiliar' ? intermediateFor(e.seed) : defenseFor(e.seed), 'Defender run differs')
    const { now, other, slot } = replay(e, fit)
    const action = slot === decisionTicks.length ? 'Expired' : `Wait ${1000 * decisionTicks[slot] / TICK_HZ} ms`
    return `<details open>
      <summary><strong>${win ? 'Rescue' : 'Loss'} / Seed ${e.seed}</strong><span>${name}</span></summary>
      <div>${diagrams(now, other, ['Start now', action])}</div>
    </details>`
  }).join('')
  if (!rows) return `<p>${note} No saved ${title.toLowerCase()} change is available to replay.</p>`
  return `<section class="plays"><h2>${title} vs immediate</h2>
    <p>${note}
    Shirts mark the starting positions in each pair.
    Dashes trace #3 and #7.
    The white line follows the ball.
    A blue dot marks the first defender touch.</p>
    <p>Each example shows the first saved ${selected ? 'model' : 'forecast'} rescue or loss.</p>
    <div class="panel">${rows}</div></section>`
}

if (import.meta.main) {
  try { console.log(section()) }
  catch (error) { console.error((error as Error).message); process.exitCode = 1 }
}
