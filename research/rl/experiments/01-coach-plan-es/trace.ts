// Where do attacks end, and is a shot ever worth taking?
//
// Diagnostic only. It plays the game's own 11v11 match and listens to the
// option values each player on the ball computes. Nothing is changed: the
// wrapper returns the hand-written value untouched, so the match is the same
// as without it (checked against the plain score at the end of each match).
//
//   node research/rl/experiments/01-coach-plan-es/trace.ts --home <spec> --away <spec> --seeds a,b,c [--seconds 900]
//
// For every kick choice with the ball inside 35 m of the opposing goal it
// rebuilds the utility the brain compares (benefit - 2 x preparation - 5 x
// risk) for every option, and reports the best shot against the chosen option.
// It also follows possession spells: how far each reached and how it ended.
import { parseArgs } from 'node:util'
import { OFFSET } from '../../../../src/possession.ts'
import { match } from '../../../../src/eleven/match.ts'
import type { Tune } from '../../../../src/eleven/decisions.ts'
import { arrival, danger } from '../../../../src/small-match/perception/reach.ts'
import { projectRun, roll } from '../../../../src/small-match/perception/sight.ts'
import { contactDistance, running, windup, type Belief, type Point, type Runner, type Team } from '../../../../src/small-match/model.ts'
import { fixture, play11 } from '../../core/arena.ts'
import { specArg } from '../../core/spec.ts'

const { values: v } = parseArgs({ options: { home: { type: 'string' }, away: { type: 'string' }, seeds: { type: 'string' },
  seconds: { type: 'string', default: '900' } } })
const home = specArg(v.home!), away = specArg(v.away!), seconds = Number(v.seconds)
const seeds = v.seeds!.split(',').map(Number)

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
const pace = { shoot: 12, pass: 7, carry: 3 }
// The same lower bound for the approach and wind-up as player.ts.
function releaseTime(self: Runner, ball: Point, aim: Point, swing: number) {
  const facing = angle(ball, aim)
  const d = -OFFSET - contactDistance
  const plant = { x: ball.x + d * Math.cos(facing), y: ball.y + d * Math.sin(facing) }
  return Math.max(arrival(self, plant, 0), Math.abs(wrap(self.facing - facing)) / running.turn + windup(swing))
}

type Option = { action: 'shoot' | 'pass' | 'carry', aim: Point, utility: number, benefit: number, risk: number, delay: number }
type Choice = { team: Team, range: number, y: number, restart: boolean, chosen: Option['action'], chosenUtility: number,
  shot?: Option, matched: boolean }
const bins = [0, 8, 12, 16, 20, 25, 35]

function trace(team: Team, half: number, sink: Choice[]): Tune {
  return (support, options, { sign }) => {
    let batch: { tick: number, belief: Belief, list: Option[] } | undefined
    return { support, options: {
      ...options,
      value(belief, option, facts) {
        const benefit = options.value!(belief, option, facts)
        if (batch?.tick !== belief.tick) batch = { tick: belief.tick, belief, list: [] }
        const { self, ball, restart, others } = belief
        const rivals = others.filter(p => p.team !== self.team)
        const delay = restart ? 0 : releaseTime(self, ball!, option.aim, option.swing)
        const start = delay ? roll(ball!, delay) : ball!
        const defenders = delay ? rivals.map(p => projectRun(p, delay, p.age)) : rivals
        const risk = danger(defenders, start, facts.arrival, pace[option.action], option.action === 'shoot' ? undefined : option.swing)
        batch.list.push({ action: option.action, aim: option.aim, benefit, risk, delay, utility: benefit - (restart ? 0 : 2 * delay) - 5 * risk })
        return benefit
      },
      record(belief, intent) {
        options.record?.(belief, intent)
        if (batch?.tick !== belief.tick) return
        const { list } = batch
        batch = undefined
        const ball = belief.ball!
        const goal = { x: sign * half, y: 0 }
        const range = Math.hypot(goal.x - ball.x, goal.y - ball.y)
        if (range > 35 || !intent.aim) return
        const best = list.reduce((a, b) => b.utility > a.utility ? b : a)
        const chosen = list.find(o => o.aim.x === intent.aim!.x && o.aim.y === intent.aim!.y) ?? best
        const shots = list.filter(o => o.action === 'shoot')
        sink.push({ team, range, y: Math.abs(ball.y), restart: !!belief.restart, chosen: chosen.action, chosenUtility: chosen.utility,
          shot: shots.length ? shots.reduce((a, b) => b.utility > a.utility ? b : a) : undefined, matched: chosen === best })
      },
    } }
  }
}

