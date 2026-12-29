// Post-confirmation inspection. No policy selection or training on these starts.
import assert from 'node:assert/strict'
import { rng } from '../../../src/random.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { track, type Attention } from '../attention.ts'
import { decisionTicks, observeOpening, play, type Outcome, type Start } from '../drill.ts'
import { bearing, type Look } from '../perception.ts'
import { interval } from '../stats.ts'
import { candidate } from './frozen.ts'
import { anticipate } from './receive.ts'
import { compact, compare, save, scenario, type Condition } from './scenarios.ts'

const n = 4000, donors = n / 2
function record(s: Start) {
  const actor = candidate(), commands: Look[] = []
  play(s, { decide(m, i) {
    const action = actor.decide(m, i)
    commands.push(action)
    return action
  } }, { plan: anticipate() })
  return commands
}
function randomize(seed: number): Attention {
  const actor = candidate(), draw = rng(seed)
  return { decide(m, i) {
    const action = actor.decide(m, i)
    return action ? (draw() < .5 ? -1 : 1) : 0
  } }
}
const throughTick = Math.floor(.8 * TICK_HZ)
type Frames = ReturnType<typeof play>['frames']
function opposite(frames: Frames, side: number) {
  return Number(frames.some(f => f.tick > 0 && f.tick <= throughTick &&
    f.tick % decisionTicks === 0 && f.look === -side))
}
function checkPair(s: Start, a: Frames) {
  if (a[0].mind.defender) return
  // No change to either the kick or the player's first image.
  const mirror = structuredClone(s)
  mirror.defender.y = 2 * s.receiver.y - s.defender.y
  mirror.defender.facing = bearing(mirror.defender, mirror.ball.position)
  const { frames: b } = observeOpening(mirror, candidate(), throughTick, { plan: anticipate() })
  if (b[0].mind.defender) return
  for (let i = 0; i <= decisionTicks; i++) {
    const x = a[i], y = b[i]
    if (x.mind.defender || y.mind.defender) break
    assert.deepEqual(x.mind, y.mind)
    assert.equal(x.look, y.look)
    assert.deepEqual(x.intent, y.intent)
  }
  const side = a[0].look
  const sawA = !!a[decisionTicks].mind.defender
  const sawB = !!b[decisionTicks].mind.defender
  if (!side || sawA === sawB) return
  return { empty: opposite(sawA ? b : a, side), seen: opposite(sawA ? a : b, side) }
}

function inspect(condition: Condition, index: number) {
  const first = 55_910_000 + index * 10_000, donorFirst = first + 30_000
  const tape = Array.from({ length: donors }, (_, i) => record(scenario(donorFirst + i, condition)))
  const trials = {
    active: [] as Outcome[], copied: [] as Outcome[], randomSide: [] as Outcome[],
    track: [] as Outcome[], forget: [] as Outcome[], forgetTrack: [] as Outcome[],
  }
  const pairs: { empty: number, seen: number }[] = []
  for (let i = 0; i < n; i++) {
    const s = scenario(first + i, condition), mirror = condition === 'standard'
    const active = play(s, candidate(), { plan: anticipate(), record: mirror && { throughTick } })
    trials.active.push(active.outcome)
    if (mirror) {
      const pair = checkPair(s, active.frames)
      if (pair) pairs.push(pair)
    }
    const trial = (actor: Attention, forgetDefender = false) =>
      play(s, actor, { plan: anticipate(), forgetDefender }).outcome
    trials.copied.push(trial({ decide: (_, j) => tape[i % donors][j] ?? 0 }))
    trials.randomSide.push(trial(randomize(181_000_000 + index * n + i)))
    trials.track.push(trial(track))
    trials.forget.push(trial(candidate(), true))
    trials.forgetTrack.push(trial(track, true))
  }
  const { active, copied, randomSide, track: baseline, forget, forgetTrack } = trials
  const delta = (a: Outcome[], b: Outcome[], i: number) => Number(a[i].retained) - Number(b[i].retained)
  // Each donor is shared by two unrelated recipients. Keep the recipients
  // together when computing the interval for that comparison.
  const clusters = tape.map((_, i) => (delta(active, copied, i) + delta(active, copied, i + donors)) / 2)
  const { saved, lost } = compare(active, copied)
  const feedback = { ...interval(clusters), saved, lost }
  const memory = interval(active.map((_, i) => delta(active, baseline, i) - delta(forget, forgetTrack, i)))
  const reflection = pairs.length ? {
    n: pairs.length, seen: pairs.filter(p => p.seen).length, empty: pairs.filter(p => p.empty).length,
    difference: interval(pairs.map(p => p.empty - p.seen)),
  } : undefined
  console.log(condition, 'active minus copied', feedback.pp, 'memory interaction', memory.pp, reflection)
  return { condition, first, donorFirst, donors, n, reflection, feedback, memory,
    vsRandomSide: compare(active, randomSide), vsTrack: compare(active, baseline),
    withoutStaleTracks: compare(forget, forgetTrack), arms: Object.fromEntries(
      Object.entries(trials).map(([k, v]) => [k, compact(v)])) }
}
save('feedback', (['standard', 'combined', 'cut'] as const).map(inspect))
