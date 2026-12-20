// Practice records only the attempted action. Evaluation replays both actions
// after the saved players have decided, without updating either player.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { passInput } from '../../src/pass-model.ts'
import { passOptions, passStart } from '../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession, type World } from '../../src/possession.ts'
import { rng } from '../../src/random.ts'
import { outcome } from '../../src/timing-traces.ts'
import { TICK_HZ } from '../../src/types.ts'
import { compare } from '../intelligence/stopping/paired.ts'
import { crossingBand, History } from './history.ts'

const dir = 'artifacts/experience'
const bands = decisionTicks.length
const reaction = { slow: .8 * TICK_HZ, fast: 0 }
const practice = { first: 260100, count: 3000, actionSeed: 260000, reaction }
const test = { first: 264000, count: 1600 }

function received(start: World, action: 0 | 1, runTicks: number) {
  return outcome(finishPossession(start, passOptions(decisionTicks[action], runTicks))).received
}

function train(runTicks: number) {
  const personal = new History(bands), pooled = new History(1)
  const coin = rng(practice.actionSeed)
  for (let i = 0; i < practice.count; i += 2) {
    // Identical randomized practice orders. One of each action per pair.
    const immediate = coin() < .5 ? 0 : 1
    for (let j = 0; j < 2; j++) {
      const start = passStart(practice.first + i + j)
      const band = crossingBand(passInput(start))
      const action = j === immediate ? 0 : 1
      const success = received(start, action, runTicks)
      personal.record(band, action, success)
      pooled.record(0, action, success)
    }
  }
  return { personal, pooled }
}

function evaluate() {
  const saved = JSON.parse(readFileSync(dir + '/practice.json', 'utf8'))
  assert.deepEqual(saved.practice, practice)
  for (const player of [saved.slow, saved.fast]) {
    assert.ok(Array.isArray(player.personal) && Array.isArray(player.pooled))
    const totals = [0, 0, 0, 0]
    player.personal.forEach((value: number, i: number) => { totals[i % 4] += value })
    assert.deepEqual(player.pooled, totals)
    assert.equal(totals[0] + totals[1], practice.count / 2)
    assert.equal(totals[2] + totals[3], practice.count / 2)
  }
  const blank = new History(bands)
  const slow = new History(bands, saved.slow.personal), fast = new History(bands, saved.fast.personal)
  const slowPooled = new History(1, saved.slow.pooled).pick(0)
  const fastPooled = new History(1, saved.fast.pooled).pick(0)
  const rows = Array.from({ length: test.count }, (_, i) => {
    const seed = test.first + i, start = passStart(seed)
    const band = crossingBand(passInput(start))
    const choices = { blank: blank.pick(band), wait: 1 as const, slowPooled, fastPooled,
      slow: slow.pick(band), fast: fast.pick(band) }
    const play = (ticks: number) => [received(start, 0, ticks), received(start, 1, ticks)]
    return { seed, band, choices, slow: play(reaction.slow), fast: play(reaction.fast) }
  })
  type Policy = keyof typeof rows[number]['choices']
  function score(opponent: 'slow' | 'fast') {
    const hits = (k: Policy) => rows.map(r => r[opponent][r.choices[k]])
    const count = (k: Policy) => hits(k).filter(Boolean).length
    const personal = (k: 'slow' | 'fast', pooled: 'slowPooled' | 'fastPooled') => ({
      received: count(k), delayed: rows.filter(r => r.choices[k] === 1).length,
      vsBlank: compare(hits(k), hits('blank'), 1), vsPooled: compare(hits(k), hits(pooled), 1),
    })
    return { blank: count('blank'), wait: count('wait'), slowPooled: count('slowPooled'),
      fastPooled: count('fastPooled'), slow: personal('slow', 'slowPooled'), fast: personal('fast', 'fastPooled') }
  }
  const changed = rows.filter(r => r.choices.slow !== r.choices.fast)
  const example = changed.find(r => r.slow[0] !== r.slow[1] || r.fast[0] !== r.fast[1])
  return { test, changed: changed.length, example, slow: score('slow'), fast: score('fast') }
}

if (process.argv[2] === 'practice') {
  mkdirSync(dir, {recursive: true})
  const histories = { practice, slow: train(reaction.slow), fast: train(reaction.fast) }
  writeFileSync(dir + '/practice.json', JSON.stringify(histories) + '\n')
  console.log('Saved practice histories in', dir + '/practice.json')
} else if (process.argv[2] === 'evaluate') {
  const results = JSON.stringify(evaluate(), null, 2)
  writeFileSync(dir + '/results.json', results + '\n')
  console.log(results)
} else {
  throw new Error('Run practice first, then evaluate')
}