type Spell = { team: Team, reach: number, end: string }
const mean = (x: number[]) => x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0
const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d

const choices: Choice[] = [], spells: Spell[] = []
const totals = [0, 1].map(() => ({ shots: 0, goals: 0, games: 0 }))
for (const seed of seeds) {
  const game = fixture(home, away, seed)
  const half = game.pitch.length / 2
  const teamOf = new Map<string, Team>()
  let spell: { team: Team, reach: number } | undefined
  let score: [number, number] = [0, 0], shots = [0, 0]
  const close = (end: string) => { if (spell) { spells.push({ ...spell, end }); spell = undefined } }
  for (const s of match(game, { seconds, tune: [trace(0, half, choices), trace(1, half, choices)] })) {
    if (!teamOf.size) for (const p of s.frame.players) teamOf.set(p.id, p.team)
    // The home side attacks +x in the first half (homeDirection 1). 900 s stays inside it.
    const holder = s.frame.control === undefined ? undefined : teamOf.get(s.frame.control)
    for (const e of s.events) {
      if (e.kind === 'strike' && e.action === 'shoot') { shots[e.team]++; if (spell?.team === e.team) close('shot') }
      else if (e.kind === 'goal') close('goal')
      else if (e.kind === 'out') close('out')
      else if (e.kind === 'offside') close('offside')
    }
    if (holder !== undefined && !s.frame.restart) {
      if (spell && spell.team !== holder) close('lost')
      const x = (holder === 0 ? 1 : -1) * s.frame.ball.x
      if (!spell) spell = { team: holder, reach: x }
      else spell.reach = Math.max(spell.reach, x)
    }
    score = s.frame.score
  }
  close('whistle')
  const plain = await play11(home, away, seed, { seconds })
  if (plain.score[0] !== score[0] || plain.score[1] !== score[1] || plain.metrics[0].shots !== shots[0] || plain.metrics[1].shots !== shots[1])
    throw new Error(`The traced match differs from the plain match on seed ${seed}`)
  for (const t of [0, 1]) { totals[t].shots += shots[t]; totals[t].goals += score[t]; totals[t].games++ }
}

const half = 52.5
const report = [0, 1].map(team => {
  const mine = choices.filter(c => c.team === team && !c.restart), own = spells.filter(s => s.team === team)
  const ends = Object.fromEntries(['lost', 'out', 'offside', 'shot', 'goal', 'whistle'].map(k => [k, own.filter(s => s.end === k).length]))
  const reached = (metres: number) => own.filter(s => s.reach > half - metres).length
  return {
    team: [home.label, away.label][team], ...totals[team],
    spells: own.length, reachedFinalThird: reached(35), reachedWithin25m: reached(25), reachedWithin16m: reached(16.5), ends,
    lostBeyondFinalThird: own.filter(s => s.end === 'lost' && s.reach > half - 35).length,
    choicesWithin35m: mine.length, replayAgreement: round(mean(mine.map(c => +c.matched)), 3),
    byRange: bins.slice(0, -1).map((lo, i) => {
      const hi = bins[i + 1], rows = mine.filter(c => c.range >= lo && c.range < hi), shot = rows.filter(c => c.shot)
      return { range: `${lo}-${hi} m`, choices: rows.length, shotConsidered: shot.length,
        chose: Object.fromEntries(['shoot', 'pass', 'carry'].map(a => [a, rows.filter(c => c.chosen === a).length])),
        shotBenefit: round(mean(shot.map(c => c.shot!.benefit))), shotPrep: round(mean(shot.map(c => 2 * c.shot!.delay))),
        shotRisk: round(mean(shot.map(c => 5 * c.shot!.risk))), shotUtility: round(mean(shot.map(c => c.shot!.utility))),
        chosenUtility: round(mean(rows.map(c => c.chosenUtility))),
        shotWithin1: shot.filter(c => c.chosen !== 'shoot' && c.chosenUtility - c.shot!.utility < 1).length }
    }),
  }
})
console.log(JSON.stringify({ seeds, seconds, teams: report }, null, 1))
