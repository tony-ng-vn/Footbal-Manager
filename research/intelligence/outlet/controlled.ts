import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Belief, Brain, Replay, Support, Team } from '../../../src/small-match/model.ts'
import type { Release } from '../../../src/small-match/player.ts'
import { epsilon } from '../../small-match/evaluation/events.ts'
import { horizon, type Opportunity } from '../../small-match/release/trials.ts'
import { qualify, trace } from './outlet.ts'

type Start = { metres: number, angle: number, gap: number, approach: number, side: number, closing: number }
export function* grid(): Generator<Start> {
  for (const metres of [14, 18, 22, 26])
    for (const angle of [-.55, 0, .45])
      for (const gap of [.78, 1.05, 1.45, 1.90])
        for (const approach of [0, 1.5, 3.5, 5.5])
          for (const side of [-2.65, -1.25, 1.25, 2.65])
            for (const closing of [0, 2]) yield { metres, angle, gap, approach, side, closing }
}

type Outcome = { time: number | null, longDirect: boolean, late: boolean, outcome: string }
type Pair = { go: Outcome, delay: Outcome } | null

export function summarize(rows: Pair[]) {
  const pairs = rows.filter(p => p !== null)
  const timing = { earlier: 0, same: 0, later: 0, goOnly: 0, delayOnly: 0, neither: 0 }
  const longDirect = { both: 0, rescued: 0, lost: 0, neither: 0 }
  for (const { go, delay } of pairs) {
    if (go.time === null) timing[delay.time === null ? 'neither' : 'delayOnly']++
    else if (delay.time === null) timing.goOnly++
    else if (Math.abs(delay.time - go.time) <= epsilon) timing.same++
    else timing[delay.time < go.time ? 'earlier' : 'later']++
    if (go.longDirect) longDirect[delay.longDirect ? 'both' : 'lost']++
    else longDirect[delay.longDirect ? 'rescued' : 'neither']++
  }
  function totals(choice: 'go' | 'delay') {
    const outcomes: Record<string, number> = {}
    let strikes = 0, late = 0
    for (const pair of pairs) {
      const p = pair[choice]
      outcomes[p.outcome] = (outcomes[p.outcome] ?? 0) + 1
      if (p.time !== null) strikes++
      if (p.late) late++
    }
    return { strikes, late, outcomes }
  }
  return { eligible: pairs.length, excluded: rows.length - pairs.length, timing, longDirect,
    go: totals('go'), delay: totals('delay') }
}

// Use the same individual controller, motor and contact code as the recorded
// fixture. These source files are separate from the recording being studied.
async function controller(root: string) {
  const load = (file: string) => import(pathToFileURL(resolve(root, file)).href)
  const { drill, runner, rolling }: typeof import('../../contact/drills.ts') = await load('research/contact/drills.ts')
  const { makeBrain }: typeof import('../../../src/small-match/player.ts') = await load('src/small-match/player.ts')
  const { simulate }: typeof import('../../../src/small-match/engine.ts') = await load('src/small-match/engine.ts')
  const { regulation: pitch } = await load('src/eleven/formation.ts')
  const { cos, sin, atan2 } = await load('src/small-match/angles.ts')
  const support: Support = ({ self, ball }) => ({
    target: { x: self.x, y: self.y }, facing: ball ? atan2(ball.y - self.y, ball.x - self.x) : self.facing,
    swing: 0, action: 'support', reason: 'Hold position while a teammate is closer.',
  })
  return (start: Start, team: Team, release?: Release) => {
    const { metres, angle, gap, approach, side, closing } = start
    const c = cos(angle), s = sin(angle)
    const at = (u: number, v: number): [number, number] => [-8 + c * u - s * v, -3 + s * u + c * v]
    const players = [
      runner(...at(-gap, 0), angle, approach, team, team ? 4 : 8),
      runner(...at(metres, 0), angle + Math.PI, 0, team, team ? 7 : 9),
      runner(...at(0, side), angle - Math.sign(side) * Math.PI / 2, closing, team ? 0 : 1, team ? 6 : 5),
    ]
    const { options, from } = drill({ players, ball: rolling(...at(0, 0)), seconds: horizon,
      command() { throw Error('Unexpected scripted movement') } }, 0)
    const homeDirection: -1 | 1 = team ? -1 : 1
    const period = { pitch, homeDirection, circle: pitch.circle, opening: team, players,
      startTick: 0, score: [0, 0] as [number, number] }
    const views: Belief[] = []
    const settings = { pitch, homeDirection, release, record(view: Belief) {
      if (view.tick === 0) views.push(structuredClone(view))
    } }
    const brain = makeBrain(support, settings)
    const game = { ...options, period, brains: [brain, brain] as [Brain, Brain] }
    const replay = simulate(game, { from })
    assert.equal(views.length, players.length)
    return { views, replay }
  }
}

type Play = Awaited<ReturnType<typeof controller>>

function pair(play: Play, start: Start, team: Team) {
  function run(choice: 'go' | 'delay') {
    let point: Opportunity | undefined
    const { views, replay } = play(start, team, (view, plan) => {
      if (point || view.tick !== 0 || !qualify(view, plan)) return 'go'
      point = { view, plan }
      return choice
    })
    return { views, replay, point }
  }
  const go = run('go'), delay = run('delay')
  assert.deepEqual(go.replay, play(start, team).replay, 'Go changed the baseline')
  assert.deepEqual(go.views, delay.views)
  assert.deepEqual(go.point, delay.point)
  const point = go.point
  if (!point) {
    assert.deepEqual(go.replay, delay.replay)
    return null
  }
  const { intents, ...initial } = go.replay.frames[0]
  const { intents: held, ...other } = delay.replay.frames[0]
  assert.deepEqual(initial, other)
  const i = initial.players.findIndex(p => p.id === point.view.self.id)
  assert.deepEqual(intents[i], point.plan)
  assert.deepEqual(held, intents.map((p, j) => i === j ? { ...p, action: 'hold', swing: 0, reason: held[i].reason } : p))
  function measure(replay: Replay, offer: Opportunity) {
    const { strike, touch, control, travelMetres, longDirect, late, outcome } = trace(offer, replay.events, horizon)
    const contact = replay.events.find(e => e.kind === 'strike' || e.kind === 'touch')
    const { self } = offer.view
    const who = touch && (touch.player === self.id ? 'self' : touch.team === self.team ? 'teammate' : 'opponent')
    return {
      firstContact: contact && { time: contact.time, kind: contact.kind, passer: contact.player === self.id },
      time: strike?.time ?? null, speed: strike?.speed ?? null,
      touch: touch?.time ?? null, who, control: control?.time ?? null, travelMetres, longDirect, late, outcome,
    }
  }
  return { ...qualify(point.view, point.plan), go: measure(go.replay, point), delay: measure(delay.replay, point) }
}

if (import.meta.main) {
  if (!process.argv[2]) throw Error('Supply the inspected 11v11 source directory')
  const play = await controller(process.argv[2])
  const rows = []
  for (const start of grid()) {
    const normal = pair(play, start, 0), exchanged = pair(play, start, 1)
    rows.push({ start, normal, exchanged })
  }
  const summary = { normal: summarize(rows.map(r => r.normal)), exchanged: summarize(rows.map(r => r.exchanged)) }
  console.log(JSON.stringify({ summary, rows }))
}
