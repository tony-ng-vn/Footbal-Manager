// Exploratory controls. Select a schedule only on validation, then lock it.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { publish } from '../../simulation-engine/batch.ts'
import { fixed, track, twoLooks, type Attention } from './attention.ts'
import { opening, play, type Start } from './drill.ts'
import { learned } from './frozen.ts'
import type { Look } from './perception.ts'
import { shift } from './players.ts'
import { interval, paired, summary } from './stats.ts'

const first = 48_100_000, n = 6000, validation = 47_200_000
const run = (start: number, count: number, make: () => Attention) =>
  Array.from({ length: count }, (_, i) => play(opening(start + i), make()).outcome)
function select(skip: boolean) {
  const scores = [2, 3, 4, 5, 6].map(second =>
    summary(run(validation, 3000, () => twoLooks(second, skip))).retained)
  return { scores, second: 2 + scores.indexOf(Math.max(...scores)) }
}
const schedules = { always: select(false), ifUnknown: select(true) }
const frozen = run(first, n, learned)
function compare(make: () => Attention) {
  const attempts = run(first, n, make)
  for (const [i, result] of attempts.entries()) assert.equal(result.kick, frozen[i].kick)
  const { retained, turns, blindSeconds } = summary(attempts)
  return { retained, turns, blindSeconds, learnedMinusArm: paired(frozen, attempts) }
}
const controls = {
  track: compare(() => track), fixed: compare(() => fixed),
  always: compare(() => twoLooks(schedules.always.second)),
  ifUnknown: compare(() => twoLooks(schedules.ifUnknown.second, true)),
}

function approach(start: Start, distance: number) {
  const spot = shift(start.ball.position, start.direction, -distance)
  const world = { ...start, passer: { ...start.passer, ...spot } }
  const actions: Look[] = [], actor = learned()
  const a = play(world, { decide(mind, t) {
    const command = actor.decide(mind, t)
    actions.push(command)
    return command
  } }).outcome
  const b = play(world, track).outcome
  assert.equal(a.kick, b.kick)
  assert.ok(a.kick !== null && a.kick > .2 && actions.length >= 2)
  return { a, b, first: actions[0], next: actions[1], twice: (a.scans[1]?.at ?? Infinity) <= .8 }
}

const rows = Array.from({ length: 4000 }, (_, i) => {
  const start = opening(first + i)
  return { short: approach(start, 1.25), long: approach(start, 2.55) }
})
function gapGroup(group: 'short' | 'long') {
  const data = rows.map(row => row[group])
  const a = data.map(r => r.a), b = data.map(r => r.b)
  return {
    firstTurn: data.filter(r => r.first).length, secondBy800: data.filter(r => r.twice).length,
    learned: summary(a).retained, track: summary(b).retained, vsTrack: paired(a, b),
  }
}
const timing = {
  short: gapGroup('short'), long: gapGroup('long'),
  changedFirst: rows.filter(r => r.short.first !== r.long.first).length,
  changedNext: rows.filter(r => r.short.next !== r.long.next).length,
  changeBy800: interval(rows.map(r => Number(r.long.twice) - Number(r.short.twice))),
}
const report = { first, n, validation, schedules, learned: summary(frozen), controls, timing }
mkdirSync('artifacts/scanning', { recursive: true })
publish('artifacts/scanning/challenge.json', JSON.stringify(report, null, 2) + '\n')
console.log({ schedules, controls, timing })
